# Leverancierscontrole DreamDay

## Wat is beproefd

Testomgeving met een lokale PostgreSQL-database en een productiebuild. Per categorie is de gekoppelde boeking als leverancier en als bruidspaar geopend. Intakegegevens zijn als leverancier opgeslagen en als bruidspaar opnieuw opgehaald. De gedeelde bestandenmodule is vanuit beide rollen gecontroleerd. De afzonderlijke opleverworkflow is getest op indienen, goedkeuren en het weigeren van zelfgoedkeuring door de leverancier.

Alle geconfigureerde intake- en logistiekvelden zijn gevuld met testwaarden en bij de andere rol teruggelezen. Dat gaf 199 veldcontroles over 26 configuraties en de bestaande categorie ceremoniemeester. Bij specialistische panelen zoals het menu, de gastenberekening en het moodboard is de zichtbaarheid voor beide rollen gecontroleerd. De zichtbaarheidstest bewijst op zichzelf geen correcte berekening, upload of verwijdering.

Via de schermbediening zijn de openingsdans, galerijtoelichting, filmtoelichting, een locatieruimte, het noodcontact en de chauffeur opgeslagen en bij het bruidspaar teruggelezen. Op het openbare profiel is de bestemming van de afspraakknop met zowel een Google-agendalink als een Calendly-link gecontroleerd.

## Waar het abonnement tijd kan besparen

De tabel beschrijft concrete gebruikssituaties. De genoemde voordelen zijn hypotheses voor gebruikersonderzoek. Een bruikbare proef is om per vak één bestaande bruiloft te laten voorbereiden en te meten hoeveel losse mails, dubbele invoer en navragen daadwerkelijk vervallen.

