# Aangepaste Rotatiesets

## Overzicht {: #overview }

Met de **Editor voor Aangepaste Rotatiesets** kunt u op maat gemaakte heatrotatieschema's voor uw baan ontwerpen, bewerken en organiseren. Waar Race Coordinator 2 standaard algoritmische rotaties biedt—zoals **Round Robin**, **Europees Round Robin**, **Enkele Heat** en **Step Up Races**—bieden aangepaste rotatiesets wedstrijdleiders volledige handmatige controle, baan voor baan, over de planning van rijders, de volgorde van heats en de baantoewijzingen.

Een **Aangepast Rotatieset-Asset** vertegenwoordigt een verzameling (of set) van individuele rotatieconfiguraties die specifiek zijn afgestemd op het fysieke baanaantal van een circuit (zoals 2, 4, 6 of 8 banen). Binnen één enkel aangepast rotatieset-asset kunt u meerdere rotatiepatronen definiëren die zijn geoptimaliseerd voor verschillende aantallen deelnemers.

Aangepaste rotatiesets zijn ideaal voor:

- **Afwijkende Baanconfiguraties:** Banen met specifieke baankenmerken, handicapinstellingen of pitstraatvereisten.
- **Clubformaten en Huisregels:** Traditionele clubrotatieschema's waarbij specifieke rijderskoppels of baanvolgordes strikt moeten worden gehandhaafd.
- **Vaste Fasen- en Stintreeksen:** Speciale demonstratieraces, derby's of teamformaten waarbij algoritmische Round Robin-schema's niet overeenkomen met het wedstrijdreglement.

---

## Hoe Aangepaste Rotatiesets Werken {: #how-custom-rotations-work }

### Maximale Rijderscapaciteit per Rotatie {: #maximum-driver-capacity }

Een aangepast rotatieset-asset definieert niet slechts één enkel statisch schema; het bevat een **set van rotaties**, waarbij **elke rotatie een rotatie voor een maximaal aantal rijders** (`numDrivers`) specificeert.

Binnen elke rotatie:

- **Virtuele Rijders-Plaatsingsnummers:** Rijders worden aangeduid met plaatsingsnummers: `Rijder 1`, `Rijder 2`, ... tot en met `Rijder N` (waarbij `N` de maximale rijderscapaciteit van de rotatie is).
- **Baantoewijzingen:** Voor elke heat krijgt elke fysieke baan een specifiek virtueel plaatsingsnummer toegewezen (bijv. Baan 1: Rijder 1, Baan 2: Rijder 2), of blijft deze leeg/niet-toegewezen.
- **Deelnemersindeling:** Wanneer een race begint, worden de geregistreerde rijders toegewezen aan de plaatsingen 1 tot en met $M$ volgens hun kwalificatievolgorde (of willekeurige loting).

Een asset "4-Bans Club Sprint" kan bijvoorbeeld bevatten:

- Een **4-Rijders Rotatie:** Een schema van 4 heats waarin 4 rijders elk eenmaal op elk van de 4 banen rijden.
- Een **5-Rijders Rotatie:** Een schema van 5 heats waarbij 5 rijders roteren over de 4 banen, met in elke heat één rustende rijder.
- Een **6-Rijders Rotatie:** Een schema van 6 heats dat een evenwichtige baantijd garandeert.
- Een **8-Rijders Rotatie:** Een schema van 8 heats voor grotere deelnemersvelden.

---

### Algoritme voor Rotatieselectie {: #rotation-selection-algorithm }

Wanneer een race met een aangepast rotatieformaat start (of tijdens het genereren van het live heatoverzicht in de race-editor), bepaalt Race Coordinator 2 automatisch welke rotatie uit de set van het asset wordt gebruikt.

Het systeem telt het aantal actieve deelnemende rijders (`driverCount`) en kiest de optimale rotatie via een strikte **prioriteringsstrategie met drie niveaus**:

#### 1. Niveau 1: Exacte Overeenkomst {: #selection-tier-1 }
Het systeem zoekt eerst naar een rotatie waarvan het geconfigureerde maximum aantal rijders (`numDrivers`) **exact gelijk is** aan het actieve aantal rijders (`numDrivers == driverCount`).

