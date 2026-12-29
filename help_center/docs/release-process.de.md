# Releases, Kanäle & Upgrades

Race Coordinator 2 (RC2) verwendet bewusst klar definierte Release-Stufen, damit Sie jederzeit wissen, wie aktuell ein Build ist und wie gründlich er getestet wurde. Dieser Leitfaden erklärt, was **Alpha-**, **Beta-** und **Offizielle Releases** bedeuten, wie Up- und Downgrades funktionieren und welche Empfehlungen für den Rennbetrieb gelten.

---

## Release-Lebenszyklus & Stabilitätsstufen {: #release-lifecycle }

Jede Änderung in Race Coordinator 2 durchläuft drei Stufen von der aktiven Entwicklung bis zur Produktionsreife:

```text
Alpha-Builds (tägliche / aktive Entwicklung)
   └─► Beta-Releases (funktionsvollständig, nur Fehlerbehebungen)
          └─► Offizielle Releases (produktionsreif, nur sichere Patch-Fixes)
```

### 🔵 Alpha-Builds (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
Alle neuen Codeänderungen beginnen in einem **Alpha**-Build.
- **Inhalt**: Neueste Funktionen, frühe Vorschauen auf kommende Features und aktive Umbauten.
- **Stabilität**: Alpha-Builds können sich von Tag zu Tag stark ändern. Obwohl wir stets bemüht sind, Alpha nutzbar zu halten, können Regressionen oder nur teilweise funktionierende Funktionen auftreten.
- **Geeignet für**: Enthusiasten, Mitwirkende oder Tester auf nicht-kritischen Testaufbauten.

### 🟡 Beta-Releases (`vX.Y.Z-beta.N`)
Sobald ein Alpha-Zyklus alle geplanten Funktionen enthält und stabil erscheint, wird er zu einem **Beta**-Release befördert (z. B. `v1.2.0-beta.1`).
- **Inhalt**: Funktionsvollständige Kandidaten für das nächste offizielle Release. Neue Features werden bewusst nicht mehr hinzugefügt – nur noch Fehlerbehebungen, damit jede Beta immer stabiler wird.
- **Dauer der Beta-Phase**: Es gibt keinen starren Zeitplan. Die Beförderung zum offiziellen Release hängt davon ab, wie lange die Beta verfügbar ist und wie intensiv die Community sie im echten Rennbetrieb testet und Rückmeldung gibt.

### 🟢 Offizielle / Produktions-Releases (`vX.Y.Z` und Patches `vX.Y.Z+1`)
Wenn ein Beta-Release ausreichend getestet wurde und keine Probleme mehr gemeldet werden, wird es zum **Offiziellen** (Produktions-)Release befördert (z. B. `v1.1.0`).
- **Inhalt**: Produktionsreife Version, empfohlen für alle Clubs, Rennabende und den Regelbetrieb.
- **Patch-Releases (`v1.1.0` → `v1.1.1` → `v1.1.2`)**: Offizielle Releases erhalten ausschließlich sichere Fehlerbehebungen mit geringem Risiko, die das Release nicht destabilisieren.
- **Riskantere Fixes**: Komplexe oder potenziell riskante Korrekturen fließen – besonders wenn bereits eine Beta existiert – in das **Beta**-Release (oder **Alpha**), statt die Stabilität des offiziellen Releases zu gefährden.

---

## Versionsnummern & eigene Version prüfen {: #version-numbers }

