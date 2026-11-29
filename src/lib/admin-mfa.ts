import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@prisma/client";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_MS = 30_000;
const ATTEMPT_WINDOW_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function getKey(userId: string) {
  const config = process.env.ADMIN_TOTP_SECRETS;
  if (!config) return null;
  try {
    const keys: unknown = JSON.parse(config);
    if (!keys || typeof keys !== "object" || !Object.hasOwn(keys, userId)) return null;
    const secret = (keys as Record<string, unknown>)[userId];
    if (typeof secret !== "string" || !/^[A-Z2-7]{32}$/.test(secret)) return null;
    const bits = Array.from(secret, (character) => BASE32.indexOf(character).toString(2).padStart(5, "0")).join("");
    return Buffer.from(bits.match(/.{8}/g)!.map((byte) => Number.parseInt(byte, 2)));
  } catch {
    return null;
  }
}

function keyHash(key: Buffer) {
  return createHash("sha256").update(key).digest("hex");
}

export function isAdminMfaCurrent(userId: string, hash: string | null) {
  const key = hash && getKey(userId);
  return Boolean(key && keyHash(key) === hash);
}

export function matchTotpStep(code: string, key: Buffer, now: number, lastUsedStep: number) {
  if (!/^\d{6}$/.test(code)) return null;
  const currentStep = Math.floor(now / STEP_MS);
  for (const step of [currentStep, currentStep - 1, currentStep + 1]) {
    if (step <= lastUsedStep) continue;
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const digest = createHmac("sha1", key).update(counter).digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const expected = ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
    if (timingSafeEqual(Buffer.from(code), Buffer.from(expected))) return step;
  }
  return null;
}

export async function verifyAdminMfa(tx: Prisma.TransactionClient, userId: string, code: string) {
  const key = getKey(userId);
  if (!key) return null;
  const now = Date.now();
  const state = await tx.adminMfaState.findUnique({ where: { userId } });
  const activeWindow = state?.windowStartedAt && now - state.windowStartedAt.getTime() < ATTEMPT_WINDOW_MS;
  const failedAttempts = activeWindow ? state.failedAttempts : 0;
  if (failedAttempts >= MAX_ATTEMPTS) return null;

  const step = matchTotpStep(code, key, now, state?.lastUsedStep ?? -1);
  const data = step === null
    ? { failedAttempts: failedAttempts + 1, windowStartedAt: activeWindow ? state.windowStartedAt : new Date(now) }
    : { failedAttempts: 0, windowStartedAt: null, lastUsedStep: step };
  await tx.adminMfaState.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return step === null ? null : keyHash(key);
}
