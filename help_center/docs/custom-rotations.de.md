# Benutzerdefinierte Rotationssets

## Übersicht {: #overview }

Mit dem **Editor für benutzerdefinierte Rotationssets** können Sie maßgeschneiderte Heat-Rotationsschemata für Ihre Rennstrecke entwerfen, bearbeiten und organisieren. Während Race Coordinator 2 standardmäßige algorithmische Rotationen wie **Round Robin**, **Europäisches Round Robin**, **Einzellauf** und **Aufstiegsrennen** bereitstellt, bieten benutzerdefinierte Rotationssets Rennleitern die vollständige, spurgenaue manuelle Kontrolle über Fahrerplanung, Heat-Reihenfolge und Spurzuweisungen.

Ein **Asset für ein benutzerdefiniertes Rotationsset** stellt eine Sammlung (oder ein Set) einzelner Rotationskonfigurationen dar, die speziell auf die physische Spuranzahl einer Strecke (z. B. 2, 4, 6 oder 8 Spuren) zugeschnitten sind. Innerhalb eines einzelnen benutzerdefinierten Rotationsset-Assets können Sie mehrere Rotationsmuster definieren, die für unterschiedliche Teilnehmerzahlen optimiert sind.

Benutzerdefinierte Rotationssets sind ideal für:

- **Spezielle Streckenkonfigurationen:** Strecken mit spezifischen Spureigenschaften, Handicap-Setups oder Boxengassen-Anforderungen.
- **Clubformate & Hausregeln:** Traditionelle Club-Rotationspläne, bei denen bestimmte Fahrerpaarungen oder Spurabfolgen strikt eingehalten werden müssen.
- **Feste Stufen- & Stint-Sequenzen:** Spezielle Einladungsrennen, Derbys oder Teamformate, bei denen algorithmische Round-Robin-Sequenzen nicht den Veranstaltungsregeln entsprechen.

---

## Funktionsweise benutzerdefinierter Rotationssets {: #how-custom-rotations-work }

### Maximale Fahrerkapazität pro Rotation {: #maximum-driver-capacity }

Ein benutzerdefiniertes Rotationsset-Asset definiert nicht nur einen einzelnen statischen Ablaufplan, sondern enthält ein **Set von Rotationen**, wobei **jede Rotation eine Rotation für eine maximale Anzahl von Fahrern** (`numDrivers`) festlegt.

Innerhalb jeder Rotation:

- **Virtuelle Fahrer-Startnummern:** Fahrer werden durch Startplatznummern identifiziert: `Fahrer 1`, `Fahrer 2`, ... bis zu `Fahrer N` (wobei `N` die maximale Fahrerkapazität der Rotation ist).
- **Spurzuweisungen:** Für jeden Heat wird jeder physischen Spur eine bestimmte virtuelle Fahrer-Startnummer zugewiesen (z. B. Spur 1: Fahrer 1, Spur 2: Fahrer 2) oder unbesetzt/leer gelassen.
- **Teilnehmer-Setzung:** Wenn ein Rennen beginnt, werden die registrierten Fahrer den Startplätzen 1 bis $M$ gemäß ihrer Startreihenfolge (oder einer zufälligen Qualifikationsreihenfolge) zugewiesen.

Beispielsweise kann ein Asset „4-Spur-Club-Sprint“ Folgendes enthalten:

- Eine **4-Fahrer-Rotation:** Ein Ablaufplan mit 4 Heats, bei dem 4 Fahrer jeweils einmal auf jeder der 4 Spuren fahren.
- Eine **5-Fahrer-Rotation:** Ein Ablaufplan mit 5 Heats, bei dem 5 Fahrer über die 4 Spuren rotieren und in jedem Heat ein Fahrer pausiert.
- Eine **6-Fahrer-Rotation:** Ein Ablaufplan mit 6 Heats, der eine ausgeglichene Fahrzeit gewährleistet.
- Eine **8-Fahrer-Rotation:** Ein Ablaufplan mit 8 Heats für größere Teilnehmerfelder.

---

### Algorithmus zur Rotationsauswahl {: #rotation-selection-algorithm }

