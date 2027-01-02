# Renntag-Betrieb

## Starten und Pausieren

Am Renntag durchläuft das System automatisierte Zustände, die vom Rennleiter über Tastenkombinationen, Werkzeugleisten-Schaltflächen oder externe Chaos-Taster gesteuert werden:

### Läufe Starten
- **Aufstellung & Countdown**: Wird ein Lauf gestartet, leitet Race Coordinator 2 einen automatischen Countdown ein (konfigurierbar über Autostart oder Startverzögerung im Renneditor). Akustische Töne und visuelle Startampeln bereiten die Fahrer vor.
- **Grüne Flagge**: Erreicht der Countdown null, wird der Bahnstrom eingeschaltet und der Lauf wechselt in den Zustand `Racing`.
- **Reaktionszeit**: Wenn „Hinter dem Sensor starten“ aktiviert ist, erfasst der erste Sensorimpuls jedes Fahrzeugs dessen Reaktionszeit beim Start anstelle einer vollen Runde.

### Pausieren & Gelbe Flaggen
- **Auslösen einer Pause**: Durch Drücken der Leertaste, Klick auf das **Pause**-Symbol in der Werkzeugleiste oder Betätigung eines externen Streckentasters wird sofort die Gelbe Flagge geschaltet (`Paused`).
- **Sofortige Stromabschaltung**: Die Bahnstrom-Relais öffnen unverzüglich und stoppen die Stromzufuhr.
- **Erfassung von Teilzeiten**: In derselben Millisekunde erfasst die Zeitnahme-Schnittstelle die bisherige Teilrundenzeit aller aktiven Fahrzeuge und speichert sie als offene Zeit ab. Bei Rennen mit konfigurierten **automatischen Segmenten** berechnet und zeigt das System temporäre Pausensegmente an, sodass die Live-Rangliste die tatsächlichen Standpositionen der Fahrzeuge auf der Strecke während der Gelbphase widerspiegelt.
- **Ausrollen über die Ziellinie (Drift-Runden)**: Nähert sich ein Auto bei Stromabschaltung der Ziellinie, kann sein Schwung es noch über den Sensor tragen.
    - Erfolgt die Auslösung innerhalb des konfigurierten **Driftzeit**-Fensters, wird der Durchgang als **Drift-Runde** (`isDrift: true`) gewertet. In der Bahnspalte erscheint das **`DRIFT`**-Badge, eine dringende Sprachansage ertönt und die Runde wird dem Fahrer gutgeschrieben.
    - Erfolgt die Auslösung erst nach Ablauf der Driftzeit, wird der Impuls verworfen, um versehentliche Runden durch Streckenposten zu verhindern.
    - Ausführliche Details zur Driftmechanik finden Sie unter [Renneditor: Driften & Drift-Timing-Mechanik](race-editor.de.md#drifting-and-drift-timing).

### Rennen Wiederaufnehmen
- **Neustart unter Grün**: Nach Beendigung der Pause startet der Countdown erneut. Bei Freigabe wird der Bahnstrom zugeschaltet, temporäre Pausensegmente werden entfernt und die Hardware-Timer beginnen bei null.
- **Rundenabschluss (Runden mit Drift-Beteiligung)**: Fährt ein auf der Strecke gestopptes Auto nach der Freigabe weiter und überquert die Ziellinie, setzt sich seine Rundenzeit aus der Teilzeit vor der Pause und der Zeit nach der Freigabe zusammen. Dies ist eine **Runde mit Drift-Beteiligung**. Ist „Runden mit Drift von Rekorden ausschließen“ aktiv, zählt die Runde für den Lauf, wird jedoch nicht als Rekord gewertet.

## Laufsteuerung & Zieldurchfahrt-Mechanik {: #finishing-heats }

Erreicht ein Lauf sein geplantes Ende (Zeitablauf oder Zieldistanz des Führenden), reagieren Renntag-Anzeige und Streckenhardware gemäß dem konfigurierten Modus für die **Zielerlaubnis**:

- **Sofortige Stromabschaltung (`None` oder `NoneAutoSegments`)**: Der Bahnstrom schaltet sofort ab. Im Modus `NoneAutoSegments` berechnet der Server sofort anteilige Rundengutschriften ($\text{Teilzeit} / \text{Median-Rundenzeit}$, max. 0,99) für alle nachfolgenden Fahrzeuge und aktualisiert die Rangliste.
- **Zieldurchfahrt-Runden (`Allow` oder `SingleLap`)**: Der Strom bleibt für aktive Spuren eingeschaltet. Die Fahrer fahren ihre Zieldistanz oder ihre letzte Runde zu Ende. Überquert ein Fahrzeug die Linie, schaltet seine Spur ab und zeigt die Flagge **Fahrer im Ziel** (Rot).
- **Automatische Segmente mit Auslaufrunde (`SingleLapAutoSegments`)**: Der Strom bleibt aktiv, während der Server die Teilzeiten einfriert. Die Fahrer absolvieren eine Auslaufrunde. Bei Sensorüberquerung wird die Segmentgutschrift angerechnet, die jeweilige Spur abgeschaltet und das Fahrzeug rollt sicher aus. Haben alle Fahrer die Ziellinie überquert, schaltet der Hauptstrom ab.
- **Zielerlaubnis DNF-Countdown (`allow_finish_dnf_time`)**: Ist ein Wert über `0` konfiguriert, zeigt der Renn-Timer während der Zielerlaubnisphase den DNF-Countdown mit **Zielerlaubnis** unter dem Timer an. Läuft der DNF-Timer ab, bevor ein ausgefallenes Fahrzeug das Ziel erreicht, endet der Lauf dennoch, DNF-Fahrer erhalten keine automatischen Segmente und ihre Gesamtzeit erhöht sich um die Zeit seit ihrer letzten Runde.

Vollständige mathematische Formeln und Konfigurationsdetails finden Sie unter [Rennen-Editor: Zielerlaubnis-Modi & Automatische Segmentberechnungen](race-editor.de.md#allow-finish-options).

## Heats ändern & neu generieren {: #modifying-heats }

Öffnen Sie **Heats ändern** über das Menü **Rennsteuerung** (oder eine entsprechende Layout-Schaltfläche) am Renntag, um Heats und Spurzuteilungen zu prüfen, anzupassen, hinzuzufügen, zu entfernen oder neu zu generieren.

### Wann und warum gestartete Heats gesperrt sind
Heats, die **bereits gestartet wurden, gerade laufen oder bereits beendet sind**, können nicht mehr bearbeitet, verschoben oder gelöscht werden und sind mit einem Schloss-Symbol (`lock`) markiert:

- **Wann ein Heat gesperrt wird**: Ein Heat wird gesperrt, sobald sein Start-Countdown beginnt (`Starting`), während er aktiv läuft (`Racing`), während einer Pause (`Paused`), in der Zieldurchfahrt (`Heat Over`) oder sobald er abgeschlossen bzw. übersprungen wurde. Nach Rennende (`Race Over`) sind alle Heats gesperrt. Außerdem kann kein Fahrer oder Team, der/das bereits in einem gestarteten Heat gefahren ist, aus dem Rennen entfernt werden.
- **Welche Heats bearbeitbar bleiben**: Nur zukünftige, **noch nicht gestartete** Heats – sowie der aktuelle Heat, solange er noch nicht gestartet wurde (oder nachdem **Heat neustarten** die Daten dieses Heats zurückgesetzt und ihn wieder in den Zustand **Nicht gestartet** versetzt hat) – lassen sich per Fahrerwechsel, Drag-and-Drop, Hinzufügen, Umsortieren oder Löschen anpassen.
- **Warum Änderungen blockiert sind**: Das Sperren gestarteter und laufender Heats schützt die **Rennintegrität, erfasste Runden- und Sektorzeiten, Kraftstoffstände, Crash- und Zeitstrafen sowie die Gesamtwertung**. Das nachträgliche Ändern von Spurbelegungen oder Entfernen bereits gefahrener Heats oder Fahrer würde aufgezeichnete Ergebnisse ungültig machen und Ranglisten sowie Fahrerstatistiken verfälschen.

### So arbeitet „Läufe neu generieren“ mit gestarteten Heats
Ein Klick auf **Läufe neu generieren** (`sync`) in **Heats ändern** (`Komplettes Raster`) berechnet die Heat-Rotation aus der aktuellen Starterliste neu:

- **Erhalt gestarteter und laufender Heats**: Alle Heats bis einschließlich des **zuletzt gestarteten Heats** bleiben unverändert erhalten; neu generiert werden nur die darauf folgenden noch nicht gestarteten Heats.
- **Wann die Neugenerierung gelingt**: Die Neugenerierung ist erfolgreich, sofern der neu berechnete Zeitplan in jedem bereits gestarteten Heat **exakt dieselben Fahrer denselben Spuren** zuordnet und keinen gestarteten Heat aus dem Zeitplan entfernt (z. B. beim Hinzufügen eines Nachzüglers oder Entfernen eines Fahrers, der erst in zukünftigen Heats eingesetzt wird).
- **Wann die Neugenerierung blockiert wird**: Würde die neue Rotation in einem bereits gestarteten Heat eine Fahrer- oder Spurzuteilung verändern oder einen gestarteten Heat aus dem Zeitplan entfernen, lehnt der Server dies ab (`Regenerierung der Läufe fehlgeschlagen`), um diese Heats zu schützen. Der Dialog listet alle betroffenen gestarteten Heats auf (mit Anzahl der Spuränderungen oder Hinweis auf eine Entfernung) und bietet über **Mehr Infos** einen Spur-für-Spur-Vergleich zwischen der gesperrten Aufstellung und dem neu berechneten Vorschlag.
- **Zukünftige Heats bei Konflikten anpassen**: Lässt sich eine automatische Rotation nicht ohne Änderung früherer Heats neu berechnen, passen Sie die verbleibenden **noch nicht gestarteten** Heats manuell im **Kompletten Raster** an (Fahrer tauschen, in zukünftige Heats ziehen oder ungestartete Heats hinzufügen/löschen) oder starten Sie das Rennen neu, um ab Heat 1 komplett neu zu generieren.

## Runden- und Zeitanpassungen

Rennleiter können Rundenanzahlen und Laufzeiten von Fahrern direkt am Renntag-Bildschirm manuell anpassen, um Bahnprobleme, verpasste Sensorauslösungen oder Strafen zu korrigieren:

### Öffnen des Anpassungsdialogs
- **Zellenklick**: Klicken Sie mit der linken Maustaste auf eine Zelle für **Rundenzahl** (`lapCount`, `physicalLapCount`) oder **Gesamtzeit** (`totalTime`, `overallTotalTime`) in der Spur- oder Spaltenansicht.
- **Menü Rennsteuerung**: Öffnen Sie das Menü **Rennsteuerung** und wählen Sie **Rundenabschnitte/Zeit anpassen**, um Fahrer über aktuelle, vergangene oder noch nicht gestartete Läufe hinweg im Batch zu bearbeiten.
- **Ergebnis-Bildschirme**: Ebenfalls über die Bildschirme **Laufergebnisse** und **Rennergebnisse** zugänglich, um gewertete Läufe nach dem Rennen zu bearbeiten.

### Schnelltasten (Runden)
Beim Klick auf eine anklickbare Rundenzelle:
- **`Shift + Linksklick`**: Fügt sofort +0,25 Runden (+1/4 Runde) hinzu, ohne den Dialog zu öffnen.
- **`Alt + Linksklick`**: Zieht sofort -0,25 Runden (-1/4 Runde) ab, ohne den Dialog zu öffnen.

### Anpassungssteuerelemente im Dialog
1. **Streckenabschnitte**: Geben Sie Abschnitte ein (z. B. bei 100 Abschnitten pro Runde), um die Rundenanzahl anzupassen. Eine Live-Vorschau zeigt den entsprechenden Rundenwert (z. B. 25 Abschnitte = 0,25 Runden).
2. **Zeitanpassung**: Geben Sie positive Sekunden (Strafzeit, z. B. `+5.000`) oder negative Sekunden (Zeitgutschrift, z. B. `-2.500`) mit Millisekundengenauigkeit (`0.001s`) ein.
3. **Live-Gesamtzeit-Vorschau**: Der Dialog berechnet und zeigt die bereinigte Gesamtzeit des Fahrers in Echtzeit vor dem Übernehmen an.

### Auswirkungen auf Ranglisten und Rennmetriken
- **Angepasste Runden**: Verändert direkt die Position in **Meiste Runden**-Wertungen und aktualisiert Rundenabstände (`gapLeader`, `gapPosition`). Physische Runden, beste Rundenzeit, Median-Rundenzeit und durchschnittliche Pace bleiben unberührt.
- **Angepasste Gesamtzeit**: Verändert die Position in **Schnellste Gesamtzeit**-Wertungen, dient als primärer Tiebreaker bei Rundengleichstand und aktualisiert die **Durchschnittliche Rundenzeit** ($\text{Bereinigte Gesamtzeit} / \text{Physische Runden}$) sowie Zeitabstände.
- **Geschützte Metriken**: **Beste Rundenzeit** und **Median-Rundenzeit** basieren strikt auf tatsächlichen physischen Sensorrunden und werden durch Zeitanpassungen niemals verändert.

---

## Crash-and-Learn-Betrieb {: #crash-and-learn-operations }

Wenn ein Rennen mit aktiviertem **Crash and Learn (CNL)** durchgeführt wird, erfasst Race Coordinator 2 Deslots (Crashes) der Fahrer in Echtzeit, setzt Crash-Limits durch, vergibt Strafen und verwaltet Disqualifikationen.

### Deslot-Erkennung & Chaosschalter
- **Automatische Crash-Erkennung**: Wenn im Rennprofil konfiguriert und die Rundenzeit eines Fahrzeugs die **Automatische Crash-Zeit** überschreitet, erkennt das System automatisch einen Deslot und rechnet dem Fahrer einen Crash an.
- **Automatische Gelbphasen**: Wenn **Lauf bei Crash pausieren** aktiviert ist, löst ein automatischer Crash sofort eine Rennunterbrechung (Gelbe Flagge) aus und schaltet den Bahnstrom ab.
- **Mehrere Crashes pro Runde**: Wenn **Mehrere Crashes pro Runde erlauben** aktiviert ist, sammelt ein Fahrzeug, das neben der Spur verbleibt, für jedes erneute Verstreichen der Crash-Zeit einen weiteren Crash an.
- **Spurbezogene Chaosschalter**: Bei Bahnen mit spurbezogenen Chaosschaltern löst das Drücken des Schalters eine Gelbphase aus und verbucht einen Crash für diese Spur. Ein Drücken anderer Chaosschalter während einer bestehenden Pause rechnet keinen weiteren Crash an.

### Disqualifikations-Mechanik (DQ)
Überschreitet ein Fahrer die eingestellte **Maximale Crash-Anzahl** (z. B. 4 Crashes bei einem Limit von 3):
- **Schwarze Flagge**: Der Spurstatus des Fahrers wechselt sofort zur Schwarzen Flagge (`flag.disqualified`).
- **Spurstrombabschaltung**: Sind spurbezogene Relais vorhanden, wird der Bahnstrom dieser Spur sofort abgeschaltet.
- **Rundenzählung gestoppt**: Sensorimpulse und Runden werden für disqualifizierte Fahrer im restlichen Lauf ignoriert.
- **Keine Teilrunden (0 Auto-Segments)**: In Teilrunden-Rennen (`NoneAutoSegments` oder `SingleLapAutoSegments`) erhält ein disqualifizierter Fahrer $0$ Teilrunden. Da ein Crash oder ein automatisches Deslot den Fahrer auf der Strecke stoppt, würde eine Teilrundenvergabe den disqualifizierten Fahrer fälschlicherweise mit bis zu $0.99$ Runden belohnen.
- **Wertungsrangfolge**: Disqualifizierte Fahrer können in der Laufwertung nicht vor nicht-disqualifizierten Fahrern platziert werden. Bei mehreren DQ-Fahrern entscheidet deren relatives Laufergebnis (skaliert nach dem eingestellten **DQ-Laufwertungsprozentsatz**).

### Crashes & Strafen prüfen und anpassen
Die Rennleitung hat jederzeit volle manuelle Kontrolle:
- **Crash-Zähler-Widgets**: Die Spurenspalten zeigen den aktuellen Crash-Zähler des Laufs an.
- **Manuelle Crash-Anpassung**: Über die Schaltflächen oder den Dialog **Rundensektoren / Zeit anpassen** können Crashes hinzugefügt oder abgezogen werden.
- **Aufhebung einer Disqualifikation**: Sinkt die Crash-Zahl durch Abzug wieder auf oder unter das Limit, wird die Disqualifikation sofort aufgehoben: Die Flagge schaltet zurück auf Grün, der Bahnstrom wird wiederhergestellt und die Strafen werden neu berechnet.
- **Transparenz der Strafen**: Strafrunden und Strafzeiten werden im Anpassungsdialog neben den Runden- und Zeiteingaben angezeigt.
