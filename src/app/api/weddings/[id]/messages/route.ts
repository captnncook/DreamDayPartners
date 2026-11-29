import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canAccessWedding, weddingThreadWhere } from "@/lib/wedding-access";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function GETHandler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;

  if (!(await canAccessWedding(user, id, "portal"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const threadFilter = await weddingThreadWhere(user, id);

  const threads = await prisma.messageThread.findMany({
    where: threadFilter,
    include: {
      messages: {
        include: { sender: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ threads });
}

async function POSTHandler(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

  const { id } = await params;
  if (!(await canAccessWedding(user, id, "portal"))) return Response.json({ error: "Niet gevonden" }, { status: 404 });
  const { threadId, content } = await req.json();

  if (!threadId || !content) {
    return NextResponse.json({ error: "threadId en content verplicht" }, { status: 400 });
  }

  const thread = await prisma.messageThread.findFirst({ where: { id: threadId, ...(await weddingThreadWhere(user, id)) }, select: { id: true } });
  if (!thread) return Response.json({ error: "Niet gevonden" }, { status: 404 });

  const message = await prisma.message.create({
    data: { threadId, senderId: user.id, content },
    include: { sender: { select: { id: true, name: true, role: true } } },
  });

  return NextResponse.json({ message }, { status: 201 });
}

export const GET = withErrorLogging(GETHandler);
export const POST = withErrorLogging(POSTHandler);
