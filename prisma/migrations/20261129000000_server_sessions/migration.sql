CREATE TABLE IF NOT EXISTS "sessions" (
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "adminMfaKeyHash" TEXT,
    "impersonatedUserId" TEXT,
    "impersonationExpiresAt" TIMESTAMP(3),
    "impersonationProofHash" TEXT,
    CONSTRAINT "sessions_pkey" PRIMARY KEY ("tokenHash"),
    CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "sessions_impersonatedUserId_fkey" FOREIGN KEY ("impersonatedUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "sessions_userId_idx" ON "sessions"("userId");
CREATE INDEX IF NOT EXISTS "sessions_impersonatedUserId_idx" ON "sessions"("impersonatedUserId");
CREATE INDEX IF NOT EXISTS "sessions_expiresAt_idx" ON "sessions"("expiresAt");

CREATE TABLE IF NOT EXISTS "admin_mfa_state" (
    "userId" TEXT NOT NULL,
    "lastUsedStep" INTEGER,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "windowStartedAt" TIMESTAMP(3),
    CONSTRAINT "admin_mfa_state_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "admin_mfa_state_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
