ALTER TABLE "vendors" ADD COLUMN IF NOT EXISTS "bookingUrl" TEXT;
ALTER TABLE "wedding_events" ADD COLUMN IF NOT EXISTS "organizerVendorId" TEXT REFERENCES "vendors"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "wedding_events_organizerVendorId_idx" ON "wedding_events"("organizerVendorId");
