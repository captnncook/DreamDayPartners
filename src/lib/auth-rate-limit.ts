import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/token-hash";

const limits = {
  rsvp: { windowSeconds: 15 * 60, ip: 40, account: 8 },
  login: { windowSeconds: 15 * 60, ip: 40, account: 12 },
  "forgot-password": { windowSeconds: 30 * 60, ip: 20, account: 3 },
  "reset-password": { windowSeconds: 15 * 60, ip: 30, account: 0 },
} as const;

function clientIp(req: Request) {
  // Railway sets this to the client address at its public edge.
  const real = req.headers.get("x-real-ip")?.trim();
  return real && isIP(real) ? real : "unknown";
}

async function takeAttempt(key: string, maxAttempts: number, windowSeconds: number) {
  const rows = await prisma.$queryRaw<{ attempts: number }[]>`
    INSERT INTO "auth_rate_limits" AS bucket ("key", "attempts", "expiresAt")
    VALUES (${key}, 1, statement_timestamp() + ${windowSeconds} * INTERVAL '1 second')
    ON CONFLICT ("key") DO UPDATE
    SET "attempts" = CASE WHEN bucket."expiresAt" <= statement_timestamp() THEN 1 ELSE bucket."attempts" + 1 END,
        "expiresAt" = CASE WHEN bucket."expiresAt" <= statement_timestamp() THEN EXCLUDED."expiresAt" ELSE bucket."expiresAt" END
    WHERE bucket."expiresAt" <= statement_timestamp() OR bucket."attempts" < ${maxAttempts}
    RETURNING "attempts"
  `;
  return rows.length > 0;
}

export async function authRateLimit(req: Request, action: keyof typeof limits, email?: string) {
  const { ip, account, windowSeconds } = limits[action];
  if (Math.random() < 1 / 128) {
    await prisma.$executeRaw`DELETE FROM "auth_rate_limits" WHERE "expiresAt" <= statement_timestamp()`;
  }

  const ipAllowed = await takeAttempt(`${action}:ip:${hashToken(clientIp(req))}`, ip, windowSeconds);
  const accountAllowed = ipAllowed && (!account || !email ||
    await takeAttempt(`${action}:account:${hashToken(email)}`, account, windowSeconds));
  if (accountAllowed) return null;

  return NextResponse.json(
    { error: "Te veel pogingen. Probeer het later opnieuw." },
    { status: 429, headers: { "Retry-After": String(windowSeconds) } },
  );
}
