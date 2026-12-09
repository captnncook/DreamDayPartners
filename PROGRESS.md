# DreamDay-interacties

## 1. Bestaande wijzigingen gecontroleerd

De werkboom was schoon. De correctie voor schuivende selecties en rollende cijfers staat op GitHub in commit `1014376` op `fix/interaction-motion`. De gecontroleerde hoofdbranch eindigt op `7b82b6e`. Dit bestand bestond nog niet.

Controle uitgevoerd met `git status -sb`, `git diff --stat`, `git log` en `git ls-remote`. In deze stap zijn geen applicatietests gedraaid.

Eerstvolgende actie is de fotostapel op de homepage controleren op daadwerkelijke beweging tussen voor- en achtergrond.

## 2. Fotostapel gecorrigeerd

De eerdere wissel verving de voorste afbeelding. Beide foto's behouden nu hun eigen element en bewegen bij het bladeren in 380 ms langs elkaar. De achterste foto is verborgen voor schermlezers. Bij verminderde beweging wisselt de volgorde direct.

Controle uitgevoerd met `git diff --check`. Eerstvolgende actie is de productiebuild testen en de beweging in Chromium meten op telefoon-, tablet- en laptopbreedte.

## 3. Beweging getest

De productiebuild en de TypeScript-controle zijn geslaagd. In Chromium op 390, 768 en 1440 px zijn beide richtingen van de fotowissel getest. Per wissel waren meerdere tussenposities meetbaar en alleen de voorste afbeelding werd toegankelijk aangeboden. Met verminderde beweging waren alleen begin- en eindstand meetbaar. De regressiecontrole van de selectieknop en de premiumprijs slaagde op alle drie de breedtes.

Eerstvolgende actie bij hervatting is de open- en sluitbeweging van een draaiboekitem meten in de lokale testbruiloft, inclusief terugkeer naar het aangetikte item en toetsenbordfocus. De metingen hierboven betreffen DreamDay. Visuele gelijkheid met de Teseria-demo is nog niet bevestigd.

## 4. Draaiboekdialoog gecontroleerd

De lokale testbruiloft had een leeg draaiboek. Voor de browsertest is één tijdelijk item toegevoegd en na afloop verwijderd. Op 390, 768 en 1440 px opende Enter het item met een gemeten transform-animatie. Escape startte de teruggaande schaalbeweging en de toetsenbordfocus keerde terug naar dezelfde rij. Alle drie controles slaagden.

Eerstvolgende actie is visuele beoordeling van deze branch door de eigenaar, met de DreamDay- en Teseria-voorbeelden naast elkaar. Een eventueel resterend verschil kan daarna gericht op het betreffende element worden aangepakt.

## 5. Teseria-referenties bekeken

In de openbare bibliotheek zijn de previews voor Add to cart, Hold to confirm, Icon morph, Password, Month calendar, Tabs, Tabs (pill style) en Popover geopend. De maandkalender toont gebeurtenissen per dag. De wachtwoorddemo geeft per regel feedback. De popover opent bij zijn knop. Toast was in de galerij zichtbaar. Voor Number flow en Progress is in deze ronde alleen de vermelding in de galerij bevestigd. Bij het openen van verdere previews verscheen een Pro-aanbod.

Eerstvolgende actie is deze patronen vergelijken met de draaiende lokale DreamDay-build op 390, 768 en 1440 px, inclusief een wijziging op de budgetpagina.

## 6. Wachtwoordknop en mobiele onderbalk aangepast

Bij de eerste Chromium-controle op 390 px onderschepte het gefocuste wachtwoordveld de klik op het oogje. Inloggen en registreren delen nu een knop die boven het veld blijft en de streep door hetzelfde oog tekent. De mobiele onderbalk heeft één verschuivende selectiepil en herkent de bruiloftspecifieke draaiboekroute. Beide bewegingen respecteren verminderde beweging.

Eerstvolgende actie is de aangepaste bediening testen en de budget- en uploadvoortgang bekijken.

## 7. Bedieningspatronen naast de referentie gecontroleerd

