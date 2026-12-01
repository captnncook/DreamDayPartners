# DreamDay Platform – UI/UX Design Guidelines

DreamDay gebruikt een lichte, ruimtelijke interface met warmwitte vlakken, subtiele transparantie en veel witruimte. VisionOS en hedendaagse automotive interfaces inspireren de gelaagdheid en beweging. Outfit, bosgroen en champagnegoud geven DreamDay zijn eigen identiteit als softwareplatform voor de trouwbranche.

## Kleuren en tokens

| Toepassing | Kleur | Token |
| --- | --- | --- |
| Primaire achtergrond | Warm white `#FAF9F6` | `--background` |
| Secundaire achtergrond | Soft ivory `#F3F1ED` | `--surface-2` |
| Kaarten en panelen | Pure white `#FFFFFF` | `--surface` |
| Primaire merkkleur | Deep forest green `#1C352B` | `--primary` |
| Secundaire merkkleur | Muted forest green `#405C4D` | `--primary-light` |
| Accent en voortgang | Champagne gold `#C8A45D` | `--gold` |
| Indicator en detail | Antique gold `#A9863E` | `--gold-antique` |
| Primaire tekst | Dark forest `#142B23` | `--foreground` |
| Secundaire tekst | Warm grey `#747C78` als paletreferentie. Donkerder `#5C665F` voor lopende tekst. | `--warm-grey`, `--muted` |
| Kaders en scheidingen | Soft stone `#E7E3DC` | `--border` |

Streef naar circa 80% neutrale oppervlakken, 15% groen en 5% goud. Reserveer champagnegoud voor voortgang, selectie en bijzondere acties. Gebruik `--gold-deep` voor kleine gouden tekst op lichte vlakken. Functionele veldranden gebruiken `--control-border`. Geef meldingen en statussen een tekstlabel of ander herkenbaar signaal naast kleur.

## Typografie

Gebruik Outfit voor de interface. Het bestaande logo behoudt zijn eigen vorm. Hiërarchie komt uit grootte, plaatsing en ruimte. Gebruik een gewicht van 300 voor grote koppen en cijfers, 400 voor leestekst en 500 voor interactieve elementen en kleine labels.

| Element | Richtmaat | Gewicht | Token of component |
| --- | --- | --- | --- |
| Paginatitel | 32–40 px | 300 | `--type-page` |
| Sectietitel | 22–26 px | 400 | `--type-section` |
| Cardtitel | 18–22 px | 400 | `--type-card` |
| Grote cijfers | 40–56 px | 300 | `ddp-number` |
| Leestekst | 15–16 px | 400 | `--text-lg`, `--text-xl` |
| Secundaire tekst | 13–14 px | 400 | `--text-base`, `--text-md` |
| Knoppen | 14–16 px | 500 | `ddp-btn-*` |
| Kleine labels | 11–12 px | 500 | `ddp-section-label` |

## Oppervlakken en componenten

- Gebruik `ddp-card` voor een afgebakend onderwerp. Gebruik waar nodig `ddp-card-glass` voor extra diepte. Een kaart krijgt een rand van 1 px, een radius van 24 px, normaal 24–32 px binnenruimte en 20–24 px tussenruimte. Op smalle schermen kan de binnenruimte afnemen.
- Gebruik wit met lichte transparantie, beperkte blur en een diffuse groengrijze schaduw. Dit geldt ook voor zwevende navigatie, suggesties en dialoogvensters. Gebruik secties, lijstrijen en witruimte voor onderdelen zonder eigen kaart.
- Gebruik `ddp-btn-primary` voor de belangrijkste actie, `ddp-btn-secondary` voor een alternatief, `ddp-btn-gold` voor een bijzondere actie en `ddp-btn-ghost` voor een tekstactie. Houd hover en active rustig.
- Gebruik alleen functionele lijniconen, bij voorkeur Lucide rond 1,5 px. Geef knoppen die alleen een icoon tonen een toegankelijke naam en een ruime aanraakzone. Gebruik tekst voor de navigatie op desktop. Gebruik op mobiel een compacte navigatie met actieve indicatie en ruimte voor het veilige schermgebied.
- Gebruik `ddp-input`, `ddp-select` en de gedeelde `ddp-search`-wrapper. Zet labels boven invoervelden. Gebruik voor brede tabellen een eigen horizontaal scrollbare container. Gebruik dunne horizontale regels tussen rijen.
- Geef grafieken dunne lijnen en minimale rasterlijnen. Gebruik gedempt groen voor gegevens en goud voor voortgang. Geef eenheden en statussen in tekst weer.
- Gebruik fotografie bij portfolio’s, leveranciers en inhoudelijke inspiratie. Op functionele schermen dragen typografie, ruimte en oppervlakken de uitstraling.

## Beweging

Gebruik 150–250 ms voor kleur, schaduw en korte fades. Gebruik voor uitvouwende menu’s, modals en detailweergaven de ruimtelijke overgang van circa 320 ms. Laat het oppervlak vertrekken vanaf de knop, link of rij die de gebruiker koos. Interpoleer positie, grootte, opacity en radius. Verduister en vervaag de achtergrond licht bij modals. Laat het oppervlak bij sluiten terugkeren naar zijn oorsprong wanneer die beschikbaar is.

Gebruik `SpatialOverlay` voor modals en invoervensters die de rest van het scherm blokkeren. Geef een dialoog een zichtbare kop of een `aria-label`, geef de bestaande sluitactie mee als `onDismiss` en laat de focus naar de trigger terugkeren. Markeer op geschikte detailpagina’s het onderdeel dat voortkomt uit de gekozen link met `data-spatial-detail`. Gebruik voor lokale keuzestappen `spatialOrigin` en `animateSpatial`. Verankerde velden en suggesties openen bij hun trigger. Bij `prefers-reduced-motion` verschijnen schermen en dialogen zonder ruimtelijke beweging.

## Toegankelijkheid en toepassing

WCAG 2.2 AA is het minimum. Toets contrast in de uiteindelijke combinatie van tekst en oppervlak, inclusief transparante panelen. Controleer toetsenbordfocus, labels, bediening van dialogen, mobiel lezen en horizontale overflow. Streef naar een aanraakzone van 44 px voor belangrijke icoonknoppen en navigatie.

Gebruik dezelfde tokens en componenten voor de homepage, login, registratie, onboarding, alle roldashboards, bruiloften, leveranciers, planning, draaiboeken, financiën, berichten, instellingen en publieke formulieren. Controleer wijzigingen op desktop en mobiel met representatieve gegevens en met lege, fout- en laadstatussen.
