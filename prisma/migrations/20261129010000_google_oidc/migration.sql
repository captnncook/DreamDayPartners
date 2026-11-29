ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "googleSubject" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "users_googleSubject_key" ON "users"("googleSubject");
ALTER TABLE IF EXISTS "pending_registrations" ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "google_oauth_flows" (
    "stateHash" TEXT NOT NULL PRIMARY KEY,
    "browserHash" TEXT NOT NULL,
    "sessionHash" TEXT,
    "linkUserId" TEXT,
    "nonce" TEXT NOT NULL,
    "verifier" TEXT NOT NULL,
    "claimToken" TEXT,
    "pendingToken" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "google_oauth_flows_expiresAt_idx" ON "google_oauth_flows"("expiresAt");
