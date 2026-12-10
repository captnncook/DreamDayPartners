# iOS App Store-lancering

De iOS-app is een Capacitor-schil die de live site laadt (`capacitor.config.ts`). De app voegt `DreamDayApp` toe aan de user-agent. Site en server gebruiken die markering om onderdelen te verbergen die Apple in een app niet toestaat.

## Klaar in de code

- **Geen Stripe-betaling in de app** (richtlijn 3.1.1). Upgradeknoppen, plankeuze en abonnementsbeheer zijn in de app verborgen. `/api/billing/checkout` weigert verzoeken uit de app. Leveranciers sluiten Premium af via de website.
- **Geen Google-login in de app.** Google blokkeert inloggen in een webview. Zonder externe login is Sign in with Apple (4.8) ook niet verplicht. `/api/auth/google` stuurt de app terug naar `/login`.
- **Offlinescherm**: `www/offline.html` verschijnt als de site niet laadt (`server.errorPath`).
- **Supportpagina**: `/support`, bruikbaar als Support-URL in App Store Connect.
- **Privacy-manifest**: `ios/App/App/PrivacyInfo.xcprivacy` (geen tracking; naam, e-mail, foto's en gebruikersinhoud voor app-functionaliteit).
- **Apparaatvereiste** `arm64` in plaats van het verouderde `armv7`.
- Account verwijderen kan voor bruidsparen (Instellingen) en leveranciers (Profiel bewerken).

## Nog open zonder developer-account

- **Productie-URL.** `dreamdayplatform.com` is nog een Squarespace-pagina met "Coming Soon". Zet `PRODUCTION_URL` in `capacitor.config.ts` en de knop in `www/offline.html` pas om als dat domein naar Railway wijst.
- **Account verwijderen voor planners en teamleden.** Deze rollen ontstaan via uitnodigingen in de app, maar kunnen hun account niet zelf verwijderen (richtlijn 5.1.1(v)).
- **iPad.** De app ondersteunt iPhone en iPad (`TARGETED_DEVICE_FAMILY = 1,2`). Dan test Apple ook op iPad en zijn iPad-screenshots verplicht. Overweeg alleen iPhone.
- **Risico op minimale functionaliteit (4.2).** De app blijft een webview. Pushmeldingen zouden helpen, maar die vereisen een developer-account (APNs-sleutel).
- **Screenshots** (6,9" iPhone, eventueel 13" iPad), beschrijving, trefwoorden en promotietekst.
- **Reviewer-testaccount**: een bruidspaar- en een leveranciersaccount met voorbeeldgegevens.

## Na het aanmaken van het developer-account

1. Team kiezen in Xcode (Signing & Capabilities), bundle ID `com.dreamdayplatform.app` registreren.
2. App aanmaken in App Store Connect met Support-URL `/support` en privacybeleid-URL `/privacy`.
3. Privacylabels invullen, overeenkomstig `PrivacyInfo.xcprivacy`.
4. `npx cap sync ios` (Capacitor CLI vereist Node 22 of hoger), daarna in Xcode Product > Archive en uploaden naar TestFlight.
5. Testen op een fysieke iPhone, daarna indienen voor review met de reviewer-accounts in de notities.
