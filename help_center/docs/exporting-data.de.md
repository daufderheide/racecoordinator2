# Daten Exportieren & Importieren

Race Coordinator 2 bietet mehrere **Export-** und **Import-Funktionen** für Datensicherungen, den Umzug auf einen neuen PC, den Austausch von Konfigurationen und das Speichern von Rennergebnissen.

!!! important "Jeder Export und Import gehört fest zu seiner Seite"
    Export- und Import-Schaltflächen in Race Coordinator 2 sind **seitenspezifisch und gepaart**. Eine Datei kann nur dort wieder importiert werden, wo sie exportiert wurde – ein Datenbank-`.zip` aus **Einstellungen → Datenbanken** muss z. B. wieder unter **Einstellungen → Datenbanken** importiert werden und nicht über **Datei → Browsereinstellungen importieren**.

---

## Kurzübersicht: Wo befindet sich welcher Export / Import? {: #quick-reference }

| Was soll exportiert / importiert werden? | Wo finden Sie die Funktion? | Dateiformat | Inhalt |
| :--- | :--- | :--- | :--- |
| **Komplette Datenbank** | **Einstellungen → Datenbanken** (Symbolleiste des Datenbank-Managers) | `.zip` | SQLite-Datenbank mit allen Daten und Assets: Fahrer, Teams, Slotcars, Strecken (Interfaces, Pins, Spuren), Rennformate, Events, Saisons, Layouts, Bilder/Audio/Rotationen, gespeicherte Rennen und Rennhistorie. |
| **Browser-Einstellungen** | **Datei → Browsereinstellungen exportieren** / **Datei → Browsereinstellungen importieren** | `racecoordinator_settings.json` | **Nur lokale Browser-Einstellungen**: Sprache, Server-IP/Port, Seitenübergänge, Protokollebenen, Master-Audio & TTS, benutzerdefinierte Excel-Vorlage, Demo-Konfiguration, Fensterpositionen, Tutorial-Status und zuletzt gewählte IDs. **Enthält keine Datenbankdaten.** |
| **Einzelne Rennkonfiguration** | **Rennvorbereitung → Rennen** (Symbolleiste des Renn-Editors) | `.rccfg.zip` (Import auch `.rccfg.json`) | Regeln, Wertung, Treibstoff, Crash & Learn, Tech-Flaggen, Bilder und Audio für ein Rennformat (ohne Fahrer oder Ergebnisse). |
| **Abgeschlossenes Rennpaket** | **Ansicht → Rennhistorie** (**Paket exportieren** / **Rennen importieren**) oder **Rennvorbereitung → Saisons** (**Abgeschlossenes Rennen hinzufügen → Rennpaket importieren...**) | `.rcpack` | Ein abgeschlossener Rennlauf mit Rennkonfiguration, Runden-/Heat-Daten, Saisonpunkten und Fahrern. |
| **Fahrer** | **Fahrer & Autos → Fahrer** (Symbolleiste des Fahrer-Editors) | `.zip`, `.csv`, `.xlsx`, `.json` | Fahrernamen, Spitznamen, Labels, Avatare und persönliche Audioansagen. |
| **Slotcars** | **Fahrer & Autos → Slotcars** (Symbolleiste des Slotcar-Editors) | `.zip`, `.csv`, `.xlsx`, `.json` | Slotcar-Profile, Setup-Daten, eigene Felder und Bilder. |
| **Bildschirm-Layouts** | **Bearbeiten → Layout-Editor** Symbolleiste *(Import nur im Bearbeitungsmodus)* | `.json` | Ein einzelnes Bildschirm-Layout (Widgets, Positionen, Design, Hintergrund und Layout-Audio-Überschreibungen). |
| **Benutzerdefinierte Rotationssets** | **Renn-Setup → Benutzerdefinierte Rotationen** (Symbolleiste) | `.json` (Import auch `.txt`) | Benutzerdefinierte Heat-Rotationssets oder einzelne Rotationen. |
| **Rennergebnisse & Berichte** | **Renntag → Datei → Exportieren**, Rennhistorie, Rennergebnisse oder **Ansicht → Ranglisten-Explorer** | `.csv`, `.xlsx`, `.pdf` | Rennergebnisse, Rundentabellen und ELO-Ranglisten. |
| **Club-ELO-USB-Sync** | **Ansicht → Ranglisten-Explorer** → Club-ELO-Sync | `.rcelo.json` | Ausstehende Club-Rennergebnisse für den Offline-ELO-Abgleich per USB. |

---

## Datenbank-Backup vs. Datei → Browsereinstellungen exportieren {: #database-vs-settings }

Ein häufiges Missverständnis betrifft den Unterschied zwischen **Datenbank exportieren/importieren** und **Datei → Browsereinstellungen exportieren / importieren**:

### Was machen `Datei → Browsereinstellungen exportieren` und `Datei → Browsereinstellungen importieren`?

