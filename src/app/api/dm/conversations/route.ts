import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { resolveParticipantBadges } from "@/lib/participantBadge";
import { withErrorLogging } from "@/lib/apiErrorLogging";

// GET /api/dm/conversations — list all DM conversations for current user
async function GETImpl(_req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const convs = await prisma.directConversation.findMany({
    where: { participants: { some: { userId: user.id } } },
    include: {
      participants: { include: { user: { select: { id: true, name: true, role: true, avatar: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { id: true, name: true } } } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const allUserIds = convs.flatMap((c) => c.participants.map((p) => p.user.id));
  const badges = await resolveParticipantBadges(allUserIds);

  const enriched = convs.map((c) => ({
    ...c,
    participants: c.participants.map((p) => ({
      ...p,
      user: { ...p.user, ...(badges.get(p.user.id) ?? {}) },
    })),
  }));

  return NextResponse.json({ conversations: enriched });
}

// POST /api/dm/conversations — get or create a DM conversation with another user
async function POSTImpl(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const vendorId = typeof body?.vendorId === "string" ? body.vendorId : undefined;
  const targetVendor = vendorId ? await prisma.vendor.findFirst({
    where: { id: vendorId, archivedAt: null },
    select: { userId: true },
  }) : null;
  const otherUserId = vendorId ? targetVendor?.userId : body?.otherUserId;
  if (typeof otherUserId !== "string" || !otherUserId || otherUserId === user.id) {
    return NextResponse.json({ error: "Deze leverancier is niet bereikbaar via DreamDay." }, { status: 400 });
  }

  const participants = [user.id, otherUserId].sort();
  const result = await prisma.$transaction(async tx => {
    // Dezelfde twee accounts krijgen één gesprek, ook bij gelijktijdig openen.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${JSON.stringify(participants)}, 0))`;
    const recipient = await tx.user.findUnique({
      where: { id: otherUserId },
      select: { id: true, role: true, name: true },
    });
    if (!recipient || (vendorId && recipient.role !== "vendor")) return null;

    // messages meesturen voor het laatste-bericht-preview in de gesprekkenlijst.
    const existing = await tx.directConversation.findFirst({
      where: { AND: participants.map(userId => ({ participants: { some: { userId } } })),
        participants: { every: { userId: { in: participants } } },
      },
      include: {
        participants: { include: { user: { select: { id: true, name: true, role: true } } } },
        messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { id: true, name: true } } } },
      },
    });
    if (existing) return { conversation: existing, recipient, created: false };

    const conv = await tx.directConversation.create({
      data: { participants: { create: participants.map(userId => ({ userId })) } },
      include: { participants: { include: { user: { select: { id: true, name: true, role: true } } } } },
    });
    return { conversation: { ...conv, messages: [] }, recipient, created: true };
  });
  if (!result) return NextResponse.json({ error: "Contact niet beschikbaar." }, { status: 404 });

  const { conversation, recipient, created } = result;
  return NextResponse.json({ conversation, recipient, currentUserId: user.id }, { status: created ? 201 : 200 });
}

export const GET = withErrorLogging(GETImpl);
export const POST = withErrorLogging(POSTImpl);
