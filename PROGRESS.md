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