Wenn ein Rennen mit einem benutzerdefinierten Rotationsformat startet (oder wenn der Renn-Editor die Live-Heat-Vorschau generiert), bestimmt Race Coordinator 2 automatisch, welche Rotation aus dem Set des Assets verwendet werden soll.

Das System zählt die Anzahl der aktiven, teilnehmenden Fahrer (`driverCount`) und wählt die optimale Rotation anhand einer strikten **dreistufigen Priorisierungsstrategie** aus:

#### 1. Stufe 1: Exakte Übereinstimmung {: #selection-tier-1 }
Das System sucht zuerst nach einer Rotation, deren konfigurierte maximale Fahreranzahl (`numDrivers`) **exakt mit der aktiven Fahreranzahl übereinstimmt** (`numDrivers == driverCount`).

- **Ergebnis:** Die exakt passende Rotation wird ausgewählt.
- **Spurzuordnung:** Jeder teilnehmende Fahrer entspricht 1:1 seinem virtuellen Startplatz (Fahrer 1 fährt als Startplatz 1, Fahrer 2 als Startplatz 2 usw.). Es gibt keine leeren Spuren, es sei denn, die Rotation selbst wurde explizit mit unbesetzten Spuren entworfen.

#### 2. Stufe 2: Nächsthöhere Rotation (Kleinste Rotation größer als die Fahreranzahl) {: #selection-tier-2 }
Gibt es keine Rotation mit der exakten Fahreranzahl, sucht das System nach allen Rotationen im Asset, deren Fahrerkapazität **größer als die aktive Fahreranzahl** ist (`numDrivers > driverCount`). Unter diesen wählt es die Rotation mit der **geringsten Differenz** aus:

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Ergebnis:** Die nächsthöhere Rotation wird ausgewählt, um sicherzustellen, dass alle Fahrer antreten können.
- **Behandlung leerer Spuren:** Da weniger Fahrer anwesend sind, als für die Rotation vorgesehen war, wird jeder Spurplatz, der einer virtuellen Startnummer oberhalb der aktiven Fahreranzahl zugewiesen ist (`Startnummer > driverCount`), automatisch als **leere Spur** (`Driver.EMPTY_DRIVER`) behandelt. Diese Spur bleibt in diesem Heat unbesetzt, während alle teilnehmenden Fahrer auf ihren vorgesehenen Plätzen fahren.

#### 3. Stufe 3: Nächstniedrigere Rotation (Größte Rotation kleiner als die Fahreranzahl) {: #selection-tier-3 }
Übersteigt die aktive Fahreranzahl die Maximalkapazität **jeder** im Asset definierten Rotation (wenn beispielsweise 9 Fahrer antreten, die größte Rotation im Asset aber nur 8 Fahrer unterstützt), fällt das System auf die Rotation mit der **größten Kapazität unterhalb der aktiven Fahreranzahl** zurück:

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Ergebnis:** Die nächstniedrigere Rotation wird ausgewählt.
- **Kapazitätsbegrenzung:** Nur Fahrer, deren Startplatz innerhalb der Kapazität der ausgewählten Rotation liegt (Fahrer 1 bis `numDrivers`), werden für Heats eingeteilt. Fahrer mit Startnummern oberhalb von `numDrivers` erhalten keine Heat-Einteilung.

!!! tip "Design-Tipp: Teilnehmerfelder abdecken"
    Um sicherzustellen, dass alle Fahrer ohne unberücksichtigte Teilnehmer oder unerwartete Leer-Spuren antreten können, erstellen Sie innerhalb desselben Assets für jede erwartete Teilnehmerzahl (z. B. 4, 5, 6, 7 und 8 Fahrer) eine eigene Rotation.

---

### Praxisbeispiele zur Auswahl {: #selection-examples }

Angenommen, Ihr Asset definiert drei Rotationen: **4 Fahrer**, **6 Fahrer** und **8 Fahrer**. Die folgende Tabelle zeigt, welche Rotation Race Coordinator 2 abhängig von der Teilnehmerzahl auswählt:

