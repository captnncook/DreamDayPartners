import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { publicUserSelect, toPublicUser } from "@/lib/public-user";
import { prisma } from "@/lib/prisma";
import { isSessionRequestAllowed, setSession } from "@/lib/session";
import { authRateLimit } from "@/lib/auth-rate-limit";
import { withErrorLogging } from "@/lib/apiErrorLogging";
import { logActivitySignal, getClientIp } from "@/lib/activitySignal";

function invalidLogin() {
  return NextResponse.json({ error: "Ongeldige inloggegevens" }, { status: 401 });
}

async function POSTImpl(req: NextRequest) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const { email, password, adminCode } = body ?? {};

  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  const limited = await authRateLimit(req, "login", normalizedEmail);
  if (limited) return limited;

  if (!normalizedEmail || normalizedEmail.length > 254 || typeof password !== "string" || !password) {
    return invalidLogin();
  }

  const user = await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { ...publicUserSelect, email: true, passwordHash: true } });
  if (!user?.passwordHash || !(await compare(password, user.passwordHash))) {
    await logActivitySignal("login_failed", getClientIp(req), normalizedEmail);
    return invalidLogin();
  }

  if (user.role === "admin" && (typeof adminCode !== "string" || !adminCode)) {
    return NextResponse.json({ adminCodeRequired: true }, { status: 401 });
  }
  if (!(await setSession(user.id, {
    expectedPasswordHash: user.passwordHash,
    adminCode: typeof adminCode === "string" ? adminCode : undefined,
  }))) {
    if (user.role === "admin") {
      return NextResponse.json({ error: "Code ongeldig of tijdelijk geblokkeerd" }, { status: 401 });
    }
    return invalidLogin();
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: { loginCount: { increment: 1 }, lastLoginAt: new Date() },
    });
  } catch (err) {
    console.error("[login] failed to record login stats:", err);
  }

  return NextResponse.json({ user: { ...toPublicUser(user), email: user.email } });
}

export const POST = withErrorLogging(POSTImpl);
