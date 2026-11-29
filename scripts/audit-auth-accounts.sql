BEGIN TRANSACTION READ ONLY;

WITH accounts AS (
    SELECT role,
           "passwordHash" IS NOT NULL AND btrim("passwordHash") <> '' AS has_password,
           lower(btrim(email)) IN (
               'admin@dreamday.nl', 'planner@dreamday.nl', 'emma@example.nl', 'thomas@example.nl',
               'bloemen@roos.nl', 'dj@beats.nl', 'info@tasty.nl', 'hallo@lichtvang.nl',
               'info@studioeeuwig.nl', 'studio@glowbridal.nl', 'boekingen@velvetnotes.nl',
               'sanne@zoetenzo.nl', 'events@dehaar.nl', 'rijden@classiccars.nl', 'hallo@foreveryours.nl'
           ) AS matches_demo_fixture
    FROM users
)
SELECT role, matches_demo_fixture, has_password, count(*) AS accounts
FROM accounts
GROUP BY role, matches_demo_fixture, has_password
ORDER BY role, matches_demo_fixture DESC, has_password;

COMMIT;
