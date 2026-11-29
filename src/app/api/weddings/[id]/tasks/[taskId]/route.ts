import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canAccessWedding, isWeddingAssignee } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function PUTHandler(req: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, taskId } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const scope = { id: taskId, weddingId: id };
  if (!(await prisma.task.findFirst({ where: scope, select: { id: true } }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const body = await req.json();
  if (!(await isWeddingAssignee(body.assignedTo, id))) return Response.json({ error: "Ongeldige taaktoewijzing" }, { status: 400 });

  const task = await prisma.task.update({
    where: scope,
    data: {
      title: body.title,
      description: body.description,
      dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      category: body.category,
      assignedTo: body.assignedTo === "" ? null : body.assignedTo,
      status: body.status,
      priority: body.priority,
    },
    include: { assignedUser: { select: { id: true, name: true, role: true } } },
  });

  return NextResponse.json({ task });
}

async function DELETEHandler(_req: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id, taskId } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const scope = { id: taskId, weddingId: id };
  if (!(await prisma.task.findFirst({ where: scope, select: { id: true } }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  await prisma.task.delete({ where: scope });
  return NextResponse.json({ ok: true });
}

export const PUT = withErrorLogging(PUTHandler);
export const DELETE = withErrorLogging(DELETEHandler);