| Format | Bedeutung | Beispiel |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Offizielles Produktions-Release (`MAJOR.MINOR.PATCH`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Beta-Vorschau für `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Automatischer täglicher Alpha-Build | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Manueller Alpha-Build auf Basis eines Commits | `v1.2.0-alpha.a1b2c3d` |

### Installierte Version prüfen
- **Hilfe → Über** (**Help → About**): Zeigt sowohl **Client-Version** als auch **Server-Version** an.
- **Start- / Verbindungsbildschirm**: Zeigt beide Versionen während des Verbindungsaufbaus an.

> [!IMPORTANT]
> Geben Sie bei Fragen im Forum, im Hilfe-Assistenten oder bei Fehlermeldungen über **Hilfe → Fehler melden** immer Ihre genaue RC2-Version an (z. B. `v1.1.0` oder `v1.2.0-beta.1`).

---

## Update-Kanäle & automatische Updates {: #release-channels }

Öffnen Sie auf der Seite **Renntag-Setup** **Einstellungen → Automatische Updates** (Administratorrechte erforderlich), um Ihren Kanal zu wählen oder über **Nach Updates suchen** manuell zu prüfen:

- **Produktions-Releases**: Sucht nur nach **Offiziellen** stabilen Releases (`vX.Y.Z`).
- **Beta-Releases**: Sucht nach **Beta**-Vorschauen und **Offiziellen** Releases.
- **Tägliche Alpha-Builds**: Sucht nach automatischen täglichen und manuellen **Alpha**-Builds.
- **Deaktiviert**: Deaktiviert automatische Prüfungen im Hintergrund (manuelles **Nach Updates suchen** prüft weiterhin Produktions-Releases).

---

## Upgraden & Downgraden {: #upgrading-and-downgrading }

### Upgrade (auf eine neuere Version wechseln)
Ein Upgrade nach vorn (z. B. `v1.1.0` → `v1.2.0`) wird vollständig unterstützt und behält Ihre SQLite-Datenbank (`racecoordinator.db`), Strecken, Fahrer, Rennformate, Saisons, Layouts, Assets und Rennergebnisse bei.

### Downgrade (auf eine ältere Version zurückwechseln)
Anders als Race Coordinator 1 (RC1) unterstützt **RC2 das Downgraden** auf ältere Versionen (z. B. von `v1.2.0` Alpha/Beta zurück auf `v1.1.0` Offiziell). Konfigurationen aus neueren Versionen können jedoch Funktionen nutzen, die in der älteren Version nicht existieren:

1. **Downgrade-Bestätigung**: Der Updater warnt vor der Installation, dass neuere Funktionen möglicherweise nicht verfügbar sind.
2. **Schreibgeschützt (Downgrade-Version) (`lock`-Symbol)**: Nutzt ein Rennen zentrale Funktionen oder Wertungen aus einer neueren Version, sperrt RC2 das Rennen als **Schreibgeschützt** und deaktiviert Bearbeitung, **Rennen starten** und **Demo-Rennen**, damit Ihre neueren Einstellungen nicht verloren gehen.
   - Klicken Sie auf **Renntag-Setup** auf **Duplizieren zum Starten** (`content_copy`) (oder duplizieren Sie das Rennen im **Renneditor**), um eine bearbeitbare Kopie mit Ersatz-Einstellungen für die ältere Version zu erstellen. Das Original bleibt für ein späteres Upgrade erhalten.
3. **Einstellungen ignoriert (`warning_amber`-Symbol)**: Enthält ein Rennen nur optionale neuere Einstellungen, kann es weiterhin gestartet werden; unbekannte Felder bleiben beim Speichern anderer Änderungen erhalten.

> [!WARNING]
> Häufiges Hin- und Herwechseln zwischen Haupt-/Nebenversionen wird nicht empfohlen. Exportieren Sie vor größeren Upgrades oder jedem Downgrade immer ein vollständiges Datenbank-Backup (**Einstellungen → Datenbanken → Datenbank exportieren**, `.zip`).

---

## Empfehlungen & Community-Tests {: #recommendations }

- **Nie kurz vor dem Rennabend ohne Testzeit aktualisieren**: Aktualisieren Sie nur, wenn Sie Zeit zum Testen von Hardware, Sensoren, Relais und Rennformaten haben – oder gezielt einen Fix bzw. ein Feature benötigen. Testen Sie nach dem Update kurz mit einem **Demo-Rennen** oder Proberunden.
- **Warum Community-Tests wichtig sind**: RC2 braucht Fahrer, die Releases von **Alpha** über **Beta** bis **Offiziell** begleiten. Wenn alle auf offizielle Releases warten, bestimmt allein die Zeit das Release-Datum – und Fehler fallen erst nach dem offiziellen Release auf.
- **Fehler mit Versionsangabe melden**: Melden Sie Probleme über **Hilfe → Fehler melden** (mit anonymisierten Diagnose-Logs) oder auf [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues). Fehlerbehebungen haben in der Regel Vorrang vor neuen Features – unabhängig vom Release-Kanal.
