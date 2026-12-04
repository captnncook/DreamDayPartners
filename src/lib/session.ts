import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { selfUserSelect, type SelfUser } from "./public-user";
import { adminGoogleSessionProof, isExpectedAdminGoogleIdentity, type VerifiedAdminGoogleIdentity } from "./admin-google";
import { isAdminMfaCurrent, verifyAdminMfa } from "./admin-mfa";
import { prisma } from "./prisma";
import { hashToken } from "./token-hash";

const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const IMPERSONATION_TTL = 30 * 60 * 1000;
const secure = process.env.NODE_ENV === "production";
const sessionCookie = secure ? "__Host-ddp_session" : "ddp_session_v2";
const proofCookie = secure ? "__Host-ddp_support" : "ddp_support_v2";
const cookieOptions = { httpOnly: true, secure, path: "/", sameSite: "lax" as const };
export type SessionUser = SelfUser;

export function isSessionRequestAllowed(req: Request) {
  const origin = req.headers.get("origin");
  return origin === null || origin === new URL(process.env.NEXT_PUBLIC_APP_URL || req.url).origin;
}

function currentHash(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  const token = cookieStore.get(sessionCookie)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? hashToken(token) : undefined;
}

async function loadSession() {
  const tokenHash = currentHash(await cookies());
  if (!tokenHash) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: { select: selfUserSelect },
      impersonatedUser: { select: selfUserSelect },
    },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  if (session.user.role === "admin") {
    const proof = session.adminMfaKeyHash;
    if (proof?.startsWith("google:")) {
      const account = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { googleSubject: true },
      });
      if (adminGoogleSessionProof(session.userId, session.user.email, account?.googleSubject ?? null) !== proof) return null;
    } else if (!isAdminMfaCurrent(session.userId, proof)) {
      return null;
    }
  }
  return session;
}

function canImpersonate(target: SessionUser | null): target is SessionUser {
  return target !== null && ["planner", "team_member", "couple", "vendor"].includes(target.role);
}

export async function getSession(): Promise<SessionUser | null> {
  const session = await loadSession();
  if (!session) return null;
  if (!session.impersonationExpiresAt) return session.user;
  if (session.user.role !== "admin" || session.impersonationExpiresAt <= new Date() ||
      !canImpersonate(session.impersonatedUser)) return null;
  return session.impersonatedUser;
}

export async function getOAuthSessionContext() {
  const session = await loadSession();
  if (!session) return null;
  return { hash: session.tokenHash, user: session.impersonationExpiresAt ? null : session.user };
}

export async function getImpersonationStatus() {
  const session = await loadSession();
  if (session?.user.role !== "admin" || !session.impersonationExpiresAt ||
      session.impersonationExpiresAt <= new Date() || !canImpersonate(session.impersonatedUser)) {
    return { active: false } as const;
  }
  return { active: true, target: session.impersonatedUser, admin: session.user } as const;
}

