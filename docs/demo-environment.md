# Isolated demo deployment

Production: leave DEMO_MODE=false and DEMO_ISOLATION_CONFIRMED=false.

Demo: deploy the same source to a separate service and hostname (e.g. demo.dreamdayplatform.com).
Before enabling either flag:
- Provision a new database with distinct credentials and seed only synthetic test data.
- Provision a separate private R2 bucket and bucket-scoped credentials.
- Configure Stripe test credentials and a separate test webhook.
- Do not configure production Resend credentials or audiences; outgoing mail is suppressed by sendMail in demo mode.
- Restrict the entire hostname using an access gateway such as Cloudflare Access, including API routes.
- Use separate OAuth credentials or disable OAuth at the gateway in the demo.
- Verify that production credentials are inaccessible to the demo service.
- Set DEMO_MODE=true and DEMO_ISOLATION_CONFIRMED=true only after completing the above checks.

Run `npm run db:seed` manually against the isolated database. In that environment only, set
`DEMO_ACCOUNT_PASSWORDS` to a JSON object mapping the chosen fixture emails to unique demo passwords
(16 to 72 bytes). Supply passwords through the environment's secret store. Seeding fills missing
passwords and leaves existing passwords alone. Demo admins also need a separate authenticator secret.

Use the standard login form in both environments. Verify that passwordless attempts fail even when both
demo flags are enabled and that the demo cannot reach production data, storage, email or live Stripe payments.

## Session rollout

Migration `20261129000000_server_sessions` adds the `sessions` and `admin_mfa_state` tables. The startup
schema check applies the same SQL. Verify this on the isolated demo database first.

All users must sign in again after rollout, including demo users. Serve production builds over HTTPS on both the production and demo hostnames.

The demo seed explicitly adds the demo administrator to its sample wedding and grants portal access
to the sample vendor bookings. Re-run the seed only on the isolated demo when preparing a fresh
test environment. For existing demo data that must be kept, add the tester to the relevant wedding
or grant portal access to their intended booking in that environment.
