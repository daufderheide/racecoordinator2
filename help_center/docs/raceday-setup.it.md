# Configurazione Giorno di Gara

La schermata **Configurazione Giorno di Gara** è il punto di partenza per ogni competizione in Race Coordinator 2. Da qui gestisci i piloti partecipanti, scegli gare singole o eventi multi-gara e stagioni, carichi o recuperi gare salvate, gestisci aggiornamenti o connessione al server e avvii gare ufficiali o demo.

## Panoramica {: #overview }

La schermata è divisa in tre zone:

- **Gruppo Piloti (Pannello Sinistro)**: Diviso in **Piloti Disponibili** (i piloti pronti a gareggiare) e **Piloti in Gara** (i partecipanti attivi con il loro ordine di partenza).
- **Configurazione e Controlli (Pannello Destro)**: Schede Avvio Rapido per gare recenti, selettori di gara e stagione, riepiloghi in tempo reale e pulsanti di avvio.
- **Barra dei Menu Superiore**: Sette menu (**File**, **Modifica**, **Visualizza**, **Preparazione gara**, **Piloti e auto**, **Impostazioni** e **Aiuto**) più l'icona **Home** offrono accesso rapido alle gare salvate, impostazioni client e tutti gli editor.

## Piloti Disponibili {: #available-drivers }

- **Aggiungere Piloti**: Trascina un pilota o team in **Piloti in Gara**, oppure fai doppio clic per aggiungerlo in fondo alla lista.
- **Ricerca e Scorciatoie**: Filtra in tempo reale per nome o soprannome. Usa **Freccia Su/Giù** per scorrere, **Invio** per aggiungere il pilota evidenziato, **Maiusc+Invio** (o **Ctrl+Invio**) per aggiungere **tutti** i risultati filtrati, oppure **Esc** per azzerare la ricerca.
- **Filtri Etichette**: Filtra tramite menu multi-selezione per etichette colorate. Con più etichette selezionate, il pulsante **Tutte / Qualsiasi** commuta la logica di filtro (e il tasto cancella reimposta).
- **Gestione Piloti e Team**: I pulsanti **Team** e **Piloti** mostrano i conteggi totali del database e aprono i gestori dedicati. Usa **Cmd/Ctrl+Clic** (o **Cmd/Ctrl+E** su un elemento selezionato) per modificarlo subito.
- **Convalida Formazione**: I piloti non possono essere aggiunti due volte. Se gareggia un **team**, i suoi componenti individuali vengono nascosti tra i disponibili (e viceversa).

## Piloti in Gara {: #racing-drivers }

- **Ordine di Partenza (Seeding)**: L'ordine dall'alto in basso stabilisce la partenza nelle batterie. Trascina le righe per riordinare.
- **Rimuovere Piloti**: Fai doppio clic su un partecipante o trascinalo verso **Piloti Disponibili**.
- **Barra delle Azioni**:
    - **Visualizza Formazione Completa (`visibility`)**: Apre il riepilogo della griglia selezionata.
    - **Aggiungi Tutti (`+`)**: Aggiunge tutti i piloti/team disponibili compatibili.
    - **Rimuovi Tutti (`-`)**: Svuota la formazione di gara.
    - **Mescola (`shuffle`)**: Mescola casualmente l'ordine di partenza.
    - **Ordina per classifica (`leaderboard`)**: Ordina per **punteggio ELO** decrescente (non classificati in fondo). Contano solo gare reali, mai demo; attivo con almeno due partecipanti valutati.
- **Ricerca ed Etichette in Gara**: Filtra i piloti in gara per nome o etichette (**Tutte / Qualsiasi**). Premi **Invio** per rimuovere l'elemento attivo, **Maiusc+Invio** per rimuovere tutti i filtrati, **Esc** per azzerare, o **Cmd/Ctrl+Clic** / **Cmd/Ctrl+E** per modificare.
- **Slotcar e Auto per Corsia**: Con il [database slotcar](car-editor.md), ogni iscritto mostra un pulsante auto (`directions_car`) per scegliere la vettura (o una per membro del team). Con **Le auto restano nella loro corsia** attivo, una barra inferiore permette di assegnare un'auto per corsia. Vedi [Auto slot in gara](car-editor.md#car-in-race) e [Le auto restano nella loro corsia](car-editor.md#cars-in-lanes).

## Selezione Gara e Stagione {: #race-and-season-selection }

Consente di scegliere il formato di gara da disputare:

