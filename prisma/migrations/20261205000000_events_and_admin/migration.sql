CREATE TABLE IF NOT EXISTS "wedding_events" (
  "id" TEXT PRIMARY KEY,
  "title" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "startsOn" DATE NOT NULL,
  "endsOn" DATE NOT NULL CHECK ("endsOn" >= "startsOn"),
  "location" TEXT NOT NULL,
  "description" TEXT
);

CREATE INDEX IF NOT EXISTS "wedding_events_startsOn_idx" ON "wedding_events" ("startsOn");

CREATE TABLE IF NOT EXISTS "wedding_event_vendors" (
  "eventId" TEXT NOT NULL REFERENCES "wedding_events"("id") ON DELETE CASCADE,
  "vendorId" TEXT NOT NULL REFERENCES "vendors"("id") ON DELETE CASCADE,
  PRIMARY KEY ("eventId", "vendorId")
);

CREATE INDEX IF NOT EXISTS "wedding_event_vendors_vendorId_idx" ON "wedding_event_vendors" ("vendorId");

CREATE TABLE IF NOT EXISTS "vendor_type_changes" (
  "userId" TEXT PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "email" TEXT NOT NULL,
  "previousType" TEXT,
  "proposedType" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);

CREATE INDEX IF NOT EXISTS "direct_conversation_participants_userId_idx" ON "direct_conversation_participants" ("userId");
CREATE INDEX IF NOT EXISTS "direct_messages_conversationId_createdAt_idx" ON "direct_messages" ("conversationId", "createdAt");

ALTER TABLE "weddings" ADD COLUMN IF NOT EXISTS "lastActivityAt" TIMESTAMP(3);

-- Use the timestamps available for existing weddings so deploying this
-- migration does not reset everyone’s activity date to today.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "weddings" WHERE "lastActivityAt" IS NULL) THEN
    WITH history AS (
      SELECT "weddingId", "updatedAt" AS changed FROM "tasks"
      UNION ALL SELECT "weddingId", "updatedAt" FROM "wedding_vendors"
      UNION ALL SELECT "weddingId", "updatedAt" FROM "draaiboeken"
      UNION ALL SELECT "weddingId", "createdAt" FROM "guests"
      UNION ALL SELECT "weddingId", "createdAt" FROM "documents"
      UNION ALL SELECT "weddingId", "createdAt" FROM "wedding_team_members"
      UNION ALL SELECT "weddingId", GREATEST("createdAt", "acceptedAt") FROM "wedding_team_invites"
      UNION ALL SELECT "weddingId", "createdAt" FROM "vendor_wedding_invites"
      UNION ALL SELECT "weddingId", "createdAt" FROM "vendor_reviews"
      UNION ALL SELECT "weddingId", "createdAt" FROM "message_threads"
      UNION ALL SELECT t."weddingId", m."createdAt" FROM "messages" m JOIN "message_threads" t ON t.id = m."threadId"
      UNION ALL SELECT v."weddingId", d."createdAt" FROM "deliverables" d JOIN "wedding_vendors" v ON v.id = d."vendorBookingId"
    ), latest AS (
      SELECT "weddingId", max(changed) AS changed FROM history GROUP BY "weddingId"
    )
    UPDATE "weddings" w
    SET "lastActivityAt" = GREATEST(w."createdAt", w."updatedAt", (SELECT changed FROM latest WHERE "weddingId" = w.id))
    WHERE w."lastActivityAt" IS NULL;
  END IF;
END $$;

ALTER TABLE "weddings" ALTER COLUMN "lastActivityAt" SET DEFAULT CURRENT_TIMESTAMP,
                       ALTER COLUMN "lastActivityAt" SET NOT NULL;

CREATE OR REPLACE FUNCTION dreamday_touch_wedding_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(NEW) - 'lastActivityAt') IS DISTINCT FROM (to_jsonb(OLD) - 'lastActivityAt') THEN
    NEW."lastActivityAt" := GREATEST(NEW."lastActivityAt", clock_timestamp() AT TIME ZONE 'UTC');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER dreamday_wedding_activity
BEFORE UPDATE ON "weddings" FOR EACH ROW EXECUTE FUNCTION dreamday_touch_wedding_row();

CREATE OR REPLACE FUNCTION dreamday_touch_wedding_child() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  row_data jsonb;
  wedding_id text;
  edited_at timestamp(3) := statement_timestamp() AT TIME ZONE 'UTC';
BEGIN
  IF TG_OP = 'UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN RETURN NULL; END IF;
  row_data := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  IF TG_NARGS = 0 THEN
    wedding_id := row_data ->> 'weddingId';
  ELSE
    EXECUTE format('SELECT "weddingId" FROM %I WHERE id = $1', TG_ARGV[0])
      INTO wedding_id USING row_data ->> TG_ARGV[1];
  END IF;
  IF wedding_id IS NOT NULL THEN
    -- One parent update per statement also covers large spreadsheet imports.
    UPDATE "weddings" SET "lastActivityAt" = edited_at
    WHERE id = wedding_id AND "lastActivityAt" < edited_at;
  END IF;
  RETURN NULL;
END $$;

DO $$
DECLARE child text;
BEGIN
  FOREACH child IN ARRAY ARRAY['wedding_team_members', 'wedding_team_invites', 'wedding_vendors',
    'vendor_wedding_invites', 'vendor_reviews', 'guests', 'seating_tables', 'budgets',
    'tasks', 'draaiboeken', 'message_threads', 'documents']
  LOOP
    EXECUTE format('CREATE OR REPLACE TRIGGER dreamday_wedding_activity AFTER INSERT OR UPDATE OR DELETE ON %I
      FOR EACH ROW EXECUTE FUNCTION dreamday_touch_wedding_child()', child);
  END LOOP;
END $$;

CREATE OR REPLACE TRIGGER dreamday_wedding_activity AFTER INSERT OR UPDATE OR DELETE ON "budget_items"
FOR EACH ROW EXECUTE FUNCTION dreamday_touch_wedding_child('budgets', 'budgetId');
CREATE OR REPLACE TRIGGER dreamday_wedding_activity AFTER INSERT OR UPDATE OR DELETE ON "draaiboek_items"
FOR EACH ROW EXECUTE FUNCTION dreamday_touch_wedding_child('draaiboeken', 'draaiboekId');
CREATE OR REPLACE TRIGGER dreamday_wedding_activity AFTER INSERT OR UPDATE OR DELETE ON "messages"
FOR EACH ROW EXECUTE FUNCTION dreamday_touch_wedding_child('message_threads', 'threadId');
CREATE OR REPLACE TRIGGER dreamday_wedding_activity AFTER INSERT OR UPDATE OR DELETE ON "deliverables"
FOR EACH ROW EXECUTE FUNCTION dreamday_touch_wedding_child('wedding_vendors', 'vendorBookingId');