- **Resultaat:** De exact passende rotatie wordt geselecteerd.
- **Baantoewijzing:** Elke deelnemende rijder komt 1:1 overeen met diens virtuele plaatsingsnummer (Rijder 1 rijdt als Plaatsing 1, Rijder 2 als Plaatsing 2, enz.). Er zijn geen lege banen, tenzij de rotatie zelf expliciet met onbezette banen is ontworpen.

#### 2. Niveau 2: Dichtstbijzijnde Bovenliggende (Kleinste Rotatie Groter dan Aantal Rijders) {: #selection-tier-2 }
Als geen enkele rotatie overeenkomt met het exacte rijdersaantal, zoekt het systeem naar alle rotaties in de set met een capaciteit **groter dan** het actieve rijdersaantal (`numDrivers > driverCount`). Hieruit selecteert het de rotatie met het **kleinste verschil**:

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Resultaat:** De dichtstbijzijnde grotere rotatie wordt gekozen om te garanderen dat alle aanwezige rijders kunnen racen.
- **Afhandeling van Lege Banen:** Omdat er minder rijders aanwezig zijn dan waarvoor de rotatie is ontworpen, wordt elke baanplek die is toegewezen aan een plaatsingsnummer hoger dan het actieve rijdersaantal (`Plaatsing > driverCount`) automatisch ingevuld met een **lege rijdersplek** (`Driver.EMPTY_DRIVER`). Die baan blijft in die heat onbezet, terwijl alle deelnemende rijders op hun geplande posities rijden.

#### 3. Niveau 3: Dichtstbijzijnde Onderliggende (Grootste Rotatie Kleiner dan Aantal Rijders) {: #selection-tier-3 }
Indien het actieve rijdersaantal de maximale capaciteit van **elke** rotatie in de set overschrijdt (bijvoorbeeld als er 9 rijders meedoen, maar de grootste rotatie in de set maximaal 8 rijders ondersteunt), valt het systeem terug op de rotatie met de **grootste capaciteit onder het actieve rijdersaantal**:

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Resultaat:** De dichtstbijzijnde kleinere rotatie wordt geselecteerd.
- **Capaciteitsbeperking:** Alleen rijders van wie het plaatsingsnummer binnen de capaciteit van de geselecteerde rotatie valt (Rijders 1 tot en met `numDrivers`), worden in heats ingedeeld. Rijders met hogere plaatsingsnummers worden niet ingepland.

!!! tip "Ontwerptip: Dek Alle Deelnemersaantallen Af"
    Om te waarborgen dat alle rijders racen zonder niet-ingeplande deelnemers of onverwachte lege banen, maakt u binnen hetzelfde aangepaste rotatieset-asset voor elke verwachte veldgrootte (bijv. 4, 5, 6, 7 en 8 rijders) een eigen rotatie aan.

---

### Praktijkvoorbeelden van Selectie {: #selection-examples }

Stel dat uw aangepaste rotatieset-asset drie rotaties bevat: **4 Rijders**, **6 Rijders** en **8 Rijders**. De onderstaande tabel toont welke rotatie Race Coordinator 2 selecteert afhankelijk van het deelnemersaantal:

| Geregistreerde Rijders | Beschikbaar in Set | Geselecteerde Rotatie | Selectieregel | Gedrag Baan & Lege Banen |
| :---: | :---: | :---: | :---: | :--- |
| **4 Rijders** | 4, 6, 8 | **4-Rijders Rotatie** | **Niveau 1 (Exacte Overeenkomst)** | Perfecte aansluiting. Alle banen bezet; alle 4 rijders racen. |
| **5 Rijders** | 4, 6, 8 | **6-Rijders Rotatie** | **Niveau 2 (Dichtstbijzijnde Bovenliggende)** | Plaatsing 6-posities zijn lege banen. Rijders 1–5 racen. |
| **6 Rijders** | 4, 6, 8 | **6-Rijders Rotatie** | **Niveau 1 (Exacte Overeenkomst)** | Perfecte aansluiting. Alle banen bezet; alle 6 rijders racen. |
| **7 Rijders** | 4, 6, 8 | **8-Rijders Rotatie** | **Niveau 2 (Dichtstbijzijnde Bovenliggende)** | Plaatsing 8-posities zijn lege banen. Rijders 1–7 racen. |
| **8 Rijders** | 4, 6, 8 | **8-Rijders Rotatie** | **Niveau 1 (Exacte Overeenkomst)** | Perfecte aansluiting. Alle banen bezet; alle 8 rijders racen. |
| **9 Rijders** | 4, 6, 8 | **8-Rijders Rotatie** | **Niveau 3 (Dichtstbijzijnde Onderliggende)** | Rijders 1–8 racen. Rijder 9 wordt niet ingepland. |

