# Set di Rotazioni Personalizzate

## Panoramica {: #overview }

L'**Editor dei Set di Rotazioni Personalizzate** consente di progettare, modificare e organizzare schemi di rotazione delle manche su misura per la propria pista. Mentre Race Coordinator 2 fornisce rotazioni algoritmiche standard come **Round Robin**, **Round Robin Europeo**, **Manche Singola** e **Gare Step Up**, i set di rotazioni personalizzate offrono ai direttori di gara un controllo manuale completo, corsia per corsia, sulla pianificazione dei piloti, sull'ordine delle manche e sull'assegnazione delle corsie.

Un'**Entità Set di Rotazioni Personalizzate** rappresenta una raccolta (o insieme) di singole configurazioni di rotazione specificamente adattate al numero di corsie fisiche di una pista (ad esempio 2, 4, 6 o 8 corsie). All'interno di una singola entità di set di rotazioni personalizzate, è possibile definire molteplici modelli di rotazione ottimizzati per differenti numeri di partecipanti.

I set di rotazioni personalizzate sono ideali per:

- **Configurazioni di Pista Particolari:** Piste con caratteristiche di corsia specifiche, configurazioni con handicap o requisiti di corsia box.
- **Formati di Club e Regole Interne:** Programmi di rotazione tradizionali di club in cui determinati abbinamenti di piloti o sequenze di corsie devono essere rigorosamente mantenuti.
- **Sequenze di Fasi e Turni Fissi:** Gare speciali di esibizione, derby o formati a squadre in cui le sequenze algoritmiche Round Robin non rispecchiano il regolamento della manifestazione.

---

## Come Funzionano i Set di Rotazioni Personalizzate {: #how-custom-rotations-work }

### Capacità Massima di Piloti per Rotazione {: #maximum-driver-capacity }

Un'entità di set di rotazioni personalizzate non definisce unicamente un singolo programma statico; contiene un **insieme di rotazioni**, in cui **ciascuna rotazione specifica una rotazione per un numero massimo di piloti** (`numDrivers`).

All'interno di ciascuna rotazione:

- **Teste di Serie Virtuali:** I piloti sono identificati da numeri di testa di serie: `Pilota 1`, `Pilota 2`, ... fino a `Pilota N` (dove `N` è la capacità massima di piloti della rotazione).
- **Assegnazioni di Corsia:** Per ciascuna manche, a ciascuna corsia fisica viene assegnata una testa di serie virtuale specifica (ad es. Corsia 1: Pilota 1, Corsia 2: Pilota 2), oppure viene lasciata vuota/non assegnata.
- **Piazzamento dei Partecipanti:** All'inizio di una gara, i piloti registrati vengono assegnati alle teste di serie da 1 a $M$ secondo il loro ordine di qualificazione (o sorteggio).

Ad esempio, un'entità "Sprint di Club a 4 Corsie" può contenere:

- Una **Rotazione per 4 Piloti:** Un programma di 4 manche in cui 4 piloti gareggiano una volta su ciascuna delle 4 corsie.
- Una **Rotazione per 5 Piloti:** Un programma di 5 manche in cui 5 piloti ruotano sulle 4 corsie, con un pilota a riposo in ciascuna manche.
- Una **Rotazione per 6 Piloti:** Un programma di 6 manche che garantisce un tempo di pista equilibrato.
- Una **Rotazione per 8 Piloti:** Un programma di 8 manche adatto a griglie di partenza più numerose.

---

### Algoritmo di Selezione della Rotazione {: #rotation-selection-algorithm }

Quando inizia una gara configurata con un formato di rotazione personalizzata (o durante la generazione dell'anteprima in tempo reale delle manche nell'editor di gara), Race Coordinator 2 determina automaticamente quale rotazione dell'insieme utilizzare.

Il sistema conta il numero di piloti attivi partecipanti (`driverCount`) e seleziona la rotazione ottimale adottando una rigorosa **strategia di priorità a tre livelli**:

#### 1. Livello 1: Corrispondenza Esatta {: #selection-tier-1 }
Il sistema cerca innanzitutto una rotazione il cui numero massimo di piloti configurato (`numDrivers`) **corrisponda esattamente** al numero di piloti attivi (`numDrivers == driverCount`).

