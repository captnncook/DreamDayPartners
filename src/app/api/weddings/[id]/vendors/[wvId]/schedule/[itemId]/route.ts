import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorizeWeddingVendor } from "@/lib/vendorAuth";
import { timelineEditWhere, timelineVendorItems } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; wvId: string; itemId: string }> };

async function PATCHHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId, itemId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;

  const scope = { id: itemId, draaiboek: { weddingId }, AND: [timelineVendorItems(auth.wv.vendorId, auth.wv.id), await timelineEditWhere(user, weddingId)] };
  if (!(await prisma.draaiboekItem.findFirst({ where: scope, select: { id: true } }))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const body = await req.json();
  const item = await prisma.draaiboekItem.update({
    where: scope,
    data: {
      ...(body.startTime !== undefined && { startTime: body.startTime }),
      ...(body.duration !== undefined && { duration: body.duration }),
      ...(body.title !== undefined && { title: body.title }),
      ...(body.notes !== undefined && { notes: body.notes }),
    },
  });

  return NextResponse.json({ item });
}

async function DELETEHandler(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId, itemId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;

  const scope = { id: itemId, draaiboek: { weddingId }, AND: [timelineVendorItems(auth.wv.vendorId, auth.wv.id), await timelineEditWhere(user, weddingId)] };
  if (!(await prisma.draaiboekItem.findFirst({ where: scope, select: { id: true } }))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  await prisma.draaiboekItem.delete({ where: scope });
  return NextResponse.json({ ok: true });
}

export const PATCH = withErrorLogging(PATCHHandler);
export const DELETE = withErrorLogging(DELETEHandler);
