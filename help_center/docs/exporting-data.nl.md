# Gegevens Exporteren & Importeren

Race Coordinator 2 biedt verschillende **Export-** en **Importfuncties** voor back-ups, verhuizen naar een nieuwe pc, het delen van configuraties en het opslaan van race-uitslagen.

!!! important "Elke export en import hoort bij zijn eigen pagina"
    Export- en importknoppen in Race Coordinator 2 zijn **paginagebonden en gekoppeld**. Een bestand dat op één scherm is geëxporteerd, kan alleen op datzelfde scherm of menu worden geïmporteerd: een database-`.zip` uit **Instellingen → Databases** moet bijvoorbeeld in **Instellingen → Databases** worden geïmporteerd, niet via **Bestand → Browserinstellingen importeren**.

---

## Sneloverzicht: waar vindt u elke export / import? {: #quick-reference }

| Wat wilt u exporteren / importeren? | Waar te vinden | Bestandsformaat | Wat zit erin? |
| :--- | :--- | :--- | :--- |
| **Volledige database** | **Instellingen → Databases** (werkbalk Databasebeheerder) | `.zip` | SQLite-database en alle assets: coureurs, teams, slotcars, banen (interfaces, pinnen, sporen), races, evenementen, seizoenen, lay-outs, afbeeldingen/audio/rotaties, opgeslagen races en racehistorie. |
| **Browserinstellingen** | **Bestand → Browserinstellingen exporteren** / **Bestand → Browserinstellingen importeren** | `racecoordinator_settings.json` | **Alleen lokale browservoorkeuren**: taal, server-IP/poort, paginaovergangen, logniveaus, hoofdvolume & TTS-instellingen, aangepaste Excel-sjabloon, demo-instellingen, vensterposities en laatst gekozen ID's. **Bevat geen databasegegevens.** |
| **Enkele raceconfiguratie** | **Race voorbereiden → Race** (werkbalk Race Editor) | `.rccfg.zip` (import ook `.rccfg.json`) | Regels, puntentelling, brandstof, Crash & Learn, tech-vlaggen, afbeeldingen en audio voor één race (zonder coureurs of historie). |
| **Voltooid racepakket** | **Weergave → Racehistorie** (**Pakket exporteren** / **Race importeren**) of **Race voorbereiden → Seizoenen** | `.rcpack` | Eén verreden race met configuratie, ronden/heats, seizoenspunten en coureurs. |
| **Coureurs** | **Coureurs & auto's → Coureurs** (werkbalk Coureur Editor) | `.zip`, `.csv`, `.xlsx`, `.json` | Namen, bijnamen, labels, avatars en persoonlijke audio-oproepen. |
| **Slotcars** | **Coureurs & auto's → Slotcars** (werkbalk Slotcar Editor) | `.zip`, `.csv`, `.xlsx`, `.json` | Slotcarprofielen, afstelling, eigen velden en foto's. |
| **Scherm-lay-outs** | **Bewerken → Lay-outeditor** *(Bewerkingsmodus vereist voor import)* | `.json` | Eén scherm-lay-out (widgets, posities, stijl, achtergrond en audio-overschrijvingen). |
| **Aangepaste rotatiesets** | **Race-instellingen → Aangepaste rotaties** (werkbalk) | `.json` (import ook `.txt`) | Aangepaste heatrotatiesets of losse rotaties. |
| **Race-uitslagen & rapporten** | **Racedag → Bestand → Exporteren**, Racehistorie of **Weergave → Ranglijstverkenner** | `.csv`, `.xlsx`, `.pdf` | Race-uitslagen, rondelijsten en ELO-standen. |
| **Club ELO USB-sync** | **Weergave → Ranglijstverkenner** → Club-sync | `.rcelo.json` | Openstaande clubraces voor offline ELO-synchronisatie via USB. |

---

## Databaseback-up vs. Bestand → Browserinstellingen exporteren {: #database-vs-settings }

Een veelvoorkomend misverstand is het verschil tussen **Database Exporteren/Importeren** en **Bestand → Browserinstellingen exporteren / importeren**:

### Wat doen `Bestand → Browserinstellingen exporteren` en `Bestand → Browserinstellingen importeren`?

**Bestand → Browserinstellingen exporteren** slaat uw **lokale browservoorkeuren** (`localStorage`) op in `racecoordinator_settings.json`. **Bestand → Browserinstellingen importeren** leest dat `.json`-bestand terug in de browser en herlaadt de pagina.

Inbegrepen zijn: taal, server-IP/poort, paginaovergangen, logniveaus, hoofdvolume en TTS-stem/snelheid/toonhoogte, eigen Excel-sjabloon, demo-configuratie, opgeslagen vensterposities en ID's van laatst geselecteerde races/coureurs/lay-outs.

**Niet** inbegrepen zijn: banen, interfaces of sporen, coureurs, teams of slotcars, races, evenementen of seizoenen, scherm-lay-outs, afbeeldingen/audio/rotaties in Assets, opgeslagen races of racehistorie.

> [!WARNING]
> Het importeren van `racecoordinator_settings.json` op een nieuwe pc herstelt **geen** banen, coureurs, auto's, races, lay-outs of resultaten. Gebruik hiervoor **Instellingen → Databases**.

### Wat doet **Instellingen → Databases** (Database Exporteren / Importeren)?

**Database Exporteren** maakt een draagbaar `.zip`-archief met de SQLite-database en alle opgeslagen mediabestanden. Door dat `.zip`-bestand op een nieuwe pc te importeren, herstelt u al uw gegevens. Zie [Databasebeheerder](database-manager.nl.md#import-and-export).

---

## Race Coordinator 2 verhuizen naar een nieuwe pc {: #moving-to-new-pc }

1. **Op de oude pc — Exporteer uw database**: Open **Instellingen → Databases**, selecteer uw database, klik op **Database Exporteren** (<span class="material-icons" style="vertical-align: middle;">file_download</span>) en sla het `.zip`-bestand op.
2. **Optioneel — Exporteer browserinstellingen**: Klik op **Bestand → Browserinstellingen exporteren** voor `racecoordinator_settings.json`.
3. **Kopieer de bestanden** naar de nieuwe computer.
4. **Op de nieuwe pc — Importeer uw database**: Open Race Coordinator 2, ga naar **Instellingen → Databases**, klik op **Database Importeren** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), kies het `.zip`-bestand, geef een naam op en klik op **OK**. Controleer of de database **Actief** is (of klik op **Database Gebruiken**).
5. **Optioneel — Importeer browserinstellingen**: Klik op **Bestand → Browserinstellingen importeren** en kies `racecoordinator_settings.json`.
6. **Controleer baanhardware**: Open **Race voorbereiden → Banen** en controleer de **COM-poort** van uw interface (op een nieuwe pc verandert dit vaak).

---

## Race-uitslagen exporteren (CSV, Excel, PDF) {: #exporting-results }

Open tijdens of na een race op het Racedag-scherm **Bestand → Exporteren** en kies **Exporteren naar CSV**, **Exporteren naar Excel** (aan te passen via **Bewerken → UI Aanpassen**, zie [XLS-Export Aanpassen](custom-xls-export.nl.md)) of **Exporteren naar PDF**. Voor eerdere races opent u **Weergave → Racehistorie**.
