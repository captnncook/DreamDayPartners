import { NextRequest, NextResponse } from "next/server";
import { getOrCreateTimelineDay } from "@/lib/wedding-timeline";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorizeWeddingVendor } from "@/lib/vendorAuth";
import { timelineVendorItems, timelineVisibilityWhere } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; wvId: string }> };

async function GETHandler(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "read");
  if (!auth.ok) return auth.response;

  const { wv } = auth;

  const items = await prisma.draaiboekItem.findMany({
    where: { draaiboek: { weddingId }, AND: [timelineVendorItems(wv.vendorId, wv.id), await timelineVisibilityWhere(user, weddingId)] },
    include: { draaiboek: { select: { id: true, title: true, version: true } } },
    orderBy: { startTime: "asc" },
  });

  const draaiboeken = await prisma.draaiboek.findMany({
    where: { weddingId: weddingId },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, version: true },
  });

  return NextResponse.json({ items, draaiboeken });
}

async function POSTHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;

  const { wv } = auth;

  const body = await req.json();
  const { startTime, duration, title, notes } = body;
  if (!startTime || !title) {
    return NextResponse.json({ error: "Verplichte velden ontbreken" }, { status: 400 });
  }

  // Find or create the first day of this wedding's timeline.
  const draaiboek = await getOrCreateTimelineDay(weddingId);
  if (!draaiboek) return NextResponse.json({ error: "Draaiboek niet gevonden" }, { status: 404 });

  const existing = await prisma.draaiboekItem.count({ where: { draaiboekId: draaiboek.id } });

  const item = await prisma.draaiboekItem.create({
    data: {
      draaiboekId: draaiboek.id,
      vendorId: wv.vendorId,
      vendorBookingId: user.role === "vendor" ? wv.id : null,
      visibleVendorIds: [wv.vendorId],
      isPublic: false,
      startTime,
      duration: duration ?? 30,
      title,
      notes: notes || null,
      sortOrder: existing + 1,
    },
    include: { draaiboek: { select: { id: true, title: true, version: true } } },
  });

  return NextResponse.json({ item }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