In Chromium op 390, 768 en 1440 px werken tonen en verbergen van het ingevulde wachtwoord, naar de volgende maand bladeren en een deadline kiezen. De geopende kalender past horizontaal. Op 390 px is een lokale proeftaak aangemaakt, de opslagmelding bekeken, verwijderen geannuleerd en daarna bevestigd. De onderbalk markeerde Taken en de pil verplaatste zich bij navigatie naar Dream Team.

Op de budgetpagina veranderde met gesimuleerde API-antwoorden het totaal van € 10.000 naar € 12.000. Bij € 1.800 uitgegeven werd het resterende bedrag € 10.200 en het percentage 15%. Bij het resterende bedrag werden op de drie schermbreedtes respectievelijk 22, 19 en 25 verschillende cijferstanden gemeten. Bij documentuploads met vertraagde testantwoorden waren het percentage, de tussenstand 1/2 en de eindstand 2/2 zichtbaar op alle drie breedtes. In de screenshot had Chromium de voortgangsbalk zijn eigen groene invulling gegeven. De balk gebruikt nu expliciet champagnegoud op een gedempte achtergrond.

Verschillen met Teseria die blijven gelden: toevoegen opent een invoerformulier, verwijderen heeft een expliciete bevestiging, de deadlinekalender selecteert een datum en taakmeldingen verschijnen als toast. De homepagefilters hebben een bewegende selectie, de links tussen bruiloftpagina’s wisselen van achtergrond. Bij registratie geldt de bestaande wachtwoordvalidatie.

Eerstvolgende actie is de uploadweergave opnieuw bekijken, verminderde beweging controleren en de build en typecontrole draaien.

## 8. Eindcontrole en visuele vergelijking

Ook de openbare galerijvoorbeelden van Number flow en Progress zijn nu daadwerkelijk in beeld bekeken. Teseria toont individuele cijferkolommen en een voortgangsdemo met een balk en ringen. In DreamDay is de balk tijdens de upload champagnegoud binnen de groene knop. De herhaalde uploadtest doorliep percentage, 1/2 en 2/2. Bij verminderde beweging waren de overgangsduren voor de mobiele pil en de oogstreep korter dan één milliseconde. De Next.js-productiebuild, TypeScript en git diff --check slaagden.

De eerstvolgende controle bij hervatting is de mobiele navigatie en het wachtwoordveld op een fysieke iPhone in Safari doorlopen. De controles in deze ronde zijn in Chromium uitgevoerd.

## 9. Drukfeedback en magnetische acties

Knoppen en draaiboekitems gebruiken de afzonderlijke CSS-schaal .96 tijdens indrukken. De registratie- en abonnementsknoppen volgen de muis op schermen vanaf 1024 px binnen een straal van 48 px rond de knop. De totale verplaatsing is begrensd op 10 px. Beide effecten respecteren verminderde beweging. git diff --check uitgevoerd. Eerstvolgende actie is herstelbare verwijderingen aansluiten en in de browser testen.

## 10. Verwijderingen herstelbaar gemaakt

Opgeslagen items worden direct uit de weergave gefilterd. Iedere verwijdering krijgt een eigen knop Ongedaan maken. Pas na tien seconden wordt de bestaande opslagactie uitgevoerd. In invoerformulieren worden verwijderde conceptrijen bewaard zodat ze op hun plaats kunnen worden teruggezet. De eerste TypeScript-controle voor de opgeslagen items slaagde. Eerstvolgende actie is de eindcontrole van indrukken, loslaten, magnetische afstand, ongedaan maken en definitief verwijderen.

## 11. Laadindeling op gegevensrijke pagina’s

De publieke catalogus en leveranciersprofielen hebben nu een laadweergave tijdens servernavigatie. Bij zoeken, filteren, pagineren en het openen van de kaart toont de catalogus kaarten of een kaartvlak op de plek van de resultaten. Ook documenten, Dream Team, leveranciers, berichten, uitnodigingen, analytische overzichten en beheer gebruiken nu laadrijen of kaarten. De centrale laadblokken zijn decoratief voor schermlezers en blijven stil bij verminderde beweging. git diff --check slaagde.

