// Ensure all required DB columns exist before app starts
const { Pool } = require("pg");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const STATEMENTS = [
  `ALTER TABLE "guests" ADD COLUMN IF NOT EXISTS "isChild" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "guests" ADD COLUMN IF NOT EXISTS "allergies" TEXT`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "specificDate" TIMESTAMP(3)`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "description" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "isPremium" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "photos" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "city" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "priceFrom" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "priceTo" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "priceUnit" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "specializations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "busyDates" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "reviewLinkUrl" TEXT`,

  `ALTER TABLE "vendor_reviews" ADD COLUMN IF NOT EXISTS "ratingQuality" INTEGER NOT NULL DEFAULT 5`,
  `ALTER TABLE "vendor_reviews" ADD COLUMN IF NOT EXISTS "ratingCommunication" INTEGER NOT NULL DEFAULT 5`,
  `ALTER TABLE "vendor_reviews" ADD COLUMN IF NOT EXISTS "ratingReliability" INTEGER NOT NULL DEFAULT 5`,
  `ALTER TABLE "vendor_reviews" ADD COLUMN IF NOT EXISTS "ratingValue" INTEGER NOT NULL DEFAULT 5`,
  `ALTER TABLE "vendor_reviews" ADD COLUMN IF NOT EXISTS "wouldRecommend" BOOLEAN NOT NULL DEFAULT true`,
  `ALTER TABLE "vendor_reviews" DROP COLUMN IF EXISTS "rating"`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "coverPhoto" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "emblemPhoto" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "contactPerson" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "disabledModules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "extraModules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3)`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "avgResponseMinutes" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "responseSampleCount" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "endDate" TIMESTAMP(3)`,
  `ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "locationCity" TEXT`,
  `ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "province" TEXT`,
  `ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION`,
  `ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION`,
  `ALTER TABLE "draaiboeken" ADD COLUMN IF NOT EXISTS "date" TIMESTAMP(3)`,
  `CREATE TABLE IF NOT EXISTS "platform_feedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rating" INTEGER NOT NULL,
    "text" TEXT,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "vendor_feature_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vendorId" TEXT NOT NULL REFERENCES "vendors"("id") ON DELETE CASCADE,
    "moduleKey" TEXT NOT NULL,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedBy" TEXT
  )`,

  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "viewCount" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "vendor_claim_requests" ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3)`,

  // Catalogus-overzicht (/leveranciers) filtert/sorteert op deze kolommen —
  // zonder index kost dat een full table scan bij elke pageload/filter.
  `CREATE INDEX IF NOT EXISTS "vendors_category_idx" ON "vendors" ("category")`,
  `CREATE INDEX IF NOT EXISTS "vendors_isPremium_idx" ON "vendors" ("isPremium")`,

  // Trouwlocatie-specifieke velden (capaciteit, eigenschappen, regels)
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "averageWeddingPrice" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "ceremonyMinGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "ceremonyMaxGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "receptionMinGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "receptionMaxGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "dinnerMinGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "dinnerMaxGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "partyMinGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "partyMaxGuests" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "hotelRooms" INTEGER`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "closingTime" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "soundLimit" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "setupTime" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "teardownTime" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "badWeatherPlan" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "outdoorSoundRule" TEXT`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "isOfficialCeremonyLocation" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "outdoorCeremonyPossible" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "accessibility" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "venueFacilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "cateringOptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "barOptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "environment" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "profileDetails" JSONB`,

  `CREATE TABLE IF NOT EXISTS "venue_rooms" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "surfaceArea" DOUBLE PRECISION,
    "ceilingHeight" DOUBLE PRECISION,
    "ceremonyMin" INTEGER,
    "ceremonyMax" INTEGER,
    "receptionMin" INTEGER,
    "receptionMax" INTEGER,
    "dinnerMin" INTEGER,
    "dinnerMax" INTEGER,
    "partyMin" INTEGER,
    "partyMax" INTEGER,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "venue_rooms_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "venue_rooms_vendor_fk" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "venue_rooms_vendorId_idx" ON "venue_rooms" ("vendorId")`,

  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "passwordHash" TEXT`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "emailNewMessage" BOOLEAN NOT NULL DEFAULT true`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "emailNewTask" BOOLEAN NOT NULL DEFAULT true`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "emailWeddingUpdate" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "emailWeeklyDigest" BOOLEAN NOT NULL DEFAULT true`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "loginCount" INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripeCancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripeCurrentPeriodEnd" TIMESTAMP(3)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "calendarToken" TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "users_calendarToken_key" ON "users" ("calendarToken")`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "premiumWeddingLimit" INTEGER`,

  `CREATE TABLE IF NOT EXISTS "admin_events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "targetEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_events_pkey" PRIMARY KEY ("id")
  )`,

  `CREATE TABLE IF NOT EXISTS "vendor_claim_requests" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "token" TEXT,
    "tokenExpiresAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    CONSTRAINT "vendor_claim_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vcr_token_key" UNIQUE ("token"),
    CONSTRAINT "vcr_vendor_fk" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "prt_user_key" UNIQUE ("userId"),
    CONSTRAINT "prt_token_key" UNIQUE ("token"),
    CONSTRAINT "prt_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "vendor_delete_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vendor_delete_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vdt_user_key" UNIQUE ("userId"),
    CONSTRAINT "vdt_token_key" UNIQUE ("token"),
    CONSTRAINT "vdt_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "pending_registrations" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "codeExpiresAt" TIMESTAMP(3) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pending_registrations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pr_verified_token_key" UNIQUE ("verifiedToken")
  )`,

  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "intakeData" JSONB`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "requiredIntakeKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "depositAmount" DOUBLE PRECISION`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "depositDue" TIMESTAMP(3)`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "depositPaid" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "finalAmount" DOUBLE PRECISION`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "finalDue" TIMESTAMP(3)`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "finalPaid" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "contractUrl" TEXT`,
  `ALTER TABLE "wedding_vendors" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP`,

  `ALTER TABLE "draaiboek_items" ADD COLUMN IF NOT EXISTS "vendorBookingId" TEXT`,
  `ALTER TABLE "draaiboek_items" ADD COLUMN IF NOT EXISTS "isPublic" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "draaiboek_items" ADD COLUMN IF NOT EXISTS "phase" TEXT`,
  `ALTER TABLE "draaiboek_items" ADD COLUMN IF NOT EXISTS "assignedUserId" TEXT`,
  `ALTER TABLE "draaiboek_items" ADD COLUMN IF NOT EXISTS "visibleVendorIds" TEXT[] NOT NULL DEFAULT '{}'`,

  `ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "hiddenVendorCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`,
  `ALTER TABLE "guests" ADD COLUMN IF NOT EXISTS "groupId" TEXT`,
  `ALTER TABLE "guests" ADD COLUMN IF NOT EXISTS "groupName" TEXT`,
  `ALTER TABLE "guests" ADD COLUMN IF NOT EXISTS "groupType" TEXT`,
  `ALTER TABLE "guests" ADD COLUMN IF NOT EXISTS "registrationKey" TEXT`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "vendorTaskTemplates" JSONB`,
  `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "vendorBookingId" TEXT`,
  `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "sourceFieldKey" TEXT`,

  `ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "vendorBookingId" TEXT`,

  `CREATE TABLE IF NOT EXISTS "direct_conversations" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "direct_conversations_pkey" PRIMARY KEY ("id")
  )`,

  `CREATE TABLE IF NOT EXISTS "direct_conversation_participants" (
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "direct_conversation_participants_pkey" PRIMARY KEY ("conversationId", "userId"),
    CONSTRAINT "dcp_conv_fk" FOREIGN KEY ("conversationId") REFERENCES "direct_conversations"("id") ON DELETE CASCADE,
    CONSTRAINT "dcp_user_fk" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "direct_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "direct_messages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "dm_conv_fk" FOREIGN KEY ("conversationId") REFERENCES "direct_conversations"("id") ON DELETE CASCADE,
    CONSTRAINT "dm_sender_fk" FOREIGN KEY ("senderId") REFERENCES "users"("id")
  )`,

  `CREATE TABLE IF NOT EXISTS "vendor_wedding_invites" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "email1" TEXT NOT NULL,
    "email2" TEXT,
    "weddingDate" TIMESTAMP(3) NOT NULL,
    "weddingTitle" TEXT,
    "weddingId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vendor_wedding_invites_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vwi_vendor_fk" FOREIGN KEY ("vendorId") REFERENCES "vendors"("id") ON DELETE CASCADE,
    CONSTRAINT "vwi_wedding_fk" FOREIGN KEY ("weddingId") REFERENCES "weddings"("id") ON DELETE SET NULL
  )`,

  `CREATE TABLE IF NOT EXISTS "wedding_team_invites" (
    "id" TEXT NOT NULL,
    "weddingId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "invitedByName" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    CONSTRAINT "wedding_team_invites_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "wedding_team_invites_token_key" UNIQUE ("token"),
    CONSTRAINT "wti_wedding_fk" FOREIGN KEY ("weddingId") REFERENCES "weddings"("id") ON DELETE CASCADE
  )`,

  `CREATE TABLE IF NOT EXISTS "deliverables" (
    "id" TEXT NOT NULL,
    "vendorBookingId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "dueDate" TIMESTAMP(3),
    "approvalRequired" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "fileUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "deliverables_pkey" PRIMARY KEY ("id")
  )`,

  `CREATE TABLE IF NOT EXISTS "error_logs" (
    "id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "digest" TEXT,
    "source" TEXT NOT NULL DEFAULT 'api',
    "route" TEXT,
    "method" TEXT,
    "statusCode" INTEGER,
    "userId" TEXT,
    "userEmail" TEXT,
    "userRole" TEXT,
    "requestId" TEXT,
    "context" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "error_logs_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "error_logs_status_idx" ON "error_logs" ("status")`,
  `CREATE INDEX IF NOT EXISTS "error_logs_createdAt_idx" ON "error_logs" ("createdAt")`,

  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "stripePaymentFailedAt" TIMESTAMP(3)`,

  `CREATE TABLE IF NOT EXISTS "admin_notes" (
    "id" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_notes_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "admin_notes_targetType_targetId_idx" ON "admin_notes" ("targetType", "targetId")`,

  `CREATE TABLE IF NOT EXISTS "activity_signals" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "ip" TEXT,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "activity_signals_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE INDEX IF NOT EXISTS "activity_signals_kind_createdAt_idx" ON "activity_signals" ("kind", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "activity_signals_ip_createdAt_idx" ON "activity_signals" ("ip", "createdAt")`,
];

const CLEANUP = [
  // Vendor.isPremium (catalogus) en User.isPremium (accountflag) konden uit
  // sync raken doordat de admin-accounts-toggle voorheen alleen User zette —
  // hier eenmalig/idempotent rechttrekken voor bestaande scheve gevallen.
  `UPDATE "vendors" v SET "isPremium" = u."isPremium"
   FROM "users" u
   WHERE v."userId" = u.id AND v."isPremium" IS DISTINCT FROM u."isPremium"`,

  // Remove duplicate draaiboek items — keep earliest per (draaiboekId, vendorId, title, startTime)
  `DELETE FROM "draaiboek_items"
   WHERE id NOT IN (
     SELECT DISTINCT ON ("draaiboekId", "vendorId", title, "startTime") id
     FROM "draaiboek_items"
     ORDER BY "draaiboekId", "vendorId", title, "startTime", "createdAt" ASC
   )`,
  // Remove duplicate guests — keep earliest per (weddingId, email)
  `DELETE FROM "guests"
   WHERE email IS NOT NULL AND id NOT IN (
     SELECT DISTINCT ON ("weddingId", email) id
     FROM "guests"
     WHERE email IS NOT NULL
     ORDER BY "weddingId", email, "createdAt" ASC
   )`,
  // Task titles and budget descriptions are not unique. Separate vendors
  // can independently use the same wording for valid rows.

];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  let ok = 0;
  let failed = 0;

  for (const sql of STATEMENTS) {
    try {
      await pool.query(sql);
      ok++;
    } catch (err) {
      console.error(`⚠️  Schema warning [${sql.slice(0, 60).trim()}...]: ${err.message}`);
      failed++;
    }
  }

  for (const sql of CLEANUP) {
    try {
      await pool.query(sql);
    } catch (err) {
      console.error(`⚠️  Cleanup warning: ${err.message}`);
    }
  }

  try {
    for (const migration of ["20261129000000_server_sessions", "20261129010000_google_oidc", "20261130000000_auth_rate_limits", "20261205000000_events_and_admin", "20261208000000_vendor_events_booking", "20261209000000_display_photos", "20261209010000_event_attendance"]) {
      await pool.query(readFileSync(join(__dirname, "../prisma/migrations", migration, "migration.sql"), "utf8"));
    }
  } finally {
    await pool.end();
  }
  console.log(`✅ Schema check done: ${ok} OK, ${failed} warnings`);
  console.log("✅ Duplicates cleaned");
}

main().catch((err) => {
  console.error("Required schema setup failed:", err.message);
  process.exitCode = 1;
});
