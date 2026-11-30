import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearSession, isSessionRequestAllowed } from "@/lib/session";
import { hash } from "bcryptjs";
import { hashToken } from "@/lib/token-hash";
import { authRateLimit } from "@/lib/auth-rate-limit";
import { withErrorLogging } from "@/lib/apiErrorLogging";

async function POSTImpl(req: NextRequest) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const limited = await authRateLimit(req, "reset-password");
  if (limited) return limited;
  const { token, password } = (await req.json().catch(() => null)) ?? {};
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token) ||
      typeof password !== "string") return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 400 });
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return NextResponse.json({ error: "Gebruik minimaal 8 tekens en maximaal 72 bytes" }, { status: 400 });
  }

  const tokenHash = hashToken(token);
  const rows = await prisma.$queryRaw<{ userId: string; expiresAt: Date }[]>`
    SELECT "userId", "expiresAt" FROM "password_reset_tokens" WHERE token = ${tokenHash}
  `;

  const row = rows[0];
  if (!row) return NextResponse.json({ error: "Ongeldige of verlopen link" }, { status: 404 });
  if (row.expiresAt <= new Date()) {
    return NextResponse.json({ error: "De link is verlopen. Vraag een nieuwe aan." }, { status: 410 });
  }

  const passwordHash = await hash(password, 12);

  const reset = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${row.userId} FOR UPDATE`;
    const consumed = await tx.$executeRaw`
      DELETE FROM "password_reset_tokens"
      WHERE "userId" = ${row.userId} AND token = ${tokenHash} AND "expiresAt" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
    `;
    if (!consumed) return false;
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    await tx.session.deleteMany({
      where: { OR: [{ userId: row.userId }, { impersonatedUserId: row.userId }] },
    });
    return true;
  });
  if (!reset) return NextResponse.json({ error: "Ongeldige of verlopen link" }, { status: 404 });

  await clearSession();
  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
