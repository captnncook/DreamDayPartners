import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { weddingAccessWhere, timelineVisibilityWhere } from "@/lib/wedding-access";
import { getSession } from "@/lib/session";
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

  const wedding = await prisma.wedding.findFirst({ where: { id, ...weddingAccessWhere(user, "team") }, select: { id: true } });
  if (!wedding) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  const { title, version, date } = await req.json();

  const draaiboek = await prisma.draaiboek.create({
    data: { weddingId: id, title, version: version ?? "1.0", status: "draft", date: date ? new Date(date) : null },
  });

  return NextResponse.json({ draaiboek }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
