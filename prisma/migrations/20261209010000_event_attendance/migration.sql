ALTER TABLE "wedding_events" ADD COLUMN IF NOT EXISTS "ticketUrl" TEXT;
CREATE TABLE IF NOT EXISTS "event_attendance_requests" (
  "eventId" TEXT NOT NULL REFERENCES "wedding_events"("id") ON DELETE CASCADE,
  "vendorId" TEXT NOT NULL REFERENCES "vendors"("id") ON DELETE CASCADE,
  PRIMARY KEY ("eventId", "vendorId")
);
