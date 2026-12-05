-- One-time grant for the linked Sierlust test account. Future dashboard
-- preferences remain editable through the normal vendor settings.
WITH dashboard AS (
  SELECT ARRAY[
    'timelinePlanner',
    'checklistDeadlines',
    'logisticsPanel',
    'moodboardUploader',
    'guestDataPanel',
    'photoUpload',
    'documentUpload',
    'setlistPlanner',
    'menuBuilder',
    'couvertCalculator',
    'shotlistBuilder',
    'galleryDelivery',
    'videoDelivery',
    'bruidsteamBuilder',
    'materialChecklist',
    'venueRooms',
    'vendorAccessTimes',
    'dayOfContact',
    'rittenPlanner',
    'chauffeurInfo',
    'portieCalculator'
  ]::text[] AS modules
)
UPDATE "vendors" AS v
SET "extraModules" = ARRAY(
      SELECT DISTINCT module FROM unnest(v."extraModules" || dashboard.modules) AS module ORDER BY module
    ),
    "disabledModules" = ARRAY(
      SELECT module FROM unnest(v."disabledModules") AS module WHERE module <> ALL(dashboard.modules)
    )
FROM "users" AS u, dashboard
WHERE v."userId" = u.id AND u.email = 'info@sierlust.nl' AND u.role = 'vendor'
  AND v."archivedAt" IS NULL AND lower(trim(v.name)) = 'sierlust';
