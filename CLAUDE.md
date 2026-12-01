# DreamDay Platform

Next.js (App Router) + Prisma/PostgreSQL platform voor weddingplanners, bruidsparen en leveranciers.

## Kritieke conventies

- **Databaseschema**: nieuwe tabellen/kolommen moeten óók in `scripts/ensure-schema.js` (draait bij startup via `src/instrumentation.ts`). Prisma migrate wordt niet gebruikt in productie.
- **E-mails**: altijd via de template-helpers in `src/lib/mail.ts` (gebruik `emailLayout()`). Geen losse inline-HTML in routes.
- **Taal**: alle UI-teksten in het Nederlands.

## Designsysteem

Volg [DreamDay Platform – UI/UX Design Guidelines](docs/design-system.md). De centrale tokens en componentklassen staan in `src/app/globals.css`. De hoofd-layout laadt Outfit en de gedeelde overgangen. Gebruik de bestaande componenten en ontwerpregels ook voor nieuwe schermen.

## Verificatie

- `npx tsc --noEmit` moet schoon zijn.
- Visuele wijzigingen controleren met Playwright-screenshot op 1280px én 400px breed.