De browsercontrole op drukfeedback, het herstellen van het oorspronkelijke draaiboekitem, twee onafhankelijke verwijderingen en magnetische acties is geslaagd. Eerstvolgende actie is de laadindelingen met vertraagde antwoorden op drie schermbreedtes testen en de productiebuild draaien.

## 12. Responsieve laadweergaven getest

Met vertraagde antwoorden in de productiebuild zijn categorie kiezen, resultaten tonen en de kaart laden getest op 390, 768 en 1440 px. De catalogus toonde respectievelijk één, twee en drie kolommen zonder horizontale overflow. Na het laden verdwenen de placeholders. De kaart behield 480 px hoogte tot de lege toestand bekend was. Bij verminderde beweging waren de laadblokken stil. Ook de voortgang van een verwijdering blijft bij interne navigatie beschikbaar. Voor leveranciermodules wordt een item na de hersteltermijn op ID uit de actuele databaseversie verwijderd.

Eerstvolgende actie is de afzonderlijke TypeScript-controle en productiebuild herhalen en de definitieve opslagactie met lokale testgegevens controleren.

## 13. Eindcontrole

De productiebuild, de afzonderlijke TypeScript-controle en git diff --check slaagden. In de definitieve productiebuild slaagden de cataloguscontroles opnieuw op 390, 768 en 1440 px. Een gesimuleerde fout bij het ophalen van bestanden verving de laadrijen door de foutmelding. In dezelfde build zijn indrukken en loslaten, de magnetische begrenzing, onafhankelijk herstel van twee verwijderingen, herstel na interne navigatie en het herstellen van het draaiboekitem met zijn oorspronkelijke ID gecontroleerd. Twee gelijktijdige verwijderingen via de intake-API behielden de overige foto’s, gangen en hun volgorde in de lokale testdatabase.

Eerstvolgende actie bij hervatting is de drukfeedback, het bereik van Ongedaan maken en de laadweergave op een fysieke iPhone in Safari doorlopen.

## 14. Mobiele laadweergave gecontroleerd in WebKit

GitHub en de lokale branch stonden bij aanvang op `0fcd28c`. De oorspronkelijke apparaatcontrole vereist een fysieke iPhone. Deze Linux-werkruimte heeft geen gekoppeld toestel. De lokale productiebuild is aanvullend getest met Playwright WebKit en de aanraakprofielen van iPhone 13 (390 px) en iPhone SE (320 px). Met vertraagde catalogusdata verscheen één kolom zonder horizontale overflow. Na een tik op de kaartweergave bleef de laadruimte 480 px hoog tot de lege toestand bekend was. Bij verminderde beweging bleven de laadblokken stil.

Eerstvolgende actie is de herstelknop en drukfeedback op het draaiboekitem in dezelfde WebKit-testomgeving controleren.

## 15. Herstelknop en draaiboek gecontroleerd in WebKit

Via lokale HTTPS zijn in het iPhone 13-profiel twee taken met gesimuleerde API-antwoorden verwijderd. Met een tik op Ongedaan maken kwam de eerste taak terug. Alleen voor de tweede taak volgde na de hersteltermijn een verwijderverzoek. Bij een tijdelijk draaiboekitem in de lokale testdatabase is met ingedrukte pointer schaal 0,96 gemeten. Verwijderen en herstellen via de aanraakbediening bracht de rij met dezelfde database-ID terug. Het testitem is daarna opgeruimd. git diff --check slaagde.

Eerstvolgende actie is deze bediening in Safari op een fysieke iPhone verifiëren, inclusief ingedrukt houden met een vinger en de bereikbaarheid van de herstelknop boven de onderste Safari-werkbalk. Daarvoor is een gekoppeld toestel of een toegankelijke echte-apparaatsessie nodig.

## 16. Tekst tijdens vensterbeweging

Het paneel gebruikte verschillende schaalfactoren voor breedte en hoogte. Daardoor werden de letters tijdens de overgang uitgerekt. De centrale beweging gebruikt nu verplaatsing en een groeiend zichtbaar gebied. Ook popovers en suggesties openen met tekst op eindgrootte. De bestaande aanraakfeedback blijft beschikbaar. git diff --check uitgevoerd. Volgende actie is evenementbeheer en afspraaklinks aansluiten, gevolgd door de browsertest.

