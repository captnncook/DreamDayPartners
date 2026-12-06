import { setTimeout as delay } from "node:timers/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { withErrorLogging } from "@/lib/apiErrorLogging";

const headers = { "Cache-Control": "private, no-store" };

function isTemporaryDnsError(issue: unknown): boolean {
  const pending = [issue];
  const visited = new Set<object>();
  while (pending.length) {
    const current = pending.pop();
    if (typeof current === "string" && /\bEAI_AGAIN\b/.test(current)) return true;
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);
    const error = current as Record<string, unknown>;
    pending.push(error.code, error.message, error.cause, error.meta, error.driverAdapterError, error.originalCode, error.originalMessage);
  }
  return false;
}

// GET /api/dm/unread — returns total count of unread DM messages
async function getUnread() {
  const user = await getSession();
  if (!user) return NextResponse.json({ count: 0 }, { headers });

  const [unread] = await prisma.$queryRaw<{ count: bigint; id: string; conversationId: string; sender: string; createdAt: Date }[]>`
    SELECT count(*) OVER () AS count, message.id, message."conversationId", message."createdAt", sender.name AS sender
    FROM direct_conversation_participants participant
    JOIN direct_messages message ON message."conversationId" = participant."conversationId"
    JOIN users sender ON sender.id = message."senderId"
    WHERE participant."userId" = ${user.id}
      AND message."senderId" <> ${user.id}
      AND (participant."lastReadAt" IS NULL OR message."createdAt" > participant."lastReadAt")
    ORDER BY message."createdAt" DESC, message.id DESC LIMIT 1
  `;
  if (!unread) return NextResponse.json({ count: 0 }, { headers });
  const { count, ...latest } = unread;
  return NextResponse.json({ count: Number(count), latest }, { headers });
}

export const GET = withErrorLogging(async () => {
  try {
    return await getUnread();
  } catch (issue) {
    if (!isTemporaryDnsError(issue)) throw issue;
  }
  await delay(250);
  try {
    return await getUnread();
  } catch (issue) {
    if (!isTemporaryDnsError(issue)) throw issue;
    console.warn("[dm/unread] Database DNS lookup temporarily unavailable.");
    return NextResponse.json({ error: "Berichten zijn tijdelijk niet bereikbaar." }, {
      status: 503,
      headers: { ...headers, "Retry-After": "20" },
    });
  }
});
