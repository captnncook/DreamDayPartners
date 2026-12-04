import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { activeVendorBooking, canAccessWedding, isWeddingAssignee } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function PUTHandler(req: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, taskId } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const scope = { id: taskId, weddingId: id };
  if (!(await prisma.task.findFirst({ where: scope, select: { id: true } }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json();
  if (body.title !== undefined && (typeof body.title !== "string" || !body.title.trim())) {
    return Response.json({ error: "Geef de taak een naam." }, { status: 400 });
  }
  const dueDate = body.dueDate === undefined ? undefined : body.dueDate === null || body.dueDate === "" ? null
    : typeof body.dueDate === "string" ? new Date(body.dueDate) : new Date(NaN);
  if (dueDate && !Number.isFinite(dueDate.getTime())) return Response.json({ error: "Ongeldige deadline" }, { status: 400 });
  if (!(await isWeddingAssignee(body.assignedTo, id))) return Response.json({ error: "Ongeldige taaktoewijzing" }, { status: 400 });

  const task = await prisma.task.update({
    where: scope,
    data: {
      title: body.title,
      description: body.description,
      dueDate,
      category: body.category,
      assignedTo: body.assignedTo === "" ? null : body.assignedTo,
      status: body.status,
      priority: body.priority,
    },
    include: { assignedUser: { select: { id: true, name: true, role: true } } },
  });

  return NextResponse.json({ task });
}

async function DELETEHandler(req: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, taskId } = await params;
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });
  if (!(await canAccessWedding(user, id, "portal"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const deleted = await prisma.task.deleteMany({
    where: {
      id: taskId,
      weddingId: id,
      sourceFieldKey: user.role === "vendor" ? null : undefined,
      ...(user.role === "vendor" ? {
        OR: [
          { assignedTo: user.id },
          { vendorBooking: activeVendorBooking(user.id) },
        ],
      } : {}),
    },
  });
  if (!deleted.count) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export const PUT = withErrorLogging(PUTHandler);
export const DELETE = withErrorLogging(DELETEHandler);
