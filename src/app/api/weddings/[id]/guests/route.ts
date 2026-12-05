import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { canAccessGuests, guestListSelect, guestWeddingWhere } from "@/lib/wedding-guests";
import { weddingPartnerNames } from "@/lib/guest-input";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessGuests(user, id, "read"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const [canWrite, canExport] = await Promise.all([canAccessGuests(user, id, "write"), canAccessGuests(user, id, "export")]);
  const [guests, wedding] = await Promise.all([
    prisma.guest.findMany({
      where: { weddingId: id, wedding: guestWeddingWhere(user, "read") },
      select: guestListSelect,
      orderBy: { name: "asc" },
    }),
    prisma.wedding.findFirst({
      where: { AND: [{ id }, guestWeddingWhere(user, "read")] },
      select: { title: true, rsvpToken: true, owner: { select: { name: true, role: true } },
        teamMembers: { where: { role: "couple" }, select: { user: { select: { name: true } } }, take: 2, orderBy: { createdAt: "asc" } } },
    }),
  ]);

  const coupleMembers = wedding?.teamMembers.map(member => member.user.name) ?? [];
  const partnerNames = wedding ? weddingPartnerNames(wedding.owner.role === "couple" ? wedding.owner.name : coupleMembers[0] ?? null, wedding.title) : [];
  if (!partnerNames[1] && coupleMembers[1]) partnerNames[1] = coupleMembers[1];
  return NextResponse.json({ guests, canWrite, canExport, partnerNames, rsvpToken: canWrite ? wedding?.rsvpToken ?? null : null }, { headers: { "Cache-Control": "private, no-store" } });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessGuests(user, id, "write"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json();
  if (typeof body.name !== "string" || !body.name.trim()) return Response.json({ error: "Naam verplicht" }, { status: 400 });

  // Waarschuw (blokkeer niet) bij een naam die al op de gastenlijst staat —
  // twee mensen met dezelfde naam kan legitiem zijn, maar dit vangt de
  // veelvoorkomende fout van per ongeluk twee keer dezelfde gast invoeren.
  if (!body.confirmDuplicate) {
    const existing = await prisma.guest.findFirst({
      where: { weddingId: id, name: { equals: body.name?.trim(), mode: "insensitive" } },
    });
    if (existing) {
      return NextResponse.json(
        { error: "duplicate", message: `${body.name} staat al op de gastenlijst.`, existingGuestId: existing.id },
        { status: 409 }
      );
    }
  }

  const guest = await prisma.guest.create({
    data: {
      weddingId: id,
      name: body.name.trim(),
      email: body.email,
      phone: body.phone,
      side: body.side ?? "both",
      rsvpStatus: body.rsvpStatus ?? "invited",
      dietary: body.dietary,
      allergies: body.allergies,
      plusOne: body.plusOne ?? false,
      isChild: body.isChild ?? false,
    },
    select: guestListSelect,
  });

  return NextResponse.json({ guest }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