| Leverancier | Specialistische modules in deze configuratie | Werk voor de leverancier | Verwachting van het bruidspaar |
|---|---|---|---|
| Weddingplanner | Checklist & deadlines, Tijdlijnplanner | Leg vast wie op de dag zelf beslist. | Het paar weet wie een wijziging mag goedkeuren. |
| Ceremoniespreker | Opleverpunten, Tijdlijnplanner | Verzamel het verhaal en leg de ceremonietekst ter beoordeling voor. | Het paar kan gevoelige passages vooraf bespreken. |
| Fotograaf | Opleverpunten, Tijdlijnplanner, Shotlist, Galerij-oplevering | Combineer familiefotolijst, opleverdatum en galerij. | Het paar ziet welke combinaties op de lijst staan en waar de foto’s komen. |
| Videograaf | Opleverpunten, Tijdlijnplanner, Video-oplevering | Houd montagefase en filmlink bij. | Het paar weet wanneer het een versie kan bekijken. |
| Fotocabine | Tijdlijnplanner | Leg opstelling, stroom en afbouwtijd vast. | Het paar weet wat de locatie moet voorbereiden. |
| DJ / Muziek | Setlist, Tijdlijnplanner, Opleverpunten, Logistiek | Gebruik dezelfde lijst voor openingsdans, verzoeken en verboden nummers. | Het paar kan de muziekwensen op één plek terugvinden. |
| Liveband & Entertainment | Setlist, Tijdlijnplanner, Opleverpunten, Logistiek, Documentupload | Stem setlijsten, pauzes en technische afspraken af. | Het paar ziet welke muziek op welke momenten is afgesproken. |
| Vuurwerk & Effecten | Tijdlijnplanner, Logistiek | Leg vergunning, tijdslot en slechtweerafspraak vast. | Het paar kan vooraf een alternatief bespreken. |
| Bloemist | Foto-upload, Tijdlijnplanner, Documentupload | Verzamel referentiefoto’s per bloemonderdeel en levermoment. | Het paar kan aangeven welke kleuren en arrangementen het bedoelt. |
| Decoratie & Styling | Moodboard, Tijdlijnplanner, Opleverpunten, Goedkeuringsknop | Koppel de stijlkeuze aan een concreet inrichtingsvoorstel. | Het paar kan het voorstel beoordelen voor de opbouw. |
| Catering | Menusamenstelling, Couvert-calculator, Gastgegevens, Opleverpunten, Tijdlijnplanner | Werk menu, aantallen en prijs per persoon gezamenlijk bij. | Het paar ziet de gevolgen van een menukeuze voor de kosten. |
| Bruidstaart & Bakker | Portie-calculator, Moodboard, Tijdlijnplanner, Gastgegevens | Bereken porties en bewaar het gekozen ontwerp. | Het paar kan smaak, formaat en uiterlijk bij elkaar terugvinden. |
| Trouwlocatie | Tijdlijnplanner, Locatieruimtes, Toegangstijden leveranciers, Contactpersoon op de dag zelf, Documentenkluis | Leg per ruimte capaciteit, toegang en noodcontact vast. | Het paar weet wie op de dag zelf een wijziging kan regelen. |
| Vervoer | Tijdlijnplanner, Rittenplanner, Chauffeursinformatie, Logistiek, Gastgegevens | Plan ritten, passagiers en chauffeur. | Het paar ziet ophaalmomenten en heeft een aanspreekpunt. |
| Haar & Make-up | Moodboard, Tijdlijnplanner, Bruidsteam, Materiaalchecklist | Plan looks per persoon en bereid het materiaal voor. | Het paar kan de voorbereiding van het bruidsteam volgen. |
| Bruidsmode | Checklist & deadlines | Plan pasbeurten en leg accessoires vast. | De bruid ziet wat bij de volgende pasafspraak nodig is. |
| Herenmode | Checklist & deadlines | Leg pasdata, huur of koop en aantallen vast. | Het paar kan controleren voor wie kleding geregeld is. |
| Juwelier | Checklist & deadlines | Bewaar ringmaten, gravering en leverdatum. | Het paar kan de exacte tekst vooraf controleren. |
| Overnachting | Gastgegevens | Leg kamerblok, reserveringscode en incheckafspraken vast. | Het paar heeft één bron voor de informatie aan gasten. |
| Kinderoppas | Gastgegevens, Tijdlijnplanner | Stem leeftijdsgroepen, aantallen en programma af. | Ouders kunnen via het paar vooraf praktische afspraken maken. |
| Bedankjes & Favors | Opleverpunten | Stem personalisatie, aantallen en proefversie af. | Het paar kan het ontwerp voor productie goedkeuren. |
| Huwelijksreis | Checklist & deadlines | Houd reserveringen en documentdeadlines bij. | Het paar ziet welke actie voor vertrek openstaat. |
| Beveiliging | Tijdlijnplanner | Leg posities en inzetmomenten vast. | Het paar kan de dekking met de locatie afstemmen. |
| Schoonmaak | Checklist & deadlines, Tijdlijnplanner | Plan schoonmaak en afspraken over oplevering. | Het paar weet wat nodig is voor overdracht aan de locatie. |
| Trouwverzekering | Intake en gedeelde basisfuncties | Bewaar dekking, polisnummer en documenten bij de bruiloft. | Het paar vindt de juiste polis bij een wijziging. |
| Overig | Tijdlijnplanner | Leg de dienst, documenten en uitvoeringsmomenten vast. | Het paar kan ook een afwijkende dienst in zijn planning opnemen. |

Bestaande accounts met de categorie ceremoniemeester gebruiken de planningsconfiguratie. Er zijn 26 dashboardconfiguraties en 18 keuzen bij zelfregistratie. Voor acht specialismen loopt de eerste aanmelding daardoor via een andere categorie. Controleer vóór het werven van die specialisten hoe zij hun eigen dashboard krijgen.

## Praktische verbeteringen om eerst te toetsen

1. **Openstaande beslissingen over alle bruiloften.** Laat een leverancier op maandagochtend zien welke bruidsparen nog moeten reageren, waarop en vóór wanneer. Meet of dit herinneringsmails vervangt.
2. **Definitief aantal met wijzigingshistorie.** Laat het paar het aantal couverts of porties op een afgesproken datum bevestigen. Maak een latere wijziging zichtbaar met datum en verschil, zodat keuken en budget van dezelfde afspraak uitgaan.
3. **Versie bij akkoord.** Koppel een goedkeuring aan de specifieke versie van bijvoorbeeld een bloemvoorstel, gravering of ceremonietekst. Beide partijen moeten achteraf dezelfde versie kunnen aanwijzen.

Een afspraaklink opent de agenda van de leverancier bij de externe aanbieder. Of een afspraak tot stand komt, afzeggingen worden verwerkt en de leverancier hiermee tijd bespaart, vraagt een proef met diens echte agenda. Ook betaalbereidheid, volledige ketens met e-mail en bestandopslag en bediening op fysieke apparaten vragen praktijktests.
