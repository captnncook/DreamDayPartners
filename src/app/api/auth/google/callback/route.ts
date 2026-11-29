import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOAuthSessionContext, setSession } from "@/lib/session";
import { consumeGoogleOAuth, verifyGoogleIdentity } from "@/lib/google-oauth";
import { completeClaimViaOAuth } from "@/lib/complete-claim";
import { completePendingRegistrationViaOAuth } from "@/lib/complete-pending-registration";

import { withErrorLogging } from "@/lib/apiErrorLogging";
async function GETImpl(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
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
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${appUrl}/login?error=google_token`);
  }

  const tokens = await tokenRes.json();
  const identity = await verifyGoogleIdentity(tokens.id_token, flow.nonce, clientId);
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
      return updated.count ? NextResponse.redirect(`${appUrl}/instellingen?google=linked`) : linkError();
    } catch (linkFailure) {
      if (typeof linkFailure === "object" && linkFailure && "code" in linkFailure && linkFailure.code === "P2002") return linkError();
      throw linkFailure;
    }
  }

  const user = await prisma.user.findUnique({ where: { googleSubject: identity.subject }, select: { id: true, role: true } });
  if (user?.role === "admin") return NextResponse.redirect(`${appUrl}/login?error=admin_mfa_required`);

  if (claimToken) {
    const result = await completeClaimViaOAuth(claimToken, identity);
    if (!result.ok) return NextResponse.redirect(`${appUrl}/claim/${claimToken}?error=${encodeURIComponent(result.error)}`);
    return NextResponse.redirect(`${appUrl}/leveranciers/mijn-profiel`);
  }

  if (pendingToken) {
    const result = await completePendingRegistrationViaOAuth(pendingToken, identity, appUrl);
    if (!result.ok) return NextResponse.redirect(`${appUrl}/aanmelden?error=${encodeURIComponent(result.error)}`);
    return NextResponse.redirect(result.redirect);
  }

  if (!user) {
    // New user — redirect to registration with pre-filled email & name
    const existing = await prisma.user.findUnique({ where: { email: identity.email }, select: { id: true, role: true } });
    if (existing) return NextResponse.redirect(`${appUrl}/login?error=${existing.role === "admin" ? "admin_mfa_required" : "google_link_required"}`);
    const params = new URLSearchParams({
      email: identity.email,
      name: identity.name,
      provider: "google",
    });
    return NextResponse.redirect(`${appUrl}/aanmelden?${params}`);
  }

  if (!(await setSession(user.id))) return NextResponse.redirect(`${appUrl}/login?error=admin_mfa_required`);
  return NextResponse.redirect(`${appUrl}/dashboard`);
}

export const GET = withErrorLogging(GETImpl);
