import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isSessionRequestAllowed, setSession } from "@/lib/session";
import { sendMail, claimWelcomeEmail } from "@/lib/mail";
import { logAdminEvent } from "@/lib/adminEvent";
import bcrypt from "bcryptjs";

import { withErrorLogging } from "@/lib/apiErrorLogging";
const MAX_ATTEMPTS = 10;

async function loadValidRequest(token: string) {
  const request = await prisma.vendorClaimRequest.findUnique({ where: { token }, include: { vendor: true } });
  if (!request || request.status !== "approved") return { error: "Ongeldige of verlopen link" as const };
  if (request.attempts >= MAX_ATTEMPTS) return { error: "Te veel pogingen, neem contact op" as const };
  if (!request.tokenExpiresAt || request.tokenExpiresAt < new Date()) return { error: "Deze link is verlopen" as const };
  return { request };
}

async function GETImpl(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const result = await loadValidRequest(token);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });

  return NextResponse.json({
    vendorName: result.request.vendor.name,
    vendorCategory: result.request.vendor.category,
    email: result.request.email,
  });
}

async function POSTImpl(req: NextRequest) {
  if (!isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  const { token, password } = await req.json();
  if (!token) return NextResponse.json({ error: "Token verplicht" }, { status: 400 });

  const result = await loadValidRequest(token);
  if ("error" in result) {
    if (token) {
      await prisma.vendorClaimRequest.updateMany({
        where: { token, status: "approved" },
        data: { attempts: { increment: 1 } },
      });
    }
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  const { request } = result;

  if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return NextResponse.json({ error: "Wachtwoord moet minimaal 8 tekens zijn" }, { status: 400 });
  }

  const email = request.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email } });
    if (existing && existing.role !== "vendor") return null;
    const consumed = await tx.vendorClaimRequest.updateMany({
      where: { id: request.id, status: "approved", token, tokenExpiresAt: { gt: new Date() }, attempts: { lt: MAX_ATTEMPTS } },
      data: { status: "completed", token: null, completedAt: new Date() },
    });
    if (!consumed.count) return null;
    const account = existing
      ? await tx.user.update({ where: { id: existing.id, role: "vendor" }, data: { passwordHash } })
      : await tx.user.create({ data: {
          email, name: request.vendor.contactPerson || request.vendor.name,
          role: "vendor", vendorType: request.vendor.category, passwordHash,
        } });
    if (existing) {
      await tx.session.deleteMany({ where: { OR: [{ userId: account.id }, { impersonatedUserId: account.id }] } });
    }
    await tx.vendor.update({ where: { id: request.vendorId }, data: { userId: account.id, email } });
    return account;
  });
  if (!user || !(await setSession(user.id, { expectedPasswordHash: passwordHash }))) {
    return NextResponse.json({ error: "De activatielink is ongeldig of al gebruikt." }, { status: 409 });
  }

  const welcome = claimWelcomeEmail(request.vendor.name);
  await sendMail({ to: request.email, subject: welcome.subject, html: welcome.html });
  await logAdminEvent("account_created", `${request.vendor.name} heeft het profiel geactiveerd`, request.email);

  return NextResponse.json({ ok: true, redirect: "/leveranciers/mijn-profiel" });
}

export const GET = withErrorLogging(GETImpl);
export const POST = withErrorLogging(POSTImpl);
