# DreamDay Platform

DreamDay is een platform voor bruidsparen, weddingplanners, teamleden, leveranciers en beheerders. Het brengt bruiloftsplanning, gasten en RSVP, budget, taken, draaiboeken, Dream Teams, bestanden en berichten samen. De openbare website bevat onder meer een leverancierscatalogus en informatie voor nieuwe gebruikers.

## Wegwijs in de code

| Locatie | Verantwoordelijkheid |
| --- | --- |
| `src/app` | Openbare pagina's en aangemelde schermen. Next.js gebruikt `(app)` als routegroep, zonder dat die naam in de URL verschijnt. |
| `src/app/api` | Route handlers voor onder andere accounts, bruiloften, boekingen, chats, documenten en betaalwebhooks. |
| `src/lib` | Gedeelde regels en koppelingen. Begin bij `session.ts` voor sessies, `wedding-access.ts` voor bruiloftstoegang en `wedding-documents.ts` voor documentrechten. |
| `src/components`, `src/app/globals.css` | Gedeelde schermonderdelen, leveranciersmodules en het designsysteem. De ontwerpconventies staan in [de UI/UX-richtlijnen](docs/design-system.md). |
| `prisma`, `scripts/ensure-schema.js`, `src/instrumentation.ts` | PostgreSQL-datamodel, migratiehistorie en schema-aanpassingen bij opstart. |
| `capacitor.config.ts`, `android`, `ios`, `www` | Capacitor-configuratie, native projecten en lokale HTML-bundel. De native apps openen de gehoste website en delen de backend met de webversie. |

Het Prisma-model `Wedding` vormt de kern van de planning. `WeddingTeamMember` koppelt gebruikers aan een bruiloft en `WeddingVendor` koppelt een leverancier via een boeking. De bijbehorende API-routes staan hoofdzakelijk onder `src/app/api/weddings`. Algemene privéberichten lopen via `src/app/api/dm`. De server bepaalt per route welke gegevens de ingelogde gebruiker mag zien of wijzigen.

## Lokaal werken en verifiëren

Railway gebruikt Node.js 22 en npm 10. Gebruik voor een vergelijkbare ontwikkelomgeving een actuele patchversie van Node.js 22 met npm 10.

1. Voer `npm ci` uit. De postinstall-stap genereert de Prisma-client.
2. Kopieer `.env.example` naar `.env`. Zet `DATABASE_URL` op een ontwikkel- of stagingdatabase met het DreamDay-schema. Gebruik een bestaande kopie met geschoonde testgegevens. Zie [auth-rollout.md](docs/auth-rollout.md) voor het bekende probleem met de initiële migraties op een lege database.
3. Start de website met `npm run dev` en open `http://localhost:3000`.
4. Voer `npx tsc --noEmit` en `npm run build` apart uit. De huidige Next.js-configuratie laat de build doorgaan bij TypeScript-fouten. Gebruik het [testplan](docs/TESTPLAN.md) voor de handmatige gebruikersreizen en [de demo-instructies](docs/demo-environment.md) voor een geïsoleerde demo.

`npm run lint` verwijst naar ESLint. De repository bevat momenteel geen ESLint-configuratie voor die opdracht.

## Hosting en externe diensten

| Dienst | Gebruik en configuratie |
| --- | --- |
| PostgreSQL | Applicatiegegevens en sessies. Configureer `DATABASE_URL`. |
| Cloudflare R2 | Bestanden en afbeeldingen. Configureer de `R2_*`-variabelen in `.env.example`. |
| Resend | Transactionele mail vanuit `src/lib/mail.ts`. De optionele variabelen `RESEND_AUDIENCE_COUPLE` en `RESEND_AUDIENCE_VENDOR` configureren de doelgroepen. |
| Stripe | Abonnementen en betaalwebhooks. Configureer de Stripe-sleutel en het webhooksecret. |
| Google OAuth | Optionele aanmelding en accountkoppeling. Configureer de client-ID en het clientsecret. |
| Railway | Bouw en hosting. `railway.toml` start `scripts/deploy.sh`. |

`scripts/deploy.sh` voert de schemacontrole uit, probeert `prisma migrate deploy` en roept vervolgens `npm start` aan. `npm start` voert de schemacontrole opnieuw uit. De Next.js-instrumentatie voert bij het opstarten een deels overlappende set SQL-opdrachten uit. Het schemacontrolescript bevat ook bestaande dataopschoning voor premiumstatus en dubbele records. Gebruik voor nieuwe omgevingen of wijzigingen aan de migratievolgorde eerst een geïsoleerde database.

De migratiehistorie bevat overlappende initiële migraties. Het bestaande uitroldocument beschrijft die beperking en de inrichting van beheerdersauthenticatie. Gebruik voor overdracht van diensttoegang en secrets de instellingen van de betreffende dienst. [Authenticatie-uitrol](docs/auth-rollout.md)

## Opschoning

De niet-aangeroepen componenten `EditableNotes` en `VendorContactSheet` zijn verwijderd. De opmerking `Drag handle` in het oude contactpaneel beschreef de visuele greep bovenaan dat paneel. De bestaande routes voor bruiloftsnotities en leverancierscontact blijven beschikbaar.