---

## Een Aangepaste Rotatieset Aanmaken {: #creating-custom-rotations }

Om de Aangepaste rotatie-editor te openen en een rotatieset te maken:

1. Open **Race-instellingen → Aangepaste rotaties** vanuit het hoofdmenu (of kies in de [Race-editor](race-editor.md) bij **Heatrotatietype** voor **Aangepaste rotatieset** en klik op het **potlood** om een passende set te bewerken of op **`+`** om er een voor die baan aan te maken).
2. Klik bovenaan in de werkbalk op **`+`** om een nieuwe set aan te maken (of op **Nieuwe rotatieset** als er nog geen sets zijn). Nieuwe sets openen in **Bewerkmodus**; bestaande sets openen in **Weergavemodus** totdat u op het **potlood** (`edit`) klikt of `Ctrl+E` indrukt.
3. Voer linksboven een unieke **Setnaam** in.
4. Kies onder **Instellingen → Baan & groepen** de **Baan** die het aantal sporen voor alle rotaties in de set bepaalt.
5. Klik onder **Rotaties** onderaan de lijst op **+ Rotatie** (of op de lege kaart) om uw eerste rotatie toe te voegen (zie [Rotaties aan de Set Toevoegen](#adding-rotations)). Wijzigingen worden automatisch opgeslagen met Ongedaan maken / Opnieuw (`Ctrl+Z` / `Ctrl+Y`).

### De weg vinden {: #section-menu }

De Aangepaste rotatie-editor volgt de standaardindeling met twee kolommen:

- **Linkerpaneel:** het veld **Setnaam** en het inklapbare overzicht **Secties** (**Baan & groepen**, plus **Algemeen**, **Heatlijst** en **Samenvatting** voor elke rotatie). Scrollen aan de rechterkant werkt de actieve sectie automatisch bij; `«` / `»` klapt de linkerzijde in of uit.
- **Rechterpaneel:** scrollbare kaarten verdeeld in **Instellingen** (**Baan & groepen** met de **Baan**-kiezer en de tabel **Deelnemersaantallen**) en **Rotaties** (één uitklapbare kaart per aantal coureurs, elk opgedeeld in **Algemeen**, **Heatlijst** en **Samenvatting**). Bovenin staan **Zoom** (`50%`–`150%`), **Alles in-/uitklappen** en **Rotaties sorteren** (`swap_vert`). Ook in de **Weergavemodus** blijven kaarten, groeps-/tredefilters, rust-regels, rijdermarkering, **Rotatie exporteren** en **Exporteren** in de werkbalk bruikbaar.

---

## Heats & Banen Ontwerpen {: #designing-heats }

### Rotaties aan de Set Toevoegen {: #adding-rotations }

Elke rotatie heeft een eigen uitklapbare kaart (bijvoorbeeld **4 coureurs** of **6 coureurs**) met drie subsecties: **Algemeen**, **Heatlijst** en **Samenvatting**.

1. Klik onderaan de sectie **Rotaties** (onder de laatste kaart) op **+ Rotatie**. De nieuwe rotatie wordt onderaan toegevoegd met één lege heat en krijgt het eerstvolgende ongebruikte aantal rijders boven de vorige rotatie (`numDrivers + 1`).
2. Stel onder **Algemeen** het aantal **Coureurs** in, voeg optioneel een **Beschrijving** toe en stel het aantal **Step-Up**-plaatsen in. Als twee rotaties hetzelfde aantal coureurs hebben, tonen beide een foutbadge en waarschuwing.
3. Kies een standaardrotatie (**Round Robin**, **Friendly Round Robin**, **Europese Round Robin**, **Enkele Heat**, **Enkele Heat (Solo)** of **Enkele Heat (Solo Alle Banen)**) onder **Algemeen** en klik op **Vullen** om de heats automatisch voor dit aantal coureurs en sporen te genereren.
4. **Algemeen** bevat ook de knop **Rotatie exporteren** om alleen die rotatie te exporteren.

### Heats Toevoegen en Herschikken {: #adding-heats }

In de subkaart **Heatlijst** staat één rij per heat en één kolom per fysieke baan in de baankleur. Rijders die een heat pauzeren, staan in de rij **Rust** direct onder de banen van die heat.

- **Heat toevoegen:** klik onderaan **Heatlijst** op **+ Heat**.
- **Heatlabel:** elke rij toont **Heat k**, de groep en de trede (bij step-up-grenzen).
- **Heats herschikken:** sleep een rij via de greep (`drag_indicator`) rechts.
- **Heat verwijderen:** klik op het prullenbakje (`delete`) aan het einde van de rij.

### Rijders aan Banen Toewijzen {: #assigning-drivers }

In **Bewerkmodus** is elk baanvak direct op zijn plek te bewerken:

- **Baan toewijzen of legen (Baankiezer):** klik op een leeg baanvak of op het pijltje (`▾`) van een bezet vak om het keuzepaneel voor die heat en baan te openen. Kies een coureur uit **Beschikbaar** (gesorteerd op minste geplande heats), klik op **Lege baan** of kies een **Step-Up**-plaats (`Promotie 1`, `Promotie 2`, enz.).
- **Coureurs wisselen:** sleep een bezet baanvak naar een ander vak in dezelfde heat — of naar een andere heat — om de twee coureurs om te wisselen.
- **Rijder markeren:** klik in Weergave- of Bewerkmodus op een rijderlabel in een baanvak (of onder **Rust** of in **Samenvatting**) om die rijder in alle heats te markeren. U kunt meerdere rijders tegelijk markeren in verschillende kleuren.

### Groepstoewijzingen {: #group-assignments }

In de Bewerkmodus heeft elke heatrij links onder de heattitel een invoerveld voor **Groep**:

- Wijs heats toe aan verschillende groepsnummers (bijv. `1`, `2`) bij races met meerdere groepen.
- Rijders in verschillende groepen racen onafhankelijk van elkaar, en klassementen kunnen in de raceconfiguratie per groep worden gescheiden.
- Gebruikt de rotatie meerdere groepen of treden, dan verschijnen bovenaan **Heatlijst** filterknoppen voor één groep of trede tegelijk en een schakelaar voor groepsscheidingen.
- Wordt dezelfde rijder in heats van meerdere groepen ingedeeld, dan verschijnt er een waarschuwing bij die heats en een fouticoon op de rotatiekaart.

### Samenvatting: Baanverdeling & Rust tussen heats {: #lane-equality-validation }

De subkaart **Samenvatting** bewaakt de verdeling van elke rotatie tijdens het bewerken:

- **Statusicoon in de kop:** de kop toont een groen vinkje als elke rijder elke baan even vaak rijdt, een oranje waarschuwing bij ongelijkheid of een rood fouticoon bij validatiefouten (zoals dubbele rijdersaantallen of promotiecoureurs in Trede 1).
- **Baanbalans:** toont hoe vaak elke rijder elke baan rijdt (groen = gelijk, oranje = te weinig, rood = te veel).
- **Rust tussen heats:** toont per rijder een strook over alle heats om opeenvolgende heats of lange wachttijden te signaleren.

### Deelnemersaantallen {: #field-sizes }

De tabel **Deelnemersaantallen** in **Instellingen → Baan & groepen** toont voor elk aantal rijders welke rotatie een race kiest:

- **exact:** er is een rotatie voor precies dat aantal rijders.
- **k leeg:** de dichtstbijzijnde grotere rotatie wordt gebruikt en de `k` extra plaatsen blijven leeg.
- **k rijden niet:** er zijn alleen kleinere rotaties; de dichtstbijzijnde wordt gebruikt en `k` rijders racen niet.

### Rotaties Sorteren & Organiseren {: #sorting-rotations }

- **Rotaties sorteren:** klik op **Rotaties sorteren op aantal coureurs** (`swap_vert`) in de bovenste werkbalk om de kaarten oplopend op aantal rijders te zetten.

---

## Step Up Races & Promotieladders {: #step-up-races }

Race Coordinator 2 biedt volledige ondersteuning voor **Step Up races** (ook bekend als ladder-, hoofdrace-progressie of bump-up races) binnen aangepaste rotatiesets. In een step up-formaat is de competitie opgedeeld in oplopende treden of rondes—zoals **D-Finale $\rightarrow$ C-Finale $\rightarrow$ B-Finale $\rightarrow$ A-Finale**. Lager geplaatste deelnemers starten in de eerdere treden en de beste rijders promoveren ("Step Up") naar volgende rondes om het op te nemen tegen de reeds hoger geplaatste coureurs.

### Doorstroomposities (Step-Up) {: #step-up-driver-pool }

In de subkaart **Algemeen** van elke rotatie bepaalt het getal **Step-Up** hoeveel doorstroomposities (`Promotie 1`, `Promotie 2`, enz.) verschijnen in de sectie **Step-Up** van de baankiezer:

- **Aantal instellen:** kies voor **Step-Up** een getal van `1` tot `99` (standaard het hoogste gebruikte nummer in de set, of `2`).
- **Toewijzen aan banen:** klik in Trede 2 of hoger op een leeg baanvak of het pijltje (`▾`) en kies een **Step-Up**-plaats (`↑ Step-Up 1`, `↑ Step-Up 2`, enz.). Tijdens de race worden die plekken automatisch gevuld met de doorstromers uit de vorige trede.

### Promotiegrenzen & Treden {: #step-up-boundaries }

De overgang tussen treden wordt geregeld door **Promotiegrenzen**:

- **Een Trede Beëindigen:** beweeg tussen twee heats en klik op **+ trede hier beëindigen**. Er verschijnt een paarse rij, zoals *"Trede 1 eindigt hier · de beste finishers gaan door naar trede 2"*. De heat erboven is de laatste heat van die trede.
- **Grens Verwijderen:** klik op **Verwijderen** in de paarse rij.
- **Automatische Tredeberekening:** elke heat na een grens in die groep schuift door naar de volgende trede (Trede 1, dan **Trede 2**, **Trede 3**, enz.). De trede staat in het label van elke heat (`Trede N`), en met de filterbalk toont u één trede tegelijk.
- **Dynamische Promotie op de Racedag:** Zodra de aangewezen grensheat op de racedag is voltooid, berekent de race-engine het tussenklassement van die trede en plaatst de best geklasseerde rijders direct op de startposities `Promotie 1`, `Promotie 2`, enz. van de volgende trede.

### Variabele Promoties per Trede {: #variable-step-ups }

Waar standaard algoritmische step up races een vast promotieaantal hanteren voor elke ronde (bijv. telkens precies 2 rijders die doorstromen), ondersteunen aangepaste rotatiesets **variabele promoties per trede**:

- **Aangepaste Doorstroomschema's:** U kunt per trede een afwijkend aantal doorstromers instellen. Bijvoorbeeld:
  - **Trede 1 (D-Finale):** De beste 2 rijders stromen door naar Trede 2 (`Promotie 1` en `Promotie 2`).
  - **Trede 2 (C-Finale):** De beste 3 rijders stromen door naar Trede 3 (`Promotie 1`, `Promotie 2` en `Promotie 3`).
  - **Trede 3 (B-Finale):** Slechts de beste 1 rijder stroomt door naar de A-Finale (`Promotie 1`).
- De race-engine analyseert de geplaatste promotiefiches in elke trede en promoveert exact het benodigde aantal deelnemers.

### Promotieregels & Validatie {: #step-up-validation }

De editor handhaaft strenge regels om een eerlijk en correct wedstrijdverloop te garanderen:

- **Geen Promotiecoureurs in Trede 1:** Trede 1 is de openingsronde waarin alle deelnemers regulier ingeschreven rijders moeten zijn. Een promotiecoureur toewijzen in Trede 1 is ongeldig omdat er geen voorafgaande ronde bestaat om uit te kwalificeren. De editor toont een waarschuwingsicoon (`warning`) met de melding *"Trede 1 mag geen promotiecoureurs bevatten."*, en het opslaan van ongeldige toewijzingen in trede 1 wordt door de server geweigerd.
- **Onafhankelijke Groepen:** Wanneer meerdere groepen worden gebruikt (bijv. Groep 1 en Groep 2), verlopen de ladders en promoties binnen elke groep geheel onafhankelijk van elkaar.
- **Bescherming van Volgorde:** Step Up races vereisen een strikt chronologische afhandeling van heats zodat doorstromende rijders bekend zijn voordat de volgende trede start. Daarom worden opties zoals **Volledige Heatcycli** ($> 1$) en **Heats Omkeren** bij step up races automatisch uitgeschakeld om het klassement te waarborgen.

---

## Rotaties Importeren & Exporteren {: #importing-exporting }

U kunt rotaties uitwisselen tussen computers of archiveren:

- **Volledig Asset Exporteren:** Klik op **Exporteren** in de bovenste werkbalk om het volledige aangepaste rotatieset-asset als `.json`-bestand te downloaden.
- **Enkele Rotatie Exporteren:** klik op **Rotatie exporteren** in het gedeelte **Algemeen** van de rotatie om alleen die rotatie te exporteren.
- **Rotaties Importeren:** Klik op **Importeren** om `.json`-rotatiebestanden of oudere Race Coordinator-bestanden (`.txt` in RC1-formaat) in uw asset te laden. De beschrijving van de rotatie krijgt automatisch de geïmporteerde bestandsnaam als standaardwaarde.

---

## Aangepaste Rotatiesets in Races Gebruiken {: #using-in-races }

Nadat uw aangepaste rotatieset-asset is opgeslagen:

1. Open de [Race-editor](race-editor.md).
2. Stel onder **Race-instellingen** (of **Heats**) **Heatrotatietype** in op **Aangepaste rotatieset**.
3. Kies een passende set uit het menu **Aangepaste rotatieset** (gefilterd op het aantal sporen van de geselecteerde baan). Klik op het **potlood (`edit`)** om de set te openen of op **`+`** als er nog geen bijpassende set bestaat.
4. Pas de race-instellingen naar wens aan:
   - **Volledige Heatcycli:** Herhaalt de gehele aangepaste rotatiereeks $N$ keer (uitgeschakeld bij step up races).
   - **Heats Omkeren:** Keert de heatvolgorde om (uitgeschakeld bij step up races).
   - **Groepen:** Omdat uw aangepaste rotatieset al rijders, lege banen, heatvolgorde en groepsnummers vastlegt, zijn **Max. Groepen**, **Seeds balanceren**, **Leere banen toestaan**, **Veelvoud van maximum forceren** en **Groepsheats afwisselen** uitgeschakeld. U kunt **Groepen inschakelen** nog steeds aan- of uitzetten (wanneer uit, worden groepsnummers in de rotatie genegeerd) en **Min. Doorstroming** en **Groepsnamen** instellen.
5. **Integratie met Step Up:** Bevat uw aangepaste rotatieset promotiegrenzen en promotiecoureurs, dan verzorgt Race Coordinator 2 de promoties tijdens de wedstrijd geheel automatisch. In het **Live Heatoverzicht** tonen de begintreden de regulier geplaatste rijders, terwijl hogere treden promotiefiches bevatten die op de wedstrijddag dynamisch worden ingevuld.
6. Gebruik de schuifregelaar voor het **Voorbeeld Aantal Rijders** en inspecteer het **Live Heatoverzicht** in het rechterpaneel om de baantoewijzingen vóór de racedag te controleren.
