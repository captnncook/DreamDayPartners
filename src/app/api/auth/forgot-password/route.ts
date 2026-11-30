import { NextRequest, NextResponse } from "next/server";
import { DEMO_USERS } from "@/lib/demo-users";
import { isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { sendMail, passwordResetEmail } from "@/lib/mail";
import { randomBytes } from "crypto";
import { logAdminEvent } from "@/lib/adminEvent";

import { hashToken } from "@/lib/token-hash";
import { authRateLimit } from "@/lib/auth-rate-limit";
import { withErrorLogging } from "@/lib/apiErrorLogging";
async function POSTImpl(req: NextRequest) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const { email } = (await req.json().catch(() => null)) ?? {};
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const limited = await authRateLimit(req, "forgot-password", normalizedEmail);
  if (limited) return limited;
  if (!normalizedEmail || normalizedEmail.length > 254) {
    return NextResponse.json({ error: "E-mailadres verplicht" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true, email: true, name: true, passwordHash: true } });

  // Always return ok to prevent email enumeration
  const fixtureEmail = Object.values(DEMO_USERS).some((fixture) => fixture.email === user?.email) || user?.email === "thomas@example.nl";
  if (!user || (!user.passwordHash && fixtureEmail)) return NextResponse.json({ ok: true });

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.$executeRaw`
    INSERT INTO "password_reset_tokens" (id, "userId", token, "expiresAt")
    VALUES (${randomBytes(8).toString("hex")}, ${user.id}, ${hashToken(token)}, ${expiresAt})
    ON CONFLICT ("userId") DO UPDATE
    SET token = EXCLUDED.token, "expiresAt" = EXCLUDED."expiresAt", "createdAt" = NOW()
  `;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const resetUrl = `${appUrl}/wachtwoord-reset/${token}`;

  const tpl = passwordResetEmail(resetUrl);
  await sendMail({ to: user.email, subject: tpl.subject, html: tpl.html });
  await logAdminEvent("password_reset", `Wachtwoordreset aangevraagd door ${user.name}`, user.email);

  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