## 17. Evenementen en afspraaklinks aangesloten

Het bestaande adminformulier is hergebruikt. Een leverancier kan via het profiel evenementen publiceren, is automatisch deelnemer en kan de eigen evenementen bewerken. De server bepaalt het eigenaarschap. Bij bewerken blijven andere deelnemers behouden. Het profiel heeft een optioneel veld voor een externe HTTPS-afspraaklink. Prisma Client is opnieuw gegenereerd. Volgende actie is de leveranciersconfiguraties doorlopen en de nieuwe routes testen.

## 18. Leveranciersfuncties en toegangsrechten gecontroleerd

In Chromium zijn alle 26 leveranciersconfiguraties geopend als leverancier en bruidspaar. Per categorie is een intakeveld opgeslagen en met de andere rol opnieuw opgehaald. Bestanden zijn nu bereikbaar voor ieder type. Opleveringen ondersteunen indienen door de leverancier en goedkeuren door het bruidspaar. Beide rollen en de geweigerde leveranciersgoedkeuring zijn getest. Evenementen aanmaken en bewerken als admin en leverancier, afscherming van andermans evenement, deelnemersbehoud en afspraaklinkvalidatie zijn getest in de lokale productiebuild. De venstertekst hield bij openen en sluiten dezelfde breedte op 390, 768 en 1440 px, met terugkeer van toetsenbordfocus. Volgende actie is de specialistische modules en de bestaande categorie ceremoniemeester nalopen.

## 19. Specialistische dashboards en overdracht

Alle 26 configuraties en de bestaande categorie ceremoniemeester zijn met beide rollen geopend. De 199 geconfigureerde intake- en logistiekvelden over deze scenario’s zijn geschreven en teruggelezen. De ceremoniemeester krijgt de planningsconfiguratie en de ingeklapte leveranciersweergave krijgt het leverancier-ID en de verplichte intakevelden mee. In Chromium zijn een openingsdans, een galerij- en filmtoelichting, locatieruimte, noodcontact en chauffeur via de interface opgeslagen en bij het paar gecontroleerd. De profielknop verwees bij beide agendaproviders naar de ingevoerde URL. Productiebuild, TypeScript en git diff --check slaagden. De waarde per specialisme en de dekking staan in docs/leverancierscontrole.md.

Eerstvolgende praktische actie vóór vrijgave is een proefbruiloft doorlopen met Sierlust en een bruidspaar, inclusief daadwerkelijke externe afspraak, bestandsopslag, mailontvangst en bediening op een fysieke telefoon.

## 20. Brede schermen, navigatie en registratie
De app-overzichten kunnen op laptop en desktop de beschikbare breedte benutten. De navigatie, catalogus en open plekken in het Dream Team hebben groepen. De catalogus sorteert onafhankelijk van de woonplaats. De aanmeldknoppen voor bruidsparen kiezen expliciet het bruidsaccount en negeren een eerder leveranciersconcept. Git diff --check uitgevoerd. Volgende stap is foto's en de evenementenkalender aansluiten.

## 21. Profielfoto en evenementfoto aangesloten
Het evenementformulier gebruikt de gedeelde DreamDay-datumkiezer. De foto wordt samen met het evenement opgeslagen en getoond in de lijst, op de homepage en op de detailpagina. Een bruidspaar kan onder Instellingen een profielfoto uploaden. Google kan een foto meegeven bij registratie of een volgende login. Prisma Client is gegenereerd. Volgende stap is de productiebuild testen met twee rollen, een voorbeeldupload en verschillende schermbreedtes.

