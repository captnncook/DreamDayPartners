import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ADMIN_GOOGLE_EMAIL } from "@/lib/admin-google";
import { getOAuthSessionContext, setSession } from "@/lib/session";
import { consumeGoogleOAuth, verifyGoogleIdentity } from "@/lib/google-oauth";
import { beginGoogleRegistration, clearGoogleRegistration } from "@/lib/google-registration";
import { completeClaimViaOAuth } from "@/lib/complete-claim";
import { completePendingRegistrationViaOAuth } from "@/lib/complete-pending-registration";

import { withErrorLogging } from "@/lib/apiErrorLogging";
async function GETImpl(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || req.nextUrl.origin;
  const session = await getOAuthSessionContext();
  const flow = await consumeGoogleOAuth(searchParams.get("state"), session?.hash ?? null);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (error || !code || !flow || !clientId || !clientSecret) {
    return NextResponse.redirect(`${appUrl}/login?error=google_cancelled`);
  }
  const { claimToken, pendingToken } = flow;

  // Exchange code for tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      code_verifier: flow.verifier,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${appUrl}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  }).catch(() => null);

  if (!tokenRes?.ok) {
    return NextResponse.redirect(`${appUrl}/login?error=google_token`);
  }

  const tokens = await tokenRes.json().catch(() => null);
  const identity = await verifyGoogleIdentity(tokens?.id_token, flow.nonce, clientId);
  if (!identity) return NextResponse.redirect(`${appUrl}/login?error=google_identity`);

  if (flow.linkUserId) {
    const linkError = () => NextResponse.redirect(`${appUrl}/instellingen?google=failed`);
    if (session?.user?.id !== flow.linkUserId || session.user.role === "admin" || session.user.email.toLowerCase() !== identity.email) {
      return linkError();
    }
    try {
      const updated = await prisma.user.updateMany({
        where: { id: flow.linkUserId, email: session.user.email, role: { not: "admin" },
          OR: [{ googleSubject: null }, { googleSubject: identity.subject }] },
        data: { googleSubject: identity.subject },
      });
      if (updated.count && identity.picture && session.user.role === "couple") {
        await prisma.user.updateMany({ where: { id: flow.linkUserId, avatar: null }, data: { avatar: identity.picture } });
      }
      return updated.count ? NextResponse.redirect(`${appUrl}/instellingen?google=linked`) : linkError();
    } catch (linkFailure) {
      if (typeof linkFailure === "object" && linkFailure && "code" in linkFailure && linkFailure.code === "P2002") return linkError();
      throw linkFailure;
    }
  }

  if (identity.email === ADMIN_GOOGLE_EMAIL && !claimToken && !pendingToken) {
    const admin = await prisma.user.findFirst({
      where: { role: "admin", email: { equals: ADMIN_GOOGLE_EMAIL, mode: "insensitive" } },
      select: { id: true },
    });
    if (!admin || !(await setSession(admin.id, { verifiedAdminGoogle: identity }))) {
      return NextResponse.redirect(`${appUrl}/login?error=admin_mfa_required`);
    }
    await clearGoogleRegistration();
    return NextResponse.redirect(`${appUrl}/admin`);
  }

  const user = await prisma.user.findUnique({ where: { googleSubject: identity.subject }, select: { id: true, role: true } });
  if (user?.role === "admin") return NextResponse.redirect(`${appUrl}/login?error=admin_mfa_required`);

  if (claimToken) {
    const result = await completeClaimViaOAuth(claimToken, identity);
    if (!result.ok) return NextResponse.redirect(`${appUrl}/claim/${claimToken}?error=${encodeURIComponent(result.error)}`);
    return NextResponse.redirect(`${appUrl}/leveranciers/mijn-profiel`);
  }

  if (pendingToken) {
    const result = await completePendingRegistrationViaOAuth(pendingToken, identity);
    if (!result.ok) return NextResponse.redirect(`${appUrl}/aanmelden?error=${encodeURIComponent(result.error)}`);
    return NextResponse.redirect(new URL(result.redirect, appUrl));
  }

  if (!user) {
    const existing = await prisma.user.findFirst({
      where: { email: { equals: identity.email, mode: "insensitive" } },
      select: { role: true },
    });
    if (existing) return NextResponse.redirect(`${appUrl}/login?error=${existing.role === "admin" ? "admin_mfa_required" : "google_link_required"}`);
    await beginGoogleRegistration(identity);
    return NextResponse.redirect(`${appUrl}/aanmelden?google=1`);
  }

  if (identity.picture && user.role === "couple") await prisma.user.updateMany({ where: { id: user.id, avatar: null }, data: { avatar: identity.picture } });
  if (!(await setSession(user.id))) return NextResponse.redirect(`${appUrl}/login?error=admin_mfa_required`);
  await clearGoogleRegistration();
  return NextResponse.redirect(`${appUrl}/dashboard`);
}

export const GET = withErrorLogging(GETImpl);