- **Selettore Gara**: Scegli gare singole o eventi a più gare. Clicca per aprire l'elenco e inizia subito a digitare per filtrare gare ed eventi per nome, usa i tasti freccia Su/Giù e Invio per selezionare, oppure premi Esc per chiudere. Ogni formato definisce rotazioni, punteggi e condizioni di arrivo.
- **Selettore Stagione**: Collega la gara a un campionato per registrare i punteggi, oppure scegli **Nessuna** per una gara singola.
- **Riepilogo Configurazione e Classifica**: Mostra dettagli di punteggio, carburante, modalità vivavoce, pista, tema o classifica del campionato.
- **Classifica ELO**: senza stagione selezionata, la scheda mostra la [classifica ELO](elo-rankings.md) di tutte le gare reali: posizione, punteggio, gare e vittorie, con **PROV** accanto a un punteggio provvisorio. Le gare demo non contano mai. Il pulsante bussola apre ELO Explorer.
- **Proiezioni**: nei layout Passaggi, Griglia e Schede, passa alla scheda **Proiezioni** per visualizzare in anteprima le previsioni pre-gara Monte Carlo (posizione prevista, probabilità di vittoria, probabilità di podio e giri o tempo attesi) per la gara e lo schieramento selezionati. Proprio come le classifiche ELO nella configurazione della giornata di gara, le proiezioni utilizzano solo lo storico delle gare reali ed escludono le gare demo.
- **Modifica Gara Selezionata**: Clicca sull'icona della matita per modificare i parametri nell'Editor Gare.

## Gare ad Avvio Rapido {: #quick-start-races }

Sopra il selettore gare, due schede **Avvio Rapido** offrono l'accesso immediato ai due formati utilizzati più di recente.

## Avviare una Gara {: #starting-a-race }

- **Avvia Gara**: Avvia la competizione ufficiale con hardware di rilevamento attivo (Arduino, Trackmate, Phidget o DS).
- **Gara Demo**: Simula una gara senza sensori fisici (configurabile in **Opzioni → Configurazione Demo**).
- **Rientra / Termina Gara**: Se una gara è già in corso sul server, sostituiscono Avvia e Demo (con conferma per terminare).

## Gare Salvate, Salvataggio Automatico e Storico {: #saved-races }

- **Ripristino Automatico**: Dopo un'interruzione imprevista durante una gara, all'avvio viene chiesto se caricare il **salvataggio automatico** (eliminato al termine regolare).
- **Riprendi gara salvata (`File → Riprendi gara salvata`)**: Elenca i file salvati con badge **Demo** e **Corrotto**, consentendo **Rinomina** (`edit`), **Elimina** (`delete`) e **Carica**.
- **Cronologia gare (`Visualizza → Cronologia gare`)**: Consulta i risultati delle gare concluse.
- **Esporta / Importa impostazioni del browser (`File → Esporta impostazioni del browser` / `Importa impostazioni del browser`)**: Salva o ripristina **solo le preferenze locali del browser** in `racecoordinator_settings.json` (lingua, IP/porta server, transizioni, audio/TTS, modello Excel, config demo, posizioni finestre e ID recenti). **Non** include piste, piloti, auto, gare, layout, asset o storico — usa **Impostazioni → Database**. Vedi [Esportare e Importare Dati](exporting-data.it.md).

## Aggiornamenti, Connessione Server e Accesso {: #updates-and-connection }

- **Schermata Iniziale e Disconnessione**: Mostra versioni client/server, indirizzo e il pulsante **Server** in attesa o perdita di connessione.
- **Server e Password Direttore (`Impostazioni → Server`)**: Imposta IP/Porta o inserisci la **Password Direttore** quando l'autenticazione server è attiva.
- **Aggiornamenti e Canali (`Impostazioni → Aggiornamenti automatici`)**: Passa tra **Rilasci di produzione**, **Rilasci Beta**, **Build Alpha giornaliere** e **Disabilitato** oppure clicca **Controlla aggiornamenti**. Il banner in alto offre **Installa ora**, **Più tardi**, **Salta versione**, barra avanzamento con **Riprova/Annulla** e conferma downgrade. Vedi **[Rilasci, Canali & Aggiornamenti](release-process.it.md)** per dettagli su livelli di rilascio, downgrade e blocco in sola lettura (**Duplica per eseguire**).

## Barra dei Menu {: #menu-bar }

La barra dei menu superiore raggruppa tutto in base a ciò che vuoi fare. La schermata di gara usa gli stessi nomi dove applicabile.

- **Home**: Torna alla Configurazione Giorno di Gara.
- **File**: **Riprendi gara salvata**, **Importa impostazioni del browser** / **Esporta impostazioni del browser** (preferenze locali del browser in `racecoordinator_settings.json`, non il database) ed **Esci**.
- **Modifica**: **Annulla**, **Ripeti**, **Editor dei layout**, **Personalizza UI** e **Asset**.
- **Visualizza**: **Cronologia gare** ed **Esplora classifiche**.
- **Preparazione gara**: **Gara**, **Eventi**, **Stagioni** e **Piste** (le impostazioni demo sono sotto l'ingranaggio vicino a **Gara Demo**).
- **Piloti e auto**: **Piloti**, **Squadre** e **Auto slot**.
- **Impostazioni**: **Lingua**, **Server**, **Database** (backup completo `.zip`), **Controlla aggiornamenti** e **Livelli di log**.
- **Aiuto**: **Centro assistenza**, **Segnala un bug**, **Scorciatoie da tastiera** (`?`) e **Informazioni**.
