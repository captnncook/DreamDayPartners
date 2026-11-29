import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { generateWeddingCode, generateRsvpSlug } from "@/lib/wedding-id";
import { weddingAccessWhere } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const weddings = await prisma.wedding.findMany({
    where: weddingAccessWhere(user, "portal"),
    select: {
      id: true, title: true, date: true, endDate: true, venue: true, status: true,
      ...(user.role !== "vendor" ? {
        weddingCode: true, ownerId: true, coupleEmail1: true, coupleEmail2: true, notes: true,
        owner: { select: { id: true, name: true, role: true } },
        teamMembers: { include: { user: { select: { id: true, name: true, role: true } } } },
      } : {}),
    },
    orderBy: { date: "asc" },
  });

  return NextResponse.json({ weddings });
}

async function POSTHandler(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!["admin", "planner", "couple"].includes(user.role)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json();
  const { title, date, endDate, venue, coupleEmail1, coupleEmail2, notes } = body;

  if (!title || !date || !coupleEmail1 || !coupleEmail2) {
    return NextResponse.json({ error: "Verplichte velden ontbreken" }, { status: 400 });
  }

  const e1 = coupleEmail1.toLowerCase();
  const e2 = coupleEmail2.toLowerCase();
  const weddingCode = generateWeddingCode(e1, e2, date);

  // Check if a vendor already created a placeholder wedding for this couple
  const dayStart = new Date(date);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(date);
  dayEnd.setUTCHours(23, 59, 59, 999);

  const actorEmail = user.email.toLowerCase();
  const vendorPlaceholder = user.role === "couple" && [e1, e2].includes(actorEmail) ? await prisma.wedding.findFirst({
    where: {
      date: { gte: dayStart, lte: dayEnd },
      OR: [{ coupleEmail1: actorEmail }, { coupleEmail2: actorEmail }],
      owner: { role: "vendor" },
    },
  }) : null;

  let wedding;

  if (vendorPlaceholder) {
    // Claim the existing placeholder: update title, venue, emails, owner, weddingCode
    let ownerId = user.id;
    const coupleUser = await prisma.user.findUnique({ where: { email: e1 } });
    if (coupleUser?.role === "couple") ownerId = coupleUser.id;

    wedding = await prisma.wedding.update({
      where: { id: vendorPlaceholder.id, ownerId: vendorPlaceholder.ownerId },
      data: { title, venue, coupleEmail1: e1, coupleEmail2: e2, ownerId, weddingCode, notes: notes ?? vendorPlaceholder.notes },
    });

    // Add current user as team member
    await prisma.weddingTeamMember.upsert({
      where: { weddingId_userId: { weddingId: wedding.id, userId: user.id } },
      update: {},
      create: { weddingId: wedding.id, userId: user.id, role: user.role },
    });
    if (coupleUser && coupleUser.id !== user.id) {
      await prisma.weddingTeamMember.upsert({
        where: { weddingId_userId: { weddingId: wedding.id, userId: coupleUser.id } },
        update: {},
        create: { weddingId: wedding.id, userId: coupleUser.id, role: "couple" },
      }).catch(() => {});
    }
  } else {
    // No vendor placeholder — check for exact duplicate
    const existing = await prisma.wedding.findUnique({ where: { weddingCode } });
    if (existing) {
      return NextResponse.json({ error: "Er bestaat al een bruiloft voor dit koppel op deze datum", weddingCode }, { status: 409 });
    }

    let ownerId = user.id;
    const coupleUser = await prisma.user.findUnique({ where: { email: e1 } });
    if (coupleUser?.role === "couple") ownerId = coupleUser.id;

    wedding = await prisma.wedding.create({
      data: { weddingCode, rsvpToken: generateRsvpSlug(title), title, date: new Date(date),
      endDate: endDate ? new Date(endDate) : null, venue, coupleEmail1: e1, coupleEmail2: e2, ownerId, notes },
    });

    await prisma.weddingTeamMember.create({
      data: { weddingId: wedding.id, userId: user.id, role: user.role },
    });
    if (coupleUser && coupleUser.id !== user.id) {
      await prisma.weddingTeamMember.create({
        data: { weddingId: wedding.id, userId: coupleUser.id, role: "couple" },
      }).catch(() => {});
    }

    await prisma.budget.upsert({
      where: { weddingId: wedding.id },
      update: {},
      create: { weddingId: wedding.id, totalAmount: 0 },
    });
  }

  // Update vendor invitations only for the verified couple account.
  const unlinkedInvites = user.role === "couple" && [e1, e2].includes(actorEmail) ? await prisma.vendorWeddingInvite.findMany({
    where: { weddingId: null, weddingDate: { gte: dayStart, lte: dayEnd }, OR: [{ email1: actorEmail }, { email2: actorEmail }] },
  }) : [];

  for (const invite of unlinkedInvites) {
    await prisma.weddingVendor.upsert({
      where: { weddingId_vendorId: { weddingId: wedding.id, vendorId: invite.vendorId } },
      update: {},
      create: { weddingId: wedding.id, vendorId: invite.vendorId, status: "requested", portalAccess: false },
    });
    await prisma.vendorWeddingInvite.update({ where: { id: invite.id }, data: { weddingId: wedding.id } });
  }

  return NextResponse.json({ wedding }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
