import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { isWeddingAssignee } from "@/lib/wedding-access";
import { coupleAssignee, parseTaskDeadline, taskInclude, taskPermissions, weddingTaskAccess } from "@/lib/wedding-tasks";
import { sendMail, newTaskEmail } from "@/lib/mail";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  const access = await weddingTaskAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const tasks = await prisma.task.findMany({
    where: { weddingId: id, ...(access.manage ? {} : { OR: [
      { assignedTo: user.id }, { vendorBookingId: { in: access.bookingIds } },
    ] }) },
    include: taskInclude,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
  });

  return NextResponse.json({
    tasks: tasks.map(task => ({ ...task, ...taskPermissions(task, user.id, access) })),
    isVendor: user.role === "vendor",
    canAssign: access.manage,
  });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return Response.json({ error: "Geen toegang" }, { status: 403 });

  const { id } = await params;
  const access = await weddingTaskAccess(user, id);
  if (!access) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const body = await req.json();
  if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 200 ||
      (body.description != null && (typeof body.description !== "string" || body.description.length > 4000))) {
    return Response.json({ error: "Controleer de naam en omschrijving van de taak." }, { status: 400 });
  }
  const dueDate = parseTaskDeadline(body.dueDate);
  if (dueDate === false) return Response.json({ error: "Ongeldige deadline" }, { status: 400 });
  const vendorBookingId = user.role === "vendor" ? access.bookingIds[0] : body.vendorBookingId || null;
  const assignedTo = user.role === "vendor" ? await coupleAssignee(id) : body.assignedTo || null;
  if (!(await isWeddingAssignee(assignedTo, id))) return Response.json({ error: "Ongeldige taaktoewijzing" }, { status: 400 });
  if (vendorBookingId && !(await prisma.weddingVendor.findFirst({
    where: { id: vendorBookingId, weddingId: id }, select: { id: true },
  }))) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const task = await prisma.task.create({
    data: {
      weddingId: id,
      title: body.title.trim(),
      description: body.description?.trim() || null,
      dueDate,
      category: user.role === "vendor" ? "vendor" : body.category ?? "general",
      assignedTo,
      status: "open",
      vendorBookingId,
    },
    include: taskInclude,
  });

  // Email the assigned user if they have emailNewTask enabled
  const assignee = task.assignedTo ? await prisma.user.findUnique({ where: { id: task.assignedTo }, select: { email: true, emailNewTask: true } }) : null;
  if (assignee?.emailNewTask && assignee.email) {
    const wedding = await prisma.wedding.findUnique({ where: { id }, select: { title: true } });
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const tpl = newTaskEmail(task.title, wedding?.title ?? "je bruiloft", appUrl, undefined, id);
    await sendMail({ to: assignee.email, subject: tpl.subject, html: tpl.html });
  }

  return NextResponse.json({ task: { ...task, ...taskPermissions(task, user.id, access) } }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
