import { NextRequest, NextResponse } from "next/server";
import { DEMO_USERS } from "@/lib/demo-users";
import { prisma } from "@/lib/prisma";
import { sendMail, passwordResetEmail } from "@/lib/mail";
import { randomBytes } from "crypto";
import { logAdminEvent } from "@/lib/adminEvent";

import { withErrorLogging } from "@/lib/apiErrorLogging";
async function POSTImpl(req: NextRequest) {
  const { email } = await req.json();
  if (typeof email !== "string" || !email.trim()) return NextResponse.json({ error: "E-mailadres verplicht" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true, email: true, name: true, passwordHash: true } });

  // Always return ok to prevent email enumeration
  const fixtureEmail = Object.values(DEMO_USERS).some((fixture) => fixture.email === user?.email) || user?.email === "thomas@example.nl";
  if (!user || (!user.passwordHash && fixtureEmail)) return NextResponse.json({ ok: true });

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.$executeRawUnsafe(
    `INSERT INTO "password_reset_tokens" (id, "userId", token, "expiresAt")
     VALUES ($1, $2, $3, $4)
     ON CONFLICT ("userId") DO UPDATE SET token = $3, "expiresAt" = $4, "createdAt" = NOW()`,
    randomBytes(8).toString("hex"),
    user.id,
    token,
    expiresAt
  );

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const resetUrl = `${appUrl}/wachtwoord-reset/${token}`;

  const tpl = passwordResetEmail(resetUrl);
  await sendMail({ to: user.email, subject: tpl.subject, html: tpl.html });
  await logAdminEvent("password_reset", `Wachtwoordreset aangevraagd door ${user.name}`, user.email);

  return NextResponse.json({ ok: true });
}

export const POST = withErrorLogging(POSTImpl);
