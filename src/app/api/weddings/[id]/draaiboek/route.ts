import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { weddingAccessWhere, timelineVisibilityWhere } from "@/lib/wedding-access";
import { getOrCreateTimelineDay } from "@/lib/wedding-timeline";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;

  const accessWhere = { id: id, ...weddingAccessWhere(user, "portal") };

  const wedding = await prisma.wedding.findFirst({ where: accessWhere, select: { id: true } });
  if (!wedding) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const draaiboeken = await prisma.draaiboek.findMany({
    where: { weddingId: id },
    include: { items: { where: await timelineVisibilityWhere(user, id), include: { vendor: true }, orderBy: { sortOrder: "asc" } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ draaiboeken });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;

  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const wedding = await prisma.wedding.findFirst({
    where: { id, ...weddingAccessWhere(user, "team") },
    select: { id: true },
  });
  if (!wedding) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const timeline = await getOrCreateTimelineDay(wedding.id, body?.dayIndex ?? 0);
  if (!timeline) return NextResponse.json({ error: "Ongeldige dag" }, { status: 400 });

  return NextResponse.json({ draaiboek: timeline });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
