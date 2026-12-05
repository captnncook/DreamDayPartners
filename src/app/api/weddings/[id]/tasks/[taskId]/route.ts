import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { isWeddingAssignee } from "@/lib/wedding-access";
import { parseTaskDeadline, taskInclude, taskPermissions, weddingTaskAccess } from "@/lib/wedding-tasks";
import { withErrorLogging } from "@/lib/apiErrorLogging";

type Params = { params: Promise<{ id: string; taskId: string }> };

async function PUTHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id, taskId } = await params;
  const access = await weddingTaskAccess(user, id);
  const scope = { id: taskId, weddingId: id };
  const existing = access && await prisma.task.findFirst({ where: scope });
  if (!access || !existing) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const rights = taskPermissions(existing, user.id, access);
  const body = await req.json();
  if (!rights.canUpdateStatus || (!rights.canEdit && Object.keys(body).some(key => key !== "status"))) {
    return Response.json({ error: "Geen toegang" }, { status: 403 });
  }
  if (body.title !== undefined && (typeof body.title !== "string" || !body.title.trim() || body.title.length > 200)) {
    return Response.json({ error: "Geef de taak een naam." }, { status: 400 });
  }
  if (body.description != null && (typeof body.description !== "string" || body.description.length > 4000)) {
    return Response.json({ error: "Ongeldige omschrijving" }, { status: 400 });
  }
  if (body.status !== undefined && !["open", "in_progress", "done"].includes(body.status)) {
    return Response.json({ error: "Ongeldige taakstatus" }, { status: 400 });
  }
  const dueDate = parseTaskDeadline(body.dueDate);
  if (dueDate === false) return Response.json({ error: "Ongeldige deadline" }, { status: 400 });
  if (body.assignedTo !== undefined && (!access.manage || !(await isWeddingAssignee(body.assignedTo, id)))) {
    return Response.json({ error: "Ongeldige taaktoewijzing" }, { status: 400 });
  }

  const task = await prisma.task.update({
    where: scope,
    data: {
      title: body.title?.trim(),
      description: body.description,
      dueDate,
      assignedTo: body.assignedTo === "" ? null : body.assignedTo,
      status: body.status,
    },
    include: taskInclude,
  });
  return NextResponse.json({ task: { ...task, ...taskPermissions(task, user.id, access) } });
}

async function DELETEHandler(req: NextRequest, { params }: Params) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id, taskId } = await params;
  const access = await weddingTaskAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const deleted = await prisma.task.deleteMany({
    where: {
      id: taskId,
      weddingId: id,
      ...(access.manage ? {} : { sourceFieldKey: null, OR: [
        { vendorBookingId: { in: access.bookingIds } },
        { vendorBookingId: null, assignedTo: user.id, category: "vendor" },
      ] }),
    },
  });
  if (!deleted.count) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  return Response.json({ ok: true });
}

export const PUT = withErrorLogging(PUTHandler);
export const DELETE = withErrorLogging(DELETEHandler);
