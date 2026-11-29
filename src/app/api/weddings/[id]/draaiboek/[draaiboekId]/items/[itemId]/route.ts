import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeVendorBooking, weddingAccessWhere } from "@/lib/wedding-access";
import { getSession } from "@/lib/session";
import type { Prisma } from "@prisma/client";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; draaiboekId: string; itemId: string }> };

async function itemScope(user: { id: string; role: string }, weddingId: string, draaiboekId: string, itemId: string): Promise<Prisma.DraaiboekItemWhereUniqueInput> {
  const bookings = user.role === "vendor" ? await prisma.weddingVendor.findMany({
    where: { weddingId, ...activeVendorBooking(user.id) }, select: { vendorId: true },
  }) : null;
  return {
    id: itemId,
    draaiboekId,
    draaiboek: { weddingId, wedding: weddingAccessWhere(user, user.role === "vendor" ? "portal" : "team") },
    ...(bookings ? { vendorId: { in: bookings.map(({ vendorId }) => vendorId) } } : {}),
  };
}

async function DELETEImpl(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, draaiboekId, itemId } = await params;
  const scope = await itemScope(user, id, draaiboekId, itemId);
  if (!(await prisma.draaiboekItem.findFirst({ where: scope, select: { id: true } }))) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }
  await prisma.draaiboekItem.delete({ where: scope });
  return NextResponse.json({ ok: true });
}

async function PATCHImpl(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, draaiboekId, itemId } = await params;
  const scope = await itemScope(user, id, draaiboekId, itemId);
  if (!(await prisma.draaiboekItem.findFirst({ where: scope, select: { id: true } }))) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }
  const body = await req.json();
  const requestedVendors: unknown[] | undefined = user.role !== "vendor" && Array.isArray(body.vendorIds) ? body.vendorIds : undefined;
  const vendorIds = requestedVendors === undefined ? undefined : (await prisma.weddingVendor.findMany({
    where: { weddingId: id, vendorId: { in: requestedVendors.filter((value): value is string => typeof value === "string") } },
    select: { vendorId: true },
  })).map(({ vendorId }) => vendorId);

  const item = await prisma.draaiboekItem.update({
    where: scope,
    data: {
      ...(body.startTime !== undefined && { startTime: body.startTime }),
      ...(body.duration !== undefined && { duration: body.duration }),
      ...(body.title !== undefined && { title: body.title }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.location !== undefined && { location: body.location }),
      ...(body.notes !== undefined && { notes: body.notes }),
      ...(vendorIds !== undefined && { vendorId: vendorIds[0] ?? null, visibleVendorIds: vendorIds }),
      ...(user.role !== "vendor" && body.isPublic !== undefined && { isPublic: body.isPublic }),
    },
    include: { vendor: { select: { id: true, name: true, category: true } } },
  });

  return NextResponse.json({ item });
}

export const DELETE = withErrorLogging(DELETEImpl);
export const PATCH = withErrorLogging(PATCHImpl);
