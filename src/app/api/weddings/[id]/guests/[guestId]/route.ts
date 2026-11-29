import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { canAccessGuests, guestListSelect, guestWeddingWhere } from "@/lib/wedding-guests";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function PUTHandler(req: NextRequest, { params }: { params: Promise<{ id: string; guestId: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, guestId } = await params;
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  if (!(await canAccessGuests(user, id, "write"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const scope = { id: guestId, weddingId: id, wedding: guestWeddingWhere(user, "write") };
  if (!(await prisma.guest.findFirst({ where: scope, select: { id: true } }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const body = await req.json();
  if (body.tableId !== undefined && body.tableId !== null && (typeof body.tableId !== "string" || !(await prisma.seatingTable.findFirst({
    where: { id: body.tableId, weddingId: id }, select: { id: true },
  })))) return Response.json({ error: "Tafel niet gevonden" }, { status: 404 });

  const guest = await prisma.guest.update({
    where: scope,
    data: {
      name: body.name,
      email: body.email,
      phone: body.phone,
      side: body.side,
      rsvpStatus: body.rsvpStatus,
      dietary: body.dietary,
      allergies: body.allergies,
      plusOne: body.plusOne,
      isChild: body.isChild,
      tableId: body.tableId,
    },
    select: guestListSelect,
  });

  return NextResponse.json({ guest });
}

async function DELETEHandler(req: NextRequest, { params }: { params: Promise<{ id: string; guestId: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, guestId } = await params;
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  if (!(await canAccessGuests(user, id, "write"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const scope = { id: guestId, weddingId: id, wedding: guestWeddingWhere(user, "write") };
  if (!(await prisma.guest.findFirst({ where: scope, select: { id: true } }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  await prisma.guest.delete({ where: scope });
  return NextResponse.json({ ok: true });
}

export const PUT = withErrorLogging(PUTHandler);
export const DELETE = withErrorLogging(DELETEHandler);
