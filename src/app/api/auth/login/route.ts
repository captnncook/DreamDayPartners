import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSession } from "@/lib/session";
import { compare } from "bcryptjs";
import { DEMO_USERS } from "@/lib/demo-users";
import { isDemoMode } from "@/lib/demo-mode";

import { withErrorLogging } from "@/lib/apiErrorLogging";
import { logActivitySignal, getClientIp } from "@/lib/activitySignal";
async function bumpLogin(userId: string) {
  try {
    await prisma.user.update({ where: { id: userId }, data: { loginCount: { increment: 1 }, lastLoginAt: new Date() } });
  } catch (err) {
    console.error("[login] failed to record login stats:", err);
  }
}

const DEMO_DEFAULTS = new Map(Object.entries(DEMO_USERS).map(([key, entry]) => [
  entry.email,
  { name: entry.name, role: ["admin", "planner", "couple"].includes(key) ? key : "vendor",
    vendorType: key === "weddingplanner_vendor" ? "weddingplanner" : key },
]));

async function POSTImpl(req: NextRequest) {
  const body = await req.json();
  const { email, password } = body as { email: string; password?: string };

  if (typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "Email verplicht" }, { status: 400 });
  }

  const normalizedEmail = email.trim().toLowerCase();
  let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  // Real account with password
  if (user && user.passwordHash) {
    if (typeof password !== "string" || !password) {
      return NextResponse.json({ error: "Wachtwoord verplicht" }, { status: 400 });
    }
    const valid = await compare(password, user.passwordHash);
    if (!valid) {
      await logActivitySignal("login_failed", getClientIp(req), email);
      return NextResponse.json({ error: "Onjuist wachtwoord" }, { status: 401 });
    }
    await setSession(user.id);
    await bumpLogin(user.id);
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }

  // Passwordless access is restricted to explicitly enabled isolated demos.
  const defaults = DEMO_DEFAULTS.get(normalizedEmail);
  if (!isDemoMode() || !defaults || password !== undefined) {
    return NextResponse.json({ error: "Ongeldige inloggegevens" }, { status: 401 });
  }
  if (user && (user.role !== defaults.role ||
      (defaults.role === "vendor" && user.vendorType !== defaults.vendorType))) {
    return NextResponse.json({ error: "Ongeldige inloggegevens" }, { status: 401 });
  }
  if (!user) {
    user = await prisma.user.create({
      data: { email: normalizedEmail, name: defaults.name, role: defaults.role,
        vendorType: defaults.role === "vendor" ? defaults.vendorType : null,
        isPremium: defaults.role !== "couple" },
    });
  }

  await setSession(user.id);
  await bumpLogin(user.id);
  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}

export const POST = withErrorLogging(POSTImpl);
