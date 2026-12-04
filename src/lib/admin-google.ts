import { createHash } from "node:crypto";

export const ADMIN_GOOGLE_EMAIL = "info@dreamdayplatform.com";
const ADMIN_WORKSPACE_DOMAIN = "dreamdayplatform.com";

export type VerifiedAdminGoogleIdentity = {
  email: string;
  subject: string;
  hostedDomain: string | null;
};

export function isExpectedAdminGoogleIdentity(identity: VerifiedAdminGoogleIdentity) {
  const subject = process.env.ADMIN_GOOGLE_SUBJECT?.trim();
  return identity.email === ADMIN_GOOGLE_EMAIL &&
    (subject ? identity.subject === subject : identity.hostedDomain === ADMIN_WORKSPACE_DOMAIN);
}

// Validate sessions against the current account and its stored Google subject.
// Google Workspace proves authority over the address at first login. The stable
// subject pins subsequent logins even if Google later reassigns the address.
export function adminGoogleSessionProof(userId: string, email: string, subject: string | null) {
  const configuredSubject = process.env.ADMIN_GOOGLE_SUBJECT?.trim();
  if (!subject || email.toLowerCase() !== ADMIN_GOOGLE_EMAIL ||
      (configuredSubject && subject !== configuredSubject)) return null;

  const digest = createHash("sha256").update(JSON.stringify([userId, ADMIN_GOOGLE_EMAIL, subject])).digest("hex");
  return `google:${digest}`;
}