- **Risultato:** Viene selezionata la rotazione con corrispondenza esatta.
- **Mappatura delle Corsie:** Ciascun pilota partecipante corrisponde 1:1 alla rispettiva testa di serie virtuale (il Pilota 1 corre come Testa di serie 1, il Pilota 2 come Testa di serie 2, ecc.). Non vi sono corsie vuote a meno che la rotazione non sia stata esplicitamente progettata con corsie libere.

#### 2. Livello 2: La Più Vicina Superiore (Rotazione Minore Maggiore del Numero di Piloti) {: #selection-tier-2 }
Qualora nessuna rotazione corrisponda al numero esatto, il sistema cerca tutte le rotazioni dell'insieme la cui capacità massima di piloti sia **maggiore** del numero di piloti attivi (`numDrivers > driverCount`). Tra queste, seleziona la rotazione con la **differenza minore**:

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Risultato:** Viene selezionata la rotazione superiore più vicina per garantire a tutti i piloti presenti di gareggiare.
- **Gestione delle Corsie Vuote:** Poiché i piloti presenti sono meno rispetto a quelli per cui la rotazione è stata progettata, qualsiasi posizione assegnata a una testa di serie virtuale superiore al numero di piloti attivi (`Testa di serie > driverCount`) viene automaticamente occupata da una **posizione pilota vuota** (`Driver.EMPTY_DRIVER`). Tale corsia resterà vuota per quella manche, mentre tutti i partecipanti gareggeranno nelle posizioni programmate.

#### 3. Livello 3: La Più Vicina Inferiore (Rotazione Maggiore Minore del Numero di Piloti) {: #selection-tier-3 }
Se il numero di piloti attivi supera la capacità massima di **qualsiasi** rotazione definita nell'insieme (ad esempio se partecipano 9 piloti, ma la rotazione più grande ne supporta solo 8), il sistema ripiega sulla rotazione con la **capacità maggiore inferiore al numero di piloti attivi**:

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Risultato:** Viene selezionata la rotazione inferiore più vicina.
- **Limitazione della Capacità:** Solo i piloti la cui testa di serie rientra nella capacità della rotazione selezionata (Piloti da 1 a `numDrivers`) saranno inseriti nelle manche. I piloti con indice di testa di serie superiore a `numDrivers` non riceveranno assegnazioni di manche.

!!! tip "Consiglio di Progettazione: Coprire Tutte le Dimensioni della Griglia"
    Per garantire che tutti i piloti gareggino senza partecipanti esclusi né corsie vuote impreviste, create una rotazione per ciascuna dimensione della griglia prevista (ad es. 4, 5, 6, 7 e 8 piloti) all'interno della stessa entità di set di rotazioni personalizzate.

---

### Esempi Pratici di Selezione {: #selection-examples }

Ipotizzando un'entità di set di rotazioni personalizzate con tre rotazioni definite: **4 Piloti**, **6 Piloti** e **8 Piloti**. La tabella seguente mostra la rotazione selezionata da Race Coordinator 2 in base al numero di partecipanti:

| Piloti Registrati | Disponibili nell'Insieme | Rotazione Selezionata | Regola di Selezione | Comportamento in Pista e Corsie Vuote |
| :---: | :---: | :---: | :---: | :--- |
| **4 Piloti** | 4, 6, 8 | **Rotazione per 4 Piloti** | **Livello 1 (Corrispondenza Esatta)** | Perfetta aderenza. Tutte le corsie occupate; gareggiano tutti i 4 piloti. |
| **5 Pilotos** | 4, 6, 8 | **Rotazione per 6 Piloti** | **Livello 2 (Più Vicina Superiore)** | I posti di testa di serie 6 sono vuoti. Gareggiano i piloti 1–5. |
| **6 Piloti** | 4, 6, 8 | **Rotazione per 6 Piloti** | **Livello 1 (Corrispondenza Esatta)** | Perfetta aderenza. Tutte le corsie occupate; gareggiano tutti i 6 piloti. |
| **7 Piloti** | 4, 6, 8 | **Rotazione per 8 Piloti** | **Livello 2 (Più Vicina Superiore)** | I posti di testa di serie 8 sono vuoti. Gareggiano i piloti 1–7. |
| **8 Piloti** | 4, 6, 8 | **Rotazione per 8 Piloti** | **Livello 1 (Corrispondenza Esatta)** | Perfetta aderenza. Tutte le corsie occupate; gareggiano tutti gli 8 piloti. |
| **9 Piloti** | 4, 6, 8 | **Rotazione per 8 Piloti** | **Livello 3 (Più Vicina Inferiore)** | Gareggiano i piloti 1–8. Il pilota 9 non viene programmato. |