export async function setSession(
  userId: string,
  options: { expectedPasswordHash?: string; adminCode?: string; verifiedAdminGoogle?: VerifiedAdminGoogleIdentity } = {},
): Promise<boolean> {
  const cookieStore = await cookies();
  const previousHash = currentHash(cookieStore);
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL);
  const created = await prisma.$transaction(async (tx) => {
    const [user] = await tx.$queryRaw<{ passwordHash: string | null; role: string; email: string; googleSubject: string | null }[]>`
      SELECT "passwordHash", role, email, "googleSubject" FROM "users" WHERE id = ${userId} FOR UPDATE
    `;
    if (!user || (options.expectedPasswordHash !== undefined && user.passwordHash !== options.expectedPasswordHash)) return false;
    let adminMfaKeyHash: string | null = null;
    if (options.verifiedAdminGoogle) {
      const identity = options.verifiedAdminGoogle;
      const { subject } = identity;
      if (user.role !== "admin" || !isExpectedAdminGoogleIdentity(identity) ||
          user.email.toLowerCase() !== identity.email ||
          (user.googleSubject !== null && user.googleSubject !== subject)) return false;
      adminMfaKeyHash = adminGoogleSessionProof(userId, user.email, subject);
      if (!adminMfaKeyHash) return false;

      // Bind on first successful login and keep the link unique across accounts.
      if (user.googleSubject === null) {
        try {
          await tx.user.update({ where: { id: userId }, data: { googleSubject: subject } });
        } catch (error) {
          if (typeof error === "object" && error && "code" in error && error.code === "P2002") return false;
          throw error;
        }
      }
    } else if (user.role === "admin") {
      if (!options.expectedPasswordHash || !options.adminCode) return false;
      adminMfaKeyHash = await verifyAdminMfa(tx, userId, options.adminCode);
      if (!adminMfaKeyHash) return false;
    }
    if (previousHash) await tx.session.deleteMany({ where: { tokenHash: previousHash } });
    await tx.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt, adminMfaKeyHash } });
    return true;
  });
  if (!created) return false;
  cookieStore.set(sessionCookie, token, { ...cookieOptions, expires: expiresAt });
  clearProofCookie(cookieStore);
  clearLegacyCookies(cookieStore);
  return true;
}

function clearLegacyCookies(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  for (const name of ["ddp_session", "ddp_impersonate"]) {
    if (cookieStore.has(name)) cookieStore.set(name, "", { ...cookieOptions, maxAge: 0 });
  }
}

function clearProofCookie(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  if (cookieStore.has(proofCookie)) cookieStore.set(proofCookie, "", { ...cookieOptions, maxAge: 0 });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const tokenHash = currentHash(cookieStore);
  if (tokenHash) await prisma.session.deleteMany({ where: { tokenHash } });
  cookieStore.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  clearProofCookie(cookieStore);
  clearLegacyCookies(cookieStore);
}

export async function startImpersonation(targetUserId: string) {
  const session = await loadSession();
  if (session?.user.role !== "admin" || session.impersonationExpiresAt) return { error: "Geen toegang", status: 403 };
  const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: selfUserSelect });
  if (!target) return { error: "Account niet gevonden", status: 404 };
  if (!canImpersonate(target)) return { error: "Dit account kan niet worden overgenomen", status: 403 };
  const impersonationExpiresAt = new Date(Math.min(session.expiresAt.getTime(), Date.now() + IMPERSONATION_TTL));
  const proof = randomBytes(32).toString("base64url");
  const rotated = await rotateImpersonation(session, target.id, impersonationExpiresAt, hashToken(proof));
  if (!rotated) return { error: "Sessie gewijzigd of verlopen", status: 409 };
  (await cookies()).set(proofCookie, proof, { ...cookieOptions, expires: impersonationExpiresAt });
  return { admin: session.user, target };
}

export async function stopImpersonation() {
  const session = await loadSession();
  if (session?.user.role !== "admin") return null;
  if (!session.impersonationExpiresAt) return { admin: session.user, target: null };
  const cookieStore = await cookies();
  const proof = cookieStore.get(proofCookie)?.value;
  if (!proof || session.impersonationExpiresAt <= new Date() ||
      hashToken(proof) !== session.impersonationProofHash) return null;
  if (!(await rotateImpersonation(session, null, null, null))) return null;
  clearProofCookie(cookieStore);
  return { admin: session.user, target: session.impersonatedUser };
}

async function rotateImpersonation(
  session: { tokenHash: string; expiresAt: Date },
  impersonatedUserId: string | null,
  impersonationExpiresAt: Date | null,
  impersonationProofHash: string | null,
) {
  const token = randomBytes(32).toString("base64url");
  const { count } = await prisma.session.updateMany({
    where: { tokenHash: session.tokenHash, expiresAt: { gt: new Date() }, user: { role: "admin" } },
    data: { tokenHash: hashToken(token), impersonatedUserId, impersonationExpiresAt, impersonationProofHash },
  });
  if (!count) return false;
  const cookieStore = await cookies();
  cookieStore.set(sessionCookie, token, { ...cookieOptions, expires: session.expiresAt });
  return true;
}
