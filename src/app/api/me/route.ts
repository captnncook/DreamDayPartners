import { NextRequest, NextResponse } from "next/server";
import { selfUserSelect, type SelfUser } from "@/lib/public-user";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { logAdminEvent } from "@/lib/adminEvent";
import { withErrorLogging } from "@/lib/apiErrorLogging";

function respondWithUser(user: SelfUser) {
  return NextResponse.json({ user }, {
    headers: { "Cache-Control": "no-store" },
  });
}

async function GETImpl() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  return respondWithUser(user);
}

async function PATCHImpl(req: NextRequest) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) {
    if (!body.name?.trim()) return NextResponse.json({ error: "Naam verplicht" }, { status: 400 });
    data.name = body.name.trim();
  }
  if (body.email !== undefined && user.role === "admin") {
    const email = body.email.toLowerCase().trim();
    if (!email) return NextResponse.json({ error: "E-mailadres verplicht" }, { status: 400 });
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== user.id) return NextResponse.json({ error: "E-mailadres al in gebruik" }, { status: 409 });
    data.email = email;
  }
  if (body.emailNewMessage !== undefined) data.emailNewMessage = !!body.emailNewMessage;
  if (body.emailNewTask !== undefined) data.emailNewTask = !!body.emailNewTask;
  if (body.emailWeddingUpdate !== undefined) data.emailWeddingUpdate = !!body.emailWeddingUpdate;
  if (body.emailWeeklyDigest !== undefined) data.emailWeeklyDigest = !!body.emailWeeklyDigest;

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: selfUserSelect,
  });

  if (body.email !== undefined && user.email !== updated.email) {
    await logAdminEvent("email_change", `Beheerder wijzigde eigen e-mailadres: ${user.email} → ${updated.email}`, updated.email);
  }

  return respondWithUser(updated);
}

export const GET = withErrorLogging(GETImpl);
export const PATCH = withErrorLogging(PATCHImpl);
