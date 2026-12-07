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
