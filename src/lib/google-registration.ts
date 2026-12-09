import { createHash } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import { cookies } from "next/headers";

const secure = process.env.NODE_ENV === "production";
const cookieName = secure ? "__Host-ddp_google_registration" : "ddp_google_registration";
const cookieOptions = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
const audience = "dreamday-google-registration";
const lifetime = 30 * 60;

function encryptionKey() {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return secret ? createHash("sha256").update("dreamday-google-registration:").update(secret).digest() : null;
}

export async function beginGoogleRegistration(identity: { subject: string; email: string; name: string; picture?: string | null }) {
  const key = encryptionKey();
  if (!key) throw new Error("Missing Google configuration");
  const token = await new EncryptJWT({ email: identity.email, picture: identity.picture ?? null, name: identity.name.slice(0, 160) })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setSubject(identity.subject)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${lifetime}s`)
    .encrypt(key);
  (await cookies()).set(cookieName, token, { ...cookieOptions, maxAge: lifetime });
}

export async function getGoogleRegistration() {
  const token = (await cookies()).get(cookieName)?.value;
  const key = encryptionKey();
  if (!token || !key) return null;
  try {
    const { payload } = await jwtDecrypt(token, key, {
      audience, keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
      requiredClaims: ["sub", "exp", "email", "name"],
    });
    if (typeof payload.sub !== "string" || typeof payload.email !== "string" || typeof payload.name !== "string") return null;
    return { subject: payload.sub, email: payload.email, name: payload.name, picture: typeof payload.picture === "string" ? payload.picture : null };
  } catch {
    return null;
  }
}

export async function clearGoogleRegistration() {
  (await cookies()).set(cookieName, "", { ...cookieOptions, maxAge: 0 });
}
