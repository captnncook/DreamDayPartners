import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

const lifetime = 600;
const secure = process.env.NODE_ENV === "production";
const cookieName = secure ? "__Host-ddp_google_oauth" : "ddp_google_oauth";
const cookieOptions = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const randomToken = () => randomBytes(32).toString("base64url");
const digest = (token: string) => createHash("sha256").update(token).digest("base64url");

export async function beginGoogleOAuth(options: {
  sessionHash: string | null;
  linkUserId: string | null;
  claimToken: string | null;
  pendingToken: string | null;
}) {
  const state = randomToken();
  const verifier = randomToken();
  const nonce = randomToken();
  const browser = randomToken();
  const now = new Date();
  await prisma.googleOAuthFlow.deleteMany({ where: { expiresAt: { lte: now } } });
  await prisma.googleOAuthFlow.create({
    data: {
      ...options, stateHash: digest(state), browserHash: digest(browser), nonce, verifier,
      expiresAt: new Date(now.getTime() + lifetime * 1000),
    },
  });
  (await cookies()).set(cookieName, browser, { ...cookieOptions, maxAge: lifetime });
  return { state, nonce, challenge: digest(verifier) };
}

export async function consumeGoogleOAuth(state: string | null, sessionHash: string | null) {
  const cookieStore = await cookies();
  const browser = cookieStore.get(cookieName)?.value;
  const tokenFormat = /^[A-Za-z0-9_-]{43}$/;
  if (!state || !browser || !tokenFormat.test(state) || !tokenFormat.test(browser)) return null;
  const where = { stateHash: digest(state), browserHash: digest(browser), sessionHash, expiresAt: { gt: new Date() } };
  const flow = await prisma.googleOAuthFlow.findFirst({ where });
  if (!flow || !(await prisma.googleOAuthFlow.deleteMany({ where })).count) return null;
  cookieStore.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
  return flow;
}

export async function verifyGoogleIdentity(idToken: unknown, nonce: string, clientId: string) {
  if (typeof idToken !== "string") return null;
  try {
    const { payload } = await jwtVerify(idToken, googleKeys, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
      requiredClaims: ["iat", "exp", "sub", "nonce", "email", "email_verified"],
      maxTokenAge: "10m",
      clockTolerance: 5,
    });
    if (payload.nonce !== nonce || payload.email_verified !== true || typeof payload.email !== "string" ||
        typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 255 ||
        (payload.azp !== undefined && payload.azp !== clientId) ||
        (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== clientId)) return null;
    const email = payload.email.trim().toLowerCase();
    if (!email) return null;
    return {
      subject: payload.sub,
      picture: typeof payload.picture === "string" && /^https:\/\/([a-z0-9-]+\.)*googleusercontent\.com\//i.test(payload.picture) && payload.picture.length < 2048 ? payload.picture : null,
      email,
      name: typeof payload.name === "string" ? payload.name : "",
      hostedDomain: typeof payload.hd === "string" ? payload.hd.toLowerCase() : null,
    };
  } catch {
    return null;
  }
}