**Datei → Browsereinstellungen exportieren** speichert Ihre **lokalen Browser-Einstellungen** (aus dem `localStorage` des Browsers) in der Datei `racecoordinator_settings.json`. **Datei → Browsereinstellungen importieren** liest diese `.json`-Datei wieder in den `localStorage` des Browsers ein und lädt die Seite neu.

Enthalten sind:

- **Oberfläche & Verbindung**: Sprache, Server-IP/Port, Seitenübergänge, Protokollebenen und Statistik-Option.
- **Audio & TTS**: Gesamtlautstärke, Dringend-Warteschlangen-Timeout, Ansage-Abstand, TTS-Stimme, Sprechgeschwindigkeit, Tonhöhe und Sprachlautstärke.
- **Excel-Exportvorlage**: Ihre hochgeladene `.xlsx`-Vorlage (falls unter **Bearbeiten → UI anpassen** festgelegt).
- **Lokale UI- & Sitzungseinstellungen**: Demo-Konfiguration, gespeicherte Fensterpositionen pro Rennen, Tutorial-Hinweise sowie die IDs der zuletzt gewählten Rennen, Saisons, Fahrer, Autos und Ergebnis-Layouts.

**Nicht** enthalten sind:

- Strecken, Hardware-Interfaces, Pins oder Spureinstellungen
- Fahrer, Teams oder Slotcars
- Rennformate, Events oder Saisons
- Bildschirm-Layouts, benutzerdefinierte Rotationssets sowie Bilder und Audiodateien aus dem Asset-Manager
- Gespeicherte Rennen oder die Rennhistorie

> [!WARNING]
> Das Importieren von `racecoordinator_settings.json` auf einem neuen PC stellt **keine** Strecken, Fahrer, Autos, Rennen, Layouts oder Ergebnisse wieder her. Exportieren und importieren Sie dafür immer Ihre **Datenbank** unter **Einstellungen → Datenbanken**.

### Was macht **Einstellungen → Datenbanken** (Datenbank exportieren / importieren)?

**Datenbank exportieren** erstellt ein portables `.zip`-Archiv der ausgewählten SQLite-Datenbank inklusive aller gespeicherten Mediendateien. Beim Import dieser `.zip`-Datei auf einem neuen PC werden alle Strecken, Fahrer, Teams, Slotcars, Rennen, Events, Saisons, Layouts, Assets, gespeicherten Rennen und die komplette Rennhistorie wiederhergestellt. Siehe [Datenbank-Manager](database-manager.de.md#import-and-export).

---

## Race Coordinator 2 auf einen neuen PC umziehen {: #moving-to-new-pc }

1. **Auf dem alten PC – Datenbank exportieren**: Öffnen Sie **Einstellungen → Datenbanken**, wählen Sie Ihre Datenbank, klicken Sie auf **Datenbank exportieren** (<span class="material-icons" style="vertical-align: middle;">file_download</span>) und speichern Sie die `.zip`-Datei.
2. **Optional – Browsereinstellungen exportieren**: Wenn Sie auch Browser-Einstellungen (TTS-Stimme/Lautstärke, Sprache oder benutzerdefinierte Excel-Vorlage) übernehmen möchten, wählen Sie **Datei → Browsereinstellungen exportieren** (`racecoordinator_settings.json`).
3. **Dateien auf den neuen PC kopieren**.
4. **Auf dem neuen PC – Datenbank importieren**: Installieren und öffnen Sie Race Coordinator 2, gehen Sie zu **Einstellungen → Datenbanken**, klicken Sie auf **Datenbank importieren** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), wählen Sie das `.zip`-Archiv, vergeben Sie einen Namen und klicken Sie auf **OK**. Prüfen Sie, ob die Datenbank als **Aktiv** markiert ist (oder klicken Sie auf **Datenbank verwenden**).
5. **Optional – Browsereinstellungen importieren**: Wählen Sie **Datei → Browsereinstellungen importieren** und laden Sie `racecoordinator_settings.json`.
6. **Hardware prüfen**: Öffnen Sie **Rennvorbereitung → Strecken** und prüfen Sie den **COM-Port** Ihres Interfaces (Arduino, Trackmate, DS), da sich Portnummern auf einem neuen PC oft ändern.

---

## Rennergebnisse exportieren (CSV, Excel, PDF) {: #exporting-results }

Während oder nach einem Rennen öffnen Sie auf dem Renntag-Bildschirm **Datei → Exportieren**:

- **Als CSV exportieren**, **Als Excel exportieren** (anpassbar unter **Bearbeiten → UI anpassen → Excel-Vorlage**, siehe [XLS-Export anpassen](custom-xls-export.de.md)) oder **Als PDF exportieren**.
- Für frühere Rennen öffnen Sie **Ansicht → Rennhistorie**, wählen den Lauf aus und exportieren dort CSV, ein `.rcpack`-Paket oder öffnen das Rennen für Excel/PDF.