| Gemeldete Fahrer | Im Asset vorhanden | Ausgewählte Rotation | Auswahlregel | Verhalten bei Leer-Spuren & Feld |
| :---: | :---: | :---: | :---: | :--- |
| **4 Fahrer** | 4, 6, 8 | **4-Fahrer-Rotation** | **Stufe 1 (Exakte Übereinstimmung)** | Perfekte Passung. Alle Spuren belegt; alle 4 Fahrer fahren. |
| **5 Fahrer** | 4, 6, 8 | **6-Fahrer-Rotation** | **Stufe 2 (Nächsthöhere Rotation)** | Startplatz 6 läuft als leere Spur. Fahrer 1–5 fahren. |
| **6 Fahrer** | 4, 6, 8 | **6-Fahrer-Rotation** | **Stufe 1 (Exakte Übereinstimmung)** | Perfekte Passung. Alle Spuren belegt; alle 6 Fahrer fahren. |
| **7 Fahrer** | 4, 6, 8 | **8-Fahrer-Rotation** | **Stufe 2 (Nächsthöhere Rotation)** | Startplatz 8 läuft als leere Spur. Fahrer 1–7 fahren. |
| **8 Fahrer** | 4, 6, 8 | **8-Fahrer-Rotation** | **Stufe 1 (Exakte Übereinstimmung)** | Perfekte Passung. Alle Spuren belegt; alle 8 Fahrer fahren. |
| **9 Fahrer** | 4, 6, 8 | **8-Fahrer-Rotation** | **Stufe 3 (Nächstniedrigere Rotation)** | Fahrer 1–8 fahren. Fahrer 9 bleibt unberücksichtigt. |

---

## Erstellen eines benutzerdefinierten Rotationssets {: #creating-custom-rotations }

So öffnen Sie den Custom-Rotation-Editor und erstellen ein benutzerdefiniertes Rotationsset:

1. Öffnen Sie **Renn-Setup → Benutzerdefinierte Rotationen** im Hauptmenü (oder wählen Sie im [Renn-Editor](race-editor.md) das Format **Benutzerdefiniertes Rotationsset** und klicken Sie auf den **Stift**, um ein passendes Set zu bearbeiten, bzw. auf **`+`**, um ein neues Set für diese Strecke anzulegen).
2. Klicken Sie in der oberen Symbolleiste auf **`+`**, um ein neues Set anzulegen (oder auf **Neues Rotationsset**, wenn noch keines existiert). Der Editor startet im **Bearbeitungsmodus**; gespeicherte Sets öffnen im **Ansichtsmodus**, bis Sie auf das **Stift-Symbol** (`edit`) klicken oder `Strg+E` drücken.
3. Geben Sie oben links einen eindeutigen **Set-Namen** ein.
4. Wählen Sie unter **Setup → Strecke & Pools** die **Strecke**, deren Spuranzahl für jede Rotation im Set gilt.
5. Klicken Sie unter **Rotationen** unten in der Liste auf **+ Rotation** (oder auf der leeren Hinweiskarte), um die erste Rotation hinzuzufügen (siehe [Rotationen zum Set hinzufügen](#adding-rotations)). Änderungen werden im Bearbeitungsmodus mit Rückgängig/Wiederholen (`Strg+Z` / `Strg+Y`) automatisch gespeichert.

### Orientierung {: #section-menu }

Der Custom-Rotation-Editor nutzt das standardmäßige zweispaltige Editor-Layout:

- **Linke Spalte:** Der **Set-Name** und die einklappbare **Abschnittsübersicht** (**Strecke & Pools** sowie für jede Rotation **Allgemein**, **Laufliste** und **Zusammenfassung**). Ein Klick springt direkt zum Abschnitt; beim Scrollen rechts wird der aktive Bereich automatisch markiert. Über das Suchfeld filtern Sie die Übersicht, und `«` / `»` klappt die linke Leiste ein oder aus.
- **Rechte Spalte:** Scrollbare Karten für **Setup** (**Strecke & Pools** mit **Streckenauswahl** und der Tabelle **Feldgrößen**) sowie **Rotationen** (pro Fahrerzahl eine ausklappbare Rotationskarte mit den drei Unterkarten **Allgemein**, **Laufliste** und **Zusammenfassung**). In der Symbolleiste stehen **Zoom** (`50%`–`150%`), **Alle aus-/einklappen** und **Rotationen sortieren** (`swap_vert`) bereit. Auch im **Ansichtsmodus** bleiben Karten, Gruppen-/Stufenfilter, Pausiert-Zeilen, Fahrer-Hervorhebung sowie **Rotation exportieren** und **Exportieren** in der Symbolleiste nutzbar.

---

## Heats & Spuren gestalten {: #designing-heats }

### Rotationen zum Set hinzufügen {: #adding-rotations }

Jede Rotation besitzt eine eigene ausklappbare Karte (benannt nach ihrer Fahrerzahl, z. B. **4 Fahrer** oder **6 Fahrer**) mit den drei Bereichen **Allgemein**, **Laufliste** und **Zusammenfassung**.

1. Klicken Sie unten im Bereich **Rotationen** (unterhalb der letzten Rotationskarte) auf **+ Rotation**. Neue Rotationen werden unten angehängt, starten mit einem leeren Lauf und verwenden automatisch die nächste freie Fahrerzahl über der vorherigen Rotation (`numDrivers + 1`).
2. Stellen Sie in **Allgemein** die **Fahrerzahl** ein, tragen Sie optional eine **Beschreibung** ein (z. B. `EURO D18 G3-666 X>1`, `Sprintformat` oder `Showlauf`) und legen Sie die **Step-Up**-Aufstiegsplätze fest. Teilen sich zwei Rotationen dieselbe Fahrerzahl, markiert der Editor beide mit einem Fehlersymbol und einer Warnung.
3. Wählen Sie in **Allgemein** eine Standardrotation (**Round Robin**, **Friendly Round Robin**, **Europäischer Round Robin**, **Einzellauf**, **Einzellauf (Solo)** oder **Einzellauf (Solo alle Spuren)**) und klicken Sie auf **Füllen**, um die Läufe automatisch für diese Fahrer- und Spuranzahl zu erzeugen.
4. Außerdem bietet **Allgemein** die Schaltfläche **Rotation exportieren**, um nur diese einzelne Rotation zu exportieren.

### Heats hinzufügen und anordnen {: #adding-heats }

In der Unterkarte **Laufliste** gibt es eine Zeile pro Lauf und eine Spalte pro physischer Spur in der Spurfarbe. Pausierende Fahrer stehen in einer Zeile **Pausiert** direkt unter den Spuren dieses Laufs.

- **Lauf hinzufügen:** Klicken Sie unten in der **Laufliste** auf **+ Lauf**.
- **Laufbezeichnung:** Jede Zeile zeigt **Lauf k**, die Gruppe und die Stufe (wenn Stufengrenzen gesetzt sind).
- **Läufe neu anordnen:** Ziehen Sie eine Zeile am Griff (`drag_indicator`) rechts.
- **Lauf löschen:** Klicken Sie auf den Papierkorb (`delete`) am Ende der Zeile.

### Fahrer Spuren zuweisen {: #assigning-drivers }

Im **Bearbeitungsmodus** ist jedes Spurfeld direkt an Ort und Stelle interaktiv:

- **Spur zuweisen oder leeren (Spurauswahl):** Klicken Sie auf eine leere Spur oder auf den Pfeil (`▾`) einer belegten Spur, um das verankerte Auswahl-Popover zu öffnen. Wählen Sie einen Fahrer aus **Verfügbar** (sortiert nach den wenigsten bisherigen Einsätzen), klicken Sie auf **Leere Spur** zum Räumen oder wählen Sie eine **Step-Up**-Position (`Aufsteiger 1`, `Aufsteiger 2` usw.).
- **Fahrer zwischen Spuren tauschen:** Ziehen Sie eine belegte Spur auf eine andere Spur desselben Laufs — oder in einen anderen Lauf —, um beide Fahrer zu tauschen.
- **Fahrer hervorheben:** Klicken Sie im Ansichts- oder Bearbeitungsmodus auf eine beliebige Fahrer-Pille in einer Spur (oder in **Pausiert** bzw. in der **Zusammenfassung**), um diesen Fahrer in allen Läufen und Auswertungen hervorzuheben. Mehrere Fahrer lassen sich gleichzeitig in unterschiedlichen Farben markieren; ein erneuter Klick hebt die Markierung auf.

### Gruppenzuweisungen {: #group-assignments }

Im Bearbeitungsmodus besitzt jede Laufzeile links unter dem Lauftitel ein Zahlenfeld für die **Gruppe**:

- Weisen Sie Läufe unterschiedlichen Gruppennummern zu (z. B. `1`, `2`), wenn Sie Gruppenrennen veranstalten.
- Fahrer verschiedener Gruppen fahren unabhängig voneinander, und die Wertungen können in der Rennkonfiguration nach Gruppen getrennt werden.
- Nutzt die Rotation Gruppen oder Stufen, erlauben Filter-Chips oben in der **Laufliste** das gezielte Einblenden einzelner Gruppen oder Stufen.
- Wird derselbe Fahrer-Seed Läufen in mehreren Gruppen zugewiesen, zeigt der Editor ein Warnsymbol am Lauf und ein Fehlersymbol an der Rotationskarte.

### Zusammenfassung: Spurverteilung & Pause zwischen Läufen {: #lane-equality-validation }

Chancengleichheit ist beim Slotracing entscheidend. Die Unterkarte **Zusammenfassung** prüft jede Rotation fortlaufend:

- **Status-Symbol:** Die Kopfzeile jeder Rotation zeigt ein grünes Häkchen bei gleicher Spurverteilung, eine orange Warnung bei Ungleichgewicht oder ein rotes Fehlersymbol bei Validierungsfehlern (z. B. doppelte Fahrerzahl oder Aufsteiger in Stufe 1).
- **Spurverteilung:** Zeigt pro Fahrer und Spur die Anzahl der Einsätze (Grün = ausgeglichen, Orange = zu wenig, Rot = zu viel).
- **Pause zwischen Läufen:** Zeigt für jeden Fahrer einen Balkenstreifen über alle Läufe — Lücken zeigen die Wartezeiten, und per Mouseover sehen Sie die längste Pause.

### Feldgrößen {: #field-sizes }

Die Tabelle **Feldgrößen** unter **Setup → Strecke & Pools** zeigt für jede Teilnehmerzahl, welche Rotation des Sets ein Rennen verwendet:

- **exakt:** Das Set enthält eine Rotation für genau diese Fahrerzahl.
- **k leer:** Die nächstgrößere Rotation wird genutzt; ihre `k` überzähligen Plätze bleiben leere Spuren.
- **k fahren nicht:** Es gibt nur kleinere Rotationen; die nächstkleinere wird genutzt und `k` Fahrer fahren nicht.

Das entspricht dem [Algorithmus zur Rotationsauswahl](#rotation-selection-algorithm). Zeilen der aktiven Rotation sind hervorgehoben.

### Rotationen sortieren & organisieren {: #sorting-rotations }

- **Rotationen sortieren:** Klicken Sie in der oberen Symbolleiste auf **Rotationen nach Fahreranzahl sortieren** (`swap_vert`), um die Rotationskarten aufsteigend nach Fahrerzahl zu ordnen (z. B. 4 Fahrer, 5 Fahrer, 6 Fahrer).

---

## Step Up Rennen & Aufstiegsstufen {: #step-up-races }

Race Coordinator 2 unterstützt **Step Up Rennen** (auch bekannt als Stufenleiter-, Hauptrennen-Progressions- oder Bump-Up-Rennen) in benutzerdefinierten Rotationssets vollständig. In einem Step Up Format ist das Rennen in aufsteigende Stufen oder Runden unterteilt—wie z. B. **D-Hauptlauf $\rightarrow$ C-Hauptlauf $\rightarrow$ B-Hauptlauf $\rightarrow$ A-Hauptlauf**. Niedriger gesetzte Teilnehmer treten in früheren Stufen an, und die bestplatzierten Fahrer steigen auf ("Step Up"), um in höheren Stufen gegen dort gesetzte Fahrer anzutreten.

### Aufstiegsplätze festlegen {: #step-up-driver-pool }

Unter **Allgemein** jeder Rotation legt das Feld **Step-Up** fest, wie viele Aufstiegspositionen (`Aufsteiger 1`, `Aufsteiger 2` usw.) im **Step-Up**-Bereich der Spurauswahl angeboten werden:

- **Anzahl einstellen:** Wählen Sie für **Step-Up** einen Wert von `1` bis `99` (Standard ist der höchste bereits im Set genutzte Index bzw. `2`).
- **Spuren zuweisen:** Klicken Sie in Stufe 2 oder höher auf eine leere Spur oder den Pfeil (`▾`) und wählen Sie eine **Step-Up**-Position (`↑ Step-Up 1`, `↑ Step-Up 2` usw.). Am Renntag füllen sich diese Plätze automatisch mit den Aufsteigern der Vorstufe.

### Aufstiegsgrenzen & Stufen {: #step-up-boundaries }

Der Übergang zwischen den Stufen wird über **Aufstiegsgrenzen** gesteuert:

- **Stufe beenden:** Fahren Sie mit der Maus zwischen zwei Läufe und klicken Sie auf **+ Stufe hier beenden**. Eine violette Zeile erscheint, etwa *„Stufe 1 endet hier · die Besten steigen in Stufe 2 auf“*. Der Lauf darüber ist der letzte Lauf dieser Stufe.
- **Grenze entfernen:** Klicken Sie in der violetten Zeile auf **Entfernen**.
- **Automatische Stufenberechnung:** Jeder Lauf nach einer Grenze in dieser Gruppe rückt in die nächste Stufe (Stufe 1, dann **Stufe 2**, **Stufe 3** usw.). Die Stufe steht in der Bezeichnung jedes Laufs (`Stufe N`), und mit der Filterleiste zeigen Sie jeweils eine Stufe an.
- **Dynamischer Aufstieg am Renntag:** Sobald der festgelegte Grenz-Heat am Renntag beendet ist, berechnet die Renn-Engine den Zwischenstand dieser Stufe und befördert die Bestplatzierten unmittelbar auf die Startplätze `Aufsteiger 1`, `Aufsteiger 2` usw. der nächsten Stufe.

### Variable Aufsteiger pro Stufe {: #variable-step-ups }

Während standardmäßige algoritmische Step Up Rennen eine einheitliche Aufsteigerzahl über alle Runden vorgeben (z. B. steigen immer genau 2 Fahrer auf), ermöglichen benutzerdefinierte Rotationssets **variable Aufsteiger pro Stufe**:

- **Individuelle Aufstiegsschemata:** Sie können für jede Stufe eine unterschiedliche Anzahl aufsteigender Fahrer festlegen. Zum Beispiel:
  - **Stufe 1 (D-Lauf):** Die besten 2 Fahrer steigen in Stufe 2 auf (`Aufsteiger 1` und `Aufsteiger 2`).
  - **Stufe 2 (C-Lauf):** Die besten 3 Fahrer steigen in Stufe 3 auf (`Aufsteiger 1`, `Aufsteiger 2` und `Aufsteiger 3`).
  - **Stufe 3 (B-Lauf):** Nur der beste 1 Fahrer steigt in das A-Finale auf (`Aufsteiger 1`).
- Die Renn-Engine ermittelt anhand der platzierten Aufsteiger-Chips in jeder Stufe exakt, wie viele Fahrer befördert werden müssen.

### Aufstiegsregeln & Validierung {: #step-up-validation }

Der Editor erzwingt wichtige Regeln zur Gewährleistung eines korrekten Rennablaufs:

- **Keine Aufsteiger in Stufe 1:** Stufe 1 ist die Einstiegsrunde, in der alle Teilnehmer regulär gesetzte Fahrer sein müssen. Das Zuweisen eines Aufsteigers in Stufe 1 ist ungültig, da keine vorherige Runde existiert. Der Editor zeigt ein Warnsymbol (`warning`) mit dem Hinweis *"Stufe 1 darf keine Aufsteiger enthalten."*, und das Speichern ungültiger Stufe-1-Zuweisungen wird serverseitig abgewiesen.
- **Unabhängige Gruppen:** Werden mehrere Gruppen verwendet (z. B. Gruppe 1 und Gruppe 2), laufen Stufenleitern und Aufstiege innerhalb jeder Gruppe vollkommen unabhängig voneinander ab.
- **Ablaufschutz:** Step Up Rennen erfordern eine strikt aufeinanderfolgende Durchführung der Heats, damit aufsteigende Fahrer feststehen, bevor die nächste Stufe startet. Optionen wie **Heat-Durchläufe** ($> 1$) und **Heats umkehren** werden für Step Up Rennen automatisch deaktiviert, um die Rangfolge nicht zu verfälschen.

---

## Rotationen importieren & exportieren {: #importing-exporting }

Sie können Rotationen zwischen Systemen teilen oder archivieren:

- **Gesamtes Asset exportieren:** Klicken Sie in der oberen Symbolleiste auf **Exportieren**, um das gesamte Asset als `.json`-Datei herunterzuladen.
- **Einzelne Rotation exportieren:** Klicken Sie im Bereich **Allgemein** der Rotation auf **Rotation exportieren**, um nur diese einzelne Rotation zu exportieren.
- **Rotationen importieren:** Klicken Sie auf **Importieren**, um `.json`-Rotationsdateien oder ältere Race Coordinator-Dateien (`.txt` im RC1-Format) in Ihr Asset zu laden. Die Beschreibung der Rotation übernimmt automatisch den importierten Dateinamen als Standard.

---

## Benutzerdefinierte Rotationssets in Rennen verwenden {: #using-in-races }

Sobald Ihr Asset gespeichert ist:

1. Öffnen Sie den [Renn-Editor](race-editor.md).
2. Stellen Sie unter **Renn-Setup** (bzw. **Läufe**) den **Heat-Rotationstyp** auf **Benutzerdefiniertes Rotationsset**.
3. Wählen Sie ein passendes Set aus dem Dropdown-Menü **Benutzerdefiniertes Rotationsset** (gefiltert nach der Spuranzahl der Strecke). Über das **Stift-Symbol** (`edit`) springen Sie direkt in den Editor, oder klicken Sie auf **`+`**, wenn noch kein Set zur Spuranzahl passt.
4. Passen Sie die Renneinstellungen wie gewünscht an:
   - **Heat-Durchläufe:** Wiederholt die gesamte benutzerdefinierte Sequenz $N$-mal (deaktiviert bei Step Up Rennen).
   - **Heats umkehren:** Kehrt die Heat-Reihenfolge um (deaktiviert bei Step Up Rennen).
   - **Gruppen:** Da Ihr benutzerdefiniertes Rotationsset bereits Fahrer, leere Spuren, Laufreihenfolge und Gruppennummern vorgibt, sind **Max. Gruppen**, **Setzliste ausgleichen**, **Leere Spuren zulassen**, **Vielfaches des Maximums erzwingen** und **Gruppenheats verschachteln** deaktiviert. Sie können **Gruppen aktivieren** weiterhin ein- oder ausschalten (wenn aus, werden Gruppennummern in der benutzerdefinierten Rotation ignoriert) sowie **Mind. Aufsteiger** und **Gruppennamen** festlegen.
5. **Step Up Integration:** Enthält Ihr benutzerdefiniertes Rotationsset Aufstiegsgrenzen und Aufsteiger, verwaltet Race Coordinator 2 den Aufstieg der Fahrer während des Rennens vollautomatisch. In der **Live-Heat-Vorschau** zeigen Anfangsstufen die gesetzten Fahrer, während höhere Stufen Aufsteiger-Platzhalter aufweisen, die sich am Renntag dynamisch füllen.
6. Nutzen Sie den Schieberegler für die **Fahreranzahl-Vorschau** und prüfen Sie die **Live-Heat-Vorschau**, um die Heateinteilung vor dem Renntag zu verifizieren.
