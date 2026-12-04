import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeVendorBooking, weddingAccessWhere } from "@/lib/wedding-access";
import { getSession } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; draaiboekId: string }> }
) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, draaiboekId } = await params;

  const accessWhere = { id: weddingId, ...weddingAccessWhere(user, "portal") };
  const wedding = await prisma.wedding.findFirst({ where: accessWhere, select: { id: true } });
  if (!wedding) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const draaiboek = await prisma.draaiboek.findFirst({ where: { id: draaiboekId, weddingId }, select: { id: true } });
  if (!draaiboek) return NextResponse.json({ error: "Draaiboek niet gevonden" }, { status: 404 });

  const body = await req.json();
  const bookings = await prisma.weddingVendor.findMany({
    where: { weddingId, ...(user.role === "vendor" ? activeVendorBooking(user.id) : {}) },
    select: { id: true, vendorId: true },
    orderBy: { id: "asc" },
  });
  const ownBooking = user.role === "vendor" ? bookings[0] : undefined;
  if (user.role === "vendor" && !ownBooking) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const vendorIds = ownBooking ? [ownBooking.vendorId] : Array.isArray(body.vendorIds)
    ? body.vendorIds.filter((value: unknown) => bookings.some(({ vendorId }) => vendorId === value)) : [];

  const item = await prisma.draaiboekItem.create({
    data: {
      draaiboekId,
      startTime: body.startTime,
      duration: body.duration ?? 30,
      title: body.title,
      description: body.description ?? null,
      location: body.location ?? null,
      sortOrder: body.sortOrder ?? 0,
      assignedUserId: ownBooking ? null : body.assignedUserId ?? null,
      vendorBookingId: ownBooking?.id,
      vendorId: vendorIds[0] ?? null,
      visibleVendorIds: vendorIds,
      notes: body.notes ?? null,
      isPublic: ownBooking ? false : body.isPublic ?? true,
    },
    include: { vendor: true },
  });

  return NextResponse.json({ item }, { status: 201 });
}

export const POST = withErrorLogging(POSTHandler);