## 22. Praktijkcontrole op de lokale productiebuild
De productiebuild, TypeScript en git diff --check slaagden. Chromium heeft een evenementfoto en profielfoto opgeslagen en opnieuw geladen. De evenementfoto werd verkleind tot 1440 px, een andere leverancier kon die niet vervangen en een anonieme bezoeker kon de persoonlijke foto niet ophalen. De evenementkalender opende via de DreamDay-kalenderknop. Verbergen en herstellen van een soort op de Dream Team-pagina werkte. De homepage opende het bruidsformulier ook met oude voortgang van een leverancier. Taken is gemeten bij viewportbreedtes van 390, 768, 1280 en 1600 px. Dashboard, Dream Team, catalogus en instellingen zijn aanvullend op overflow gecontroleerd. De desktopscreenshot toont de groepen en inhoud over de beschikbare breedte.

Eerstvolgende praktische actie is met een echt Google-testaccount verifiëren welke profielfoto de provider terugstuurt en op een fysieke telefoon een foto kiezen uit de fotobibliotheek.

## 23. Gedeelde fotoupload
Profiel en evenement gebruiken de bestaande DreamDay-sleepzone met een grens van 8 MB en gemeten uploadvoortgang. Een evenementfoto wordt samen met het formulier verzonden. Git diff --check slaagde. Volgende stap is catalogusnavigatie en merktypografie.

## 24. Catalogus, navigatie en merknaam
De soortkeuze gebruikt gegroepeerde tekstrijen. Een categoriekeuze verplaatst focus en scroll naar de resultaten, met respect voor verminderde beweging. De zijbalk heeft kleinere labels en een apart kleuraccent voor groepskoppen. Het woord Platform in het woordmerk gebruikt de centrale goudkleur. Git diff --check slaagde. Volgende stap is de productiebuild en browsercontrole.

## 25. Uploads, catalogus en merkweergave gecontroleerd
De lokale Chromium-test heeft een profielfoto en evenementfoto via slepen toegevoegd, de publicatie gecontroleerd en de voltooiingsstatus in beide uploadvelden teruggevonden. Op 390 en 1440 px kwam de resultaatkop na de categoriekeuze in beeld en kreeg deze toetsenbordfocus. De berekende goudkleur van Platform was gelijk op de homepage, login, registratie, instellingen en privacy. De gedeelde mailkop, mailvoet en draaiboek-pdf gebruiken dezelfde goudtint. TypeScript en git diff --check slaagden. Eerstvolgende praktijkcontrole is bestanden kiezen en slepen op een fysieke telefoon of tablet.

## 26. Homepage en tijdwinst
De agenda toont komende evenementen en een lege toestand. Beide doelgroepen zien drie recente blogs. De leverancierspagina heeft een interactief rekenvoorbeeld dat begint bij vijf bruiloften. Git diff --check geslaagd. Volgende stap is deelname aan evenementen en beheerbeoordeling.

## 27. Evenementdeelname
Leveranciers kunnen deelname aanvragen vanaf de evenementpagina. Beheer krijgt een melding en kan de aanvraag beoordelen. Goedkeuring koppelt het profiel aan de bestaande deelnemerslijst en catalogusfilter. Het programma en een optionele ticketlink staan onder een compacte foto. Prisma-generatie en diff gecontroleerd. Volgende stap is de Premium-pop-up.

## 28. Premium en meldingen
De upgradeknoppen openen op hun eigen pagina dezelfde plankeuze als in het leveranciersprofiel. De maandkeuze legt het jaarvoordeel uit. Prijzen en checkout gebruiken de bestaande tarieflogica. De eerste TypeScript-controle slaagde. De homepage levert agenda en blogkaarten nu direct in de HTML. Volgende stap is de productiebuild en een lokale praktijkcontrole.

## 29. Homepage, deelname en Premium getest
De productiebuild, TypeScript en git diff --check slaagden. Chromium controleerde de homepage op 390, 768 en 1440 px, drie bloglinks, een komend evenement en het verschuifbare rekenvoorbeeld. Met afzonderlijke lokale testaccounts zijn deelname aanvragen, de beheermelding, goedkeuren en publicatie van het leveranciersprofiel doorlopen. Bij Premium zijn de maand- en jaarstand, het sluiten van het venster en de aanvraag aan checkout met een gesimuleerde betaalrespons getest. Eerstvolgende acceptatiecontrole is een volledige betaling en terugkeer met Stripe in testmodus.
