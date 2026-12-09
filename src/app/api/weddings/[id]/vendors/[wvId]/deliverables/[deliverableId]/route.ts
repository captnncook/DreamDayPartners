import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorizeWeddingVendor } from "@/lib/vendorAuth";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; wvId: string; deliverableId: string }> };

async function PATCHHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId, deliverableId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;
  const scope = { id: deliverableId, vendorBookingId: wvId };
  if (!(await prisma.deliverable.findFirst({ where: scope, select: { id: true } }))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const body = await req.json();
  if (body.status !== undefined && !["pending", "submitted", "approved", "rejected"].includes(body.status)) return NextResponse.json({ error: "Ongeldige status" }, { status: 400 });
  if (user.role === "vendor" && (body.status === "approved" || body.status === "rejected" ||
      body.approvalRequired !== undefined || body.dueDate !== undefined || body.label !== undefined)) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }
  const deliverable = await prisma.deliverable.update({
    where: scope,
    data: {
      ...(body.status !== undefined && { status: body.status }),
      ...(body.notes !== undefined && { notes: body.notes }),
      ...(body.fileUrl !== undefined && { fileUrl: body.fileUrl }),
      ...(body.dueDate !== undefined && { dueDate: body.dueDate ? new Date(body.dueDate) : null }),
      ...(body.approvalRequired !== undefined && { approvalRequired: body.approvalRequired }),
      ...(body.label !== undefined && { label: body.label }),
    },
  });

  return NextResponse.json({ deliverable });
}

async function DELETEHandler(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!["admin", "planner", "team_member"].includes(user.role)) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  const { id: weddingId, wvId, deliverableId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "manage");
  if (!auth.ok) return auth.response;
  const scope = { id: deliverableId, vendorBookingId: wvId };
  if (!(await prisma.deliverable.findFirst({ where: scope, select: { id: true } }))) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  await prisma.deliverable.delete({ where: scope });
  return NextResponse.json({ ok: true });
}

export const PATCH = withErrorLogging(PATCHHandler);
export const DELETE = withErrorLogging(DELETEHandler);
