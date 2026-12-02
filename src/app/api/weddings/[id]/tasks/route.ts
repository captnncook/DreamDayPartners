import { taskOverviewPath } from "@/lib/task-navigation";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canAccessWedding, isWeddingAssignee } from "@/lib/wedding-access";
import { sendMail, newTaskEmail } from "@/lib/mail";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const tasks = await prisma.task.findMany({
    where: { weddingId: id },
    include: { assignedUser: { select: { id: true, name: true, role: true } } },
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  return NextResponse.json({ tasks });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessWedding(user, id, "team"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const body = await req.json();
  if (!(await isWeddingAssignee(body.assignedTo, id))) return Response.json({ error: "Ongeldige taaktoewijzing" }, { status: 400 });
  if (body.vendorBookingId && !(await prisma.weddingVendor.findFirst({
    where: { id: body.vendorBookingId, weddingId: id }, select: { id: true },
  }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const task = await prisma.task.create({
    data: {
      weddingId: id,
      title: body.title,
      description: body.description,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      category: body.category ?? "general",
      assignedTo: body.assignedTo || null,
      status: body.status ?? "open",
      priority: body.priority ?? "medium",
      vendorBookingId: body.vendorBookingId || null,
    },
    include: { assignedUser: { select: { id: true, name: true, role: true } } },
  });

  // Email the assigned user if they have emailNewTask enabled
  const assignee = task.assignedTo ? await prisma.user.findUnique({ where: { id: task.assignedTo }, select: { email: true, emailNewTask: true, role: true } }) : null;
  if (assignee?.emailNewTask && assignee.email) {
    const wedding = await prisma.wedding.findUnique({ where: { id }, select: { title: true } });
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const taskPath = assignee.role === "vendor" ? taskOverviewPath : `/weddings/${id}/tasks?edit=${encodeURIComponent(task.id)}`;
    const tpl = newTaskEmail(task.title, wedding?.title ?? "je bruiloft", appUrl.replace(/\/+$/, "") + taskPath);
    await sendMail({ to: assignee.email, subject: tpl.subject, html: tpl.html });
  }

  return NextResponse.json({ task }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
