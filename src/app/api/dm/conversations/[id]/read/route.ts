import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

// Mark only messages through the message the participant has loaded.
async function POSTImpl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user || !isSessionRequestAllowed(req)) return NextResponse.json({ ok: false }, { status: 403 });

  const { id } = await params;
  const { messageId } = await req.json().catch(() => ({}));
  if (typeof messageId !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  const message = await prisma.directMessage.findFirst({
    where: { id: messageId, conversationId: id, conversation: { participants: { some: { userId: user.id } } } },
    select: { createdAt: true },
  });
  if (!message) return NextResponse.json({ ok: false }, { status: 404 });

  await prisma.directConversationParticipant.updateMany({
    where: { conversationId: id, userId: user.id, OR: [{ lastReadAt: null }, { lastReadAt: { lt: message.createdAt } }] },
    data: { lastReadAt: message.createdAt },
  });

  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
