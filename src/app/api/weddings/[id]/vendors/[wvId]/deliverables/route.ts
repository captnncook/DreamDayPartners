import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { authorizeWeddingVendor } from "@/lib/vendorAuth";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; wvId: string }> };

async function GETHandler(_req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "read");
  if (!auth.ok) return auth.response;

  const deliverables = await prisma.deliverable.findMany({
    where: { vendorBookingId: wvId },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ deliverables });
}

async function POSTHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  if (!["admin", "planner", "team_member", "vendor", "couple"].includes(user.role)) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }

  const { id: weddingId, wvId } = await params;
  const auth = await authorizeWeddingVendor(user, wvId, weddingId, "collaborate");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  if (typeof body?.label !== "string" || !body.label.trim() || typeof body.key !== "string" || !body.key.trim() ||
      (body.dueDate && !Number.isFinite(Date.parse(body.dueDate)))) return NextResponse.json({ error: "Controleer naam en deadline" }, { status: 400 });
  const deliverable = await prisma.deliverable.create({
    data: {
      vendorBookingId: wvId,
      key: body.key,
      label: body.label,
      status: "pending",
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      approvalRequired: body.approvalRequired ?? false,
      notes: body.notes ?? null,
    },
  });

  return NextResponse.json({ deliverable }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