---

## Creazione di un Set di Rotazioni Personalizzate {: #creating-custom-rotations }

Per aprire l'Editor rotazioni personalizzate e creare un set di rotazioni:

1. Aprire **Impostazioni Gara → Rotazioni personalizzate** dal menu principale (oppure nell'[Editor di Gara](race-editor.md), impostare **Tipo di rotazione manche** su **Set di rotazioni personalizzate** e fare clic sulla **matita** per modificare un set compatibile o su **`+`** per crearne uno preimpostato su quella pista).
2. Fare clic su **`+`** nella barra superiore per creare un nuovo set (oppure su **Nuovo set di rotazioni** quando non ne esistono ancora). I nuovi set si aprono in modalità **Modifica**; i set salvati si aprono in modalità **Visualizzazione** finché non si fa clic sulla **matita** (`edit`) o non si preme `Ctrl+E`.
3. Digitare un **Nome del set** univoco in alto a sinistra.
4. Sotto **Configurazione → Pista e pool**, scegliere la **Pista** che stabilisce il numero di corsie per ogni rotazione del set.
5. Sotto **Rotazioni**, fare clic su **+ Rotazione** in fondo all'elenco (o sulla scheda vuota) per aggiungere la prima rotazione (vedere [Aggiunta di Rotazioni all'Insieme](#adding-rotations)). Le modifiche vengono salvate automaticamente con Annulla/Ripristina (`Ctrl+Z` / `Ctrl+Y`).

### Orientarsi {: #section-menu }

L'Editor rotazioni personalizzate adotta il layout standard a due colonne:

- **Pannello sinistro:** il campo **Nome del set** e la struttura comprimibile **Sezioni** (**Pista e pool**, più **Generali**, **Elenco batterie** e **Riepilogo** per ciascuna rotazione). Scorrendo a destra, la struttura evidenzia la sezione attiva; `«` / `»` comprime il pannello laterale.
- **Pannello destro:** schede scorrevoli organizzate in **Configurazione** (**Pista e pool** con selettore **Pista** e tabella **Dimensioni griglia**) e **Rotazioni** (una scheda espandibile per numero di piloti divisa in **Generali**, **Elenco batterie** e **Riepilogo**). La barra superiore include **Zoom** (`50%`–`150%`), **Espandi/Comprimi tutto** e **Ordina rotazioni** (`swap_vert`). Anche in modalità **Visualizzazione** è possibile espandere le schede, filtrare gruppi o gradini, comprimere le righe di riposo, evidenziare piloti e usare **Esporta rotazione** o **Esporta** nella barra superiore.

---

## Progettazione delle Manche e delle Corsie {: #designing-heats }

### Aggiunta di Rotazioni all'Insieme {: #adding-rotations }

Ogni rotazione ha una propria scheda espandibile (intitolata al numero di piloti, es. **4 piloti** o **6 piloti**) con tre sottoschede: **Generali**, **Elenco batterie** e **Riepilogo**.

1. Fare clic su **+ Rotazione** in fondo alla sezione **Rotazioni** (sotto l'ultima scheda). Le nuove rotazioni vengono aggiunte in fondo con una manche vuota e usano il successivo numero di piloti disponibile rispetto alla rotazione precedente (`numDrivers + 1`).
2. In **Generali**, impostare **Piloti**, inserire facoltativamente una **Descrizione** (ad es. `EURO D18 G3-666 X>1`, `Formato Sprint` o `Esibizione`) e impostare i posti **Step-Up**. Se due rotazioni hanno lo stesso numero di piloti, l'editor mostra un badge e un avviso di errore su entrambe.
3. Scegliere una rotazione predefinita (**Round Robin**, **Friendly Round Robin**, **Round Robin Europeo**, **Singola Batteria**, **Singola Batteria (Solo)** o **Singola Batteria (Solo Tutte le Corsie)**) in **Generali** e fare clic su **Riempi** per generare automaticamente le batterie per quel numero di piloti e corsie.
4. **Generali** include inoltre il pulsante **Esporta rotazione** per esportare soltanto questa singola rotazione.

### Aggiunta e Riordino delle Manche {: #adding-heats }

Nell'elenco **Elenco batterie** è presente una riga per batteria e una colonna per corsia nel colore della corsia. Quando alcuni piloti non corrono una batteria, appaiono nella riga **A riposo** sotto le corsie.

- **Aggiungi batteria:** fare clic su **+ Batteria** in fondo all'**Elenco batterie**.
- **Etichetta:** ogni riga mostra **Batteria k**, il gruppo e il gradino (se ci sono delimitatori).
- **Riordina batterie:** trascinare una riga tramite la maniglia (`drag_indicator`) a destra.
- **Elimina batteria:** fare clic sul cestino (`delete`) a fine riga.

### Assegnazione dei Piloti alle Corsie {: #assigning-drivers }

In modalità **Modifica**, ogni corsia è interattiva direttamente sul posto:

- **Assegna o svuota corsia (Selettore corsia):** fare clic su una corsia vuota o sulla freccia (`▾`) di una corsia occupata per aprire il selettore ancorato. Scegliere un pilota tra **Disponibili** (ordinati per numero minore di batterie), fare clic su **Corsia vuota** per liberarla oppure scegliere uno slot **Step-Up** (`Avanzamento 1`, `Avanzamento 2`, ecc.).
- **Scambia piloti tra corsie:** trascinare una corsia occupata sopra un'altra corsia della stessa batteria — o di un'altra batteria — per scambiare i due piloti.
- **Evidenzia pilota:** fare clic sul nome di qualsiasi pilota in una corsia (o in **A riposo** o in **Riepilogo**) per evidenziarlo in tutte le batterie sia in Visualizzazione che in Modifica. È possibile evidenziare più piloti contemporaneamente con colori diversi.

### Assegnazione dei Gruppi {: #group-assignments }

In modalità Modifica, ogni riga mostra un campo numerico **Gruppo** sotto il titolo della batteria, a sinistra:

- Assegnare le batterie a diversi numeri di gruppo (ad es. `1`, `2`) per le gare a gruppi.
- I piloti di gruppi distinti gareggiano separatamente e le classifiche possono essere divise per gruppo.
- Se la rotazione usa gruppi o gradini, i filtri in alto in **Elenco batterie** consentono di isolare un gruppo o un gradino e mostrare/nascondere i divisori.
- Assegnare lo stesso numero di pilota a batterie di più gruppi mostra un'icona di avviso sulle batterie coinvolte e un badge di errore sulla rotazione.

### Riepilogo: Equilibrio corsie e riposo tra le manche {: #lane-equality-validation }

La sottoscheda **Riepilogo** controlla l'equità della rotazione mentre la si modifica:

- **Icona nell'intestazione:** l'intestazione mostra una spunta verde se ogni pilota corre tutte le corsie in modo uguale, un avviso arancione se sbilanciato o un'icona rossa per errori di convalida (come conteggi piloti duplicati o piloti Step-Up nel Gradino 1).
- **Equilibrio corsie:** mostra quante volte ciascun pilota corre su ogni corsia (verde = uguale, arancione = troppo poco, rosso = troppo).
- **Riposo tra le batterie:** mostra una striscia per pilota per individuare batterie consecutive o lunghe attese.

### Dimensioni griglia {: #field-sizes }

La tabella **Dimensioni griglia** in **Configurazione → Pista e pool** mostra, per ogni numero di piloti, quale rotazione userà la gara:

- **esatta:** esiste una rotazione per esattamente quel numero di piloti.
- **k vuota/e:** viene usata la rotazione maggiore più vicina con `k` corsie vuote.
- **k non corrono:** esistono solo rotazioni più piccole; viene usata la più vicina e `k` piloti non corrono.

### Ordinamento e Organizzazione delle Rotazioni {: #sorting-rotations }

- **Ordina rotazioni:** fare clic su **Ordina rotazioni per numero di piloti** (`swap_vert`) nella barra del titolo per ordinare le schede per numero crescente di piloti.

---

## Gare Step Up e Gradini di Progressione {: #step-up-races }

Race Coordinator 2 supporta pienamente le **gare Step Up** (note anche come gare a scala, progressione a finali principali o bump-up) nei set di rotazioni personalizzate. In questo formato, la manifestazione è suddivisa in livelli o turni ascendenti—quali **Finale D $\rightarrow$ Finale C $\rightarrow$ Finale B $\rightarrow$ Finale A**. I piloti con teste di serie inferiori gareggiano nei primi gradini e i migliori avanzano ("Step Up") ai gradini successivi per sfidare i piloti direttamente inseriti in tali categorie superiori.

### Posizioni di avanzamento (Step-Up) {: #step-up-driver-pool }

All'interno di **Generali** di ciascuna rotazione, il valore **Step-Up** stabilisce quante posizioni di qualificazione (`Avanzamento 1`, `Avanzamento 2`, ecc.) appaiono nella sezione **Step-Up** del selettore di corsia:

- **Imposta conteggio:** impostare **Step-Up** da `1` a `99` (valore predefinito: l'indice più alto già presente nel set, oppure `2`).
- **Assegnazione alle corsie:** in una batteria del Gradino 2 o successivo, fare clic su una corsia vuota o sulla freccia (`▾`) e scegliere una posizione **Step-Up** (`↑ Step-Up 1`, `↑ Step-Up 2`, ecc.). Durante la gara questi slot si riempiono automaticamente con i qualificati dal gradino precedente.

### Limiti di Avanzamento e Gradini {: #step-up-boundaries }

La transizione tra i vari livelli è regolata dai **Limiti di Avanzamento**:

- **Chiudere un gradino:** passare il mouse tra due manche e fare clic su **+ termina il gradino qui**. Compare una riga viola, ad esempio *"Il gradino 1 finisce qui · i migliori salgono al gradino 2"*. La manche sopra è l'ultima di quel gradino.
- **Rimuovere un limite:** fare clic su **Rimuovi** nella riga viola.
- **Calcolo automatico dei gradini:** ogni manche dopo un limite in quel gruppo passa al gradino successivo (Gradino 1, poi **Gradino 2**, **Gradino 3**, ecc.). Il gradino compare nell'etichetta di ogni manche (`Gradino N`), e la barra di filtro permette di mostrare un gradino alla volta.
- **Promozione Dinamica il Giorno della Gara:** Al termine della manche limite designata durante l'evento, il motore di gara elabora la classifica cumulativa del gradino e promuove all'istante i primi classificati nelle caselle `Avanzamento 1`, `Avanzamento 2`, ecc. del gradino successivo.

### Avanzamenti Variabili per Gradino {: #variable-step-ups }

Mentre le gare step up algoritmiche standard impongono un numero fisso di promozioni identico per tutte le manche (ad esempio, avanzano sempre esattamente 2 piloti), i set di rotazioni personalizzate consentono **avanzamenti variabili per gradino**:

- **Schemi di Avanzamento Personalizzati:** È possibile definire un numero differente di piloti promossi per ciascun gradino. Ad esempio:
  - **Gradino 1 (Finale D):** I migliori 2 piloti avanzano al Gradino 2 (`Avanzamento 1` e `Avanzamento 2`).
  - **Gradino 2 (Finale C):** I migliori 3 piloti avanzano al Gradino 3 (`Avanzamento 1`, `Avanzamento 2` e `Avanzamento 3`).
  - **Gradino 3 (Finale B):** Soltanto il miglior 1 pilota avanza alla Finale A (`Avanzamento 1`).
- Il motore analizza le pedine di avanzamento posizionate in ciascun gradino e promuove esattamente il numero previsto di partecipanti.

### Regole e Convalida degli Avanzamenti {: #step-up-validation }

L'editor applica verifiche rigorose per garantire la regolarità sportiva:

- **Nessun Pilota di Avanzamento nel Gradino 1:** Il Gradino 1 costituisce il turno inaugurale in cui tutti i partecipanti devono essere piloti iscritti regolarmente. Inserire un pilota di avanzamento nel Gradino 1 non è consentito poiché non esiste alcun turno precedente da cui qualificarsi. L'editor mostra un'icona di avviso (`warning`) con l'indicazione *"Il gradino 1 non può contenere piloti di avanzamento."*, e il server impedirà il salvataggio di impostazioni non conformi per il gradino 1.
- **Gruppi Indipendenti:** In presenza di più gruppi (ad esempio Gruppo 1 e Gruppo 2), le progressioni dei gradini e le promozioni dei limiti avvengono in modo totalmente autonomo all'interno di ciascun gruppo.
- **Rispetto dell'Ordine Cronologico:** Le gare step up esigono il completamento sequenziale rigoroso delle manche affinché i piloti promossi siano definiti prima dell'avvio del gradino successivo. Di conseguenza, impostazioni quali **Giri Completi di Manche** ($> 1$) e **Inverti Manche** vengono disattivate automaticamente nelle gare con promozioni per preservare l'integrità della scala.

---

## Importazione ed Esportazione delle Rotazioni {: #importing-exporting }

È possibile condividere rotazioni tra postazioni o archiviarle:

- **Esporta Intera Risorsa:** Fare clic su **Esporta** nella barra degli strumenti superiore per scaricare l'intera entità di set di rotazioni personalizzate in formato `.json`.
- **Esporta Singola Rotazione:** fare clic su **Esporta rotazione** nella scheda **Generali** della rotazione per esportare soltanto quella rotazione.
- **Importa Rotazioni:** Fare clic su **Importa** per caricare file `.json` o file cronologici di Race Coordinator (`.txt` in formato RC1) nella propria risorsa. La descrizione della rotazione assume automaticamente per impostazione predefinita il nome del file importato.

---

## Utilizzo dei Set di Rotazioni Personalizzate nelle Gare {: #using-in-races }

Dopo aver salvato la risorsa di set di rotazioni personalizzate:

1. Aprire l'[Editor di Gara](race-editor.md).
2. In **Configurazione Gara** (o **Batterie**), impostare **Tipo di rotazione manche** su **Set di rotazioni personalizzate**.
3. Selezionare un set compatibile dal menu **Set di rotazioni personalizzate** (filtrato in base al numero di corsie della pista). Fare clic sulla **matita (`edit`)** per aprirlo nell'editor, oppure su **`+`** se nessun set corrisponde ancora alla pista.
4. Regolare i parametri di gara:
   - **Giri Completi di Manche:** Ripete l'intera sequenza di rotazione personalizzata $N$ volte (disattivato in presenza di avanzamenti).
   - **Inverti Manche:** Inverte l'ordine delle manche per disputare la sequenza al contrario (disattivato in presenza di avanzamenti).
   - **Gruppi:** Poiché il set di rotazioni personalizzate definisce già piloti, corsie vuote, ordine delle manche e numeri di gruppo, **Max Gruppi**, **Bilancia Teste di Serie**, **Consenti Corsie Vuote**, **Forza Multiplo del Massimo** e **Interleave Heats di Gruppo** sono disabilitati. Puoi comunque attivare o disattivare **Abilita Gruppi** (se disattivato, i gruppi nella rotazione vengono ignorati) e configurare **Min. Avanzamento** e **Nomi dei gruppi**.
5. **Integrazione Step Up:** Se la rotazione personalizzata contiene limiti e piloti di avanzamento, Race Coordinator 2 coordina in modo del tutto autonomo la progressione dei partecipanti tra i vari gradini. Nell'**Anteprima Manche in Tempo Reale**, i primi gradini presentano i piloti assegnati, mentre i gradini successivi mostrano pedine provvisorie destinate a popolarsi durante la gara.
6. Utilizzare il dispositivo di scorrimento **Anteprima Numero Piloti** ed esaminare l'**Anteprima Manche in Tempo Reale** nel pannello di destra per verificare le assegnazioni prima dell'evento.
