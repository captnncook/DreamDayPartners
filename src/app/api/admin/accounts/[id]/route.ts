import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getSession, isSessionRequestAllowed } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { sendMail, premiumGrantedEmail, vendorTypeChangeEmail } from "@/lib/mail";
import { logAdminEvent } from "@/lib/adminEvent";
import { hashToken } from "@/lib/token-hash";
import { translations } from "@/lib/i18n";

import { withErrorLogging } from "@/lib/apiErrorLogging";
// DELETE — verwijder account
async function DELETEImpl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user || user.role !== "admin" || !isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const { id } = await params;
  if (id === user.id) return NextResponse.json({ error: "Je kunt je eigen account niet verwijderen" }, { status: 400 });

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

// PATCH — e-mailadres en/of isPremium wijzigen, of bevestiging vragen voor een nieuw leverancierstype.
async function PATCHImpl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user || user.role !== "admin" || !isSessionRequestAllowed(req)) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Ongeldige wijziging." }, { status: 400 });

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Gebruiker niet gevonden" }, { status: 404 });

  if (body.vendorType !== undefined) {
    const type = body.vendorType as unknown;
    const labels: Record<string, string> = translations.nl.adminAccounts.vendorTypeLabels;
    if (target.role !== "vendor" || typeof type !== "string" || !Object.hasOwn(labels, type) ||
      body.email !== undefined || body.isPremium !== undefined || type === target.vendorType) {
      return NextResponse.json({ error: "Kies een nieuw leverancierstype voor dit account." }, { status: 400 });
    }
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const confirmation = new URL("/leverancierstype-bevestigen", process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin);
    confirmation.hash = token;
    const proposal = { tokenHash, email: target.email, previousType: target.vendorType, proposedType: type, expiresAt: new Date(Date.now() + 86400000) };
    await prisma.vendorTypeChange.upsert({ where: { userId: id }, create: { userId: id, ...proposal }, update: proposal });
    try {
      await sendMail({ to: target.email, ...vendorTypeChangeEmail(target.name, labels[type], confirmation.href), skipAudience: true, requireDelivery: true });
    } catch (issue) {
      await prisma.vendorTypeChange.deleteMany({ where: { userId: id, tokenHash } });
      console.error("Vendor type confirmation email failed", issue instanceof Error ? issue.message : issue);
      return NextResponse.json({ error: "De bevestigingsmail kon niet worden verstuurd." }, { status: 502 });
    }
    return NextResponse.json({ pendingVendorType: type }, { status: 202 });
  }

  const data: Record<string, unknown> = {};

  if (body.email !== undefined) {
    const email = body.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.id !== id) {
      return NextResponse.json({ error: "Dit e-mailadres is al in gebruik" }, { status: 409 });
    }
    data.email = email;
  }

  if (body.isPremium !== undefined) {
    data.isPremium = Boolean(body.isPremium);
  }

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, email: true, isPremium: true, name: true, vendorType: true },
  });

  // Vendor.isPremium (catalogus-sortering/badge op /leveranciers) staat los
  // van User.isPremium — zonder deze sync verandert een admin-toggle hier
  // niets aan de zichtbare listing.
  if (body.isPremium !== undefined) {
    await prisma.vendor.updateMany({ where: { userId: id }, data: { isPremium: Boolean(body.isPremium) } });
  }

  // Send premium granted email when toggling on
  if (body.isPremium === true && !target.isPremium) {
    const tpl = premiumGrantedEmail(updated.name, updated.vendorType);
    await sendMail({ to: updated.email, subject: tpl.subject, html: tpl.html, role: "vendor", name: updated.name });
  }

  if (body.email !== undefined && target.email !== updated.email) {
    await prisma.vendorTypeChange.deleteMany({ where: { userId: id, email: { not: updated.email } } });
    await logAdminEvent("email_change", `E-mailadres van ${updated.name} gewijzigd: ${target.email} → ${updated.email}`, updated.email);
  }

  return NextResponse.json({ user: updated });
}

export const DELETE = withErrorLogging(DELETEImpl);
export const PATCH = withErrorLogging(PATCHImpl);
