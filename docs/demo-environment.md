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

Acceptance checks: passwordless login is rejected in production and for non-demo identities;
demo role selector is absent in production; demo accounts work in the isolated service;
no production records, storage, email or live Stripe payments are accessible.
This configuration is not a substitute for the remaining session and authorization fixes.
