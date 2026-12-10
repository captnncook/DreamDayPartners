import { NextRequest, NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getOAuthSessionContext, isSessionRequestAllowed } from "@/lib/session";
import { beginGoogleOAuth } from "@/lib/google-oauth";

import { withErrorLogging } from "@/lib/apiErrorLogging";
import { isNativeAppUserAgent } from "@/lib/native-app";
async function GETImpl(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  // Google blokkeert inloggen in een webview, dus ook in de app.
  if (isNativeAppUserAgent(req.headers.get("user-agent"))) {
    return NextResponse.redirect(new URL("/login", appUrl || req.nextUrl.origin), 303);
  }
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET || !appUrl) {
    return NextResponse.redirect(new URL("/login?error=google_configuration", appUrl || req.nextUrl.origin), 303);
  }

  const claimToken = req.nextUrl.searchParams.get("claim");
  const pendingToken = req.nextUrl.searchParams.get("pending");

  const linking = req.nextUrl.searchParams.get("link") === "1";
  const session = await getOAuthSessionContext();
  const linkUser = linking && session?.user;
  if ((linking || req.method === "POST") && (!linking || req.method !== "POST" || !isSessionRequestAllowed(req))) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }
  if (linking && (!linkUser || linkUser.role === "admin" || claimToken || pendingToken)) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
  }
  if ([claimToken, pendingToken].some((token) => token !== null && !/^[A-Za-z0-9_-]{16,128}$/.test(token)) ||
      (claimToken && pendingToken)) {
    return NextResponse.json({ error: "Ongeldige inlogaanvraag" }, { status: 400 });
  }
  if (linkUser) {
    const form = await req.formData().catch(() => null);
    const password = form?.get("password");
    const account = await prisma.user.findUnique({ where: { id: linkUser.id }, select: { passwordHash: true } });
    if (typeof password !== "string" || !account?.passwordHash || !(await compare(password, account.passwordHash))) {
      return NextResponse.redirect(`${appUrl}/instellingen?google=failed`, 303);
    }
  }
  const { state, nonce, challenge } = await beginGoogleOAuth({
    sessionHash: session?.hash ?? null, linkUserId: linkUser ? linkUser.id : null, claimToken, pendingToken,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });

  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, linking ? 303 : 307);
}

export const GET = withErrorLogging(GETImpl);
export const POST = withErrorLogging(GETImpl);
