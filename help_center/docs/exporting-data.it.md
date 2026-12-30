# Esportare e Importare Dati

Race Coordinator 2 include diversi strumenti di **Esportazione** e **Importazione** per backup, trasferimento su un altro PC, condivisione di configurazioni ed esportazione dei risultati.

!!! important "Ogni esportazione e importazione è abbinata alla propria pagina"
    I pulsanti Esporta e Importa in Race Coordinator 2 sono **specifici per schermata e abbinati**. Un file esportato da una schermata può essere reimportato solo dalla stessa schermata o menu: ad esempio, un file `.zip` esportato da **Impostazioni → Database** va importato in **Impostazioni → Database**, non tramite **File → Importa impostazioni del browser**.

---

## Riferimento rapido: dove si trova ogni esportazione / importazione {: #quick-reference }

| Cosa vuoi esportare / importare | Dove trovarlo | Formato | Contenuto |
| :--- | :--- | :--- | :--- |
| **Database completo** | **Impostazioni → Database** (barra del Gestore database) | `.zip` | Database SQLite e tutte le risorse: piloti, squadre, auto slot, piste (interfacce, pin, corsie), gare, eventi, stagioni, layout, immagini/audio/rotazioni, gare salvate e cronologia. |
| **Impostazioni del browser** | **File → Esporta impostazioni del browser** / **File → Importa impostazioni del browser** | `racecoordinator_settings.json` | **Solo preferenze locali del browser**: lingua, IP/porta server, transizioni, livelli di log, audio principale e TTS, modello Excel personalizzato, config demo, posizioni finestre e ID selezionati di recente. **Non include i dati del database.** |
| **Configurazione di una gara** | **Preparazione gara → Gara** (barra Editor Gare) | `.rccfg.zip` (importa anche `.rccfg.json`) | Regole, punteggi, carburante, Crash & Learn, bandiere tecniche, immagini e audio di una gara (senza piloti né storico). |
| **Pacchetto gara completata** | **Visualizza → Cronologia gare** (**Esporta pacchetto** / **Importa gara**) o **Preparazione gara → Stagioni** | `.rcpack` | Una singola gara completata con configurazione, giri/batterie, punti stagione e piloti. |
| **Piloti** | **Piloti e auto → Piloti** (barra Editor Piloti) | `.zip`, `.csv`, `.xlsx`, `.json` | Nomi, soprannomi, etichette, avatar e avvisi audio personali. |
| **Auto slot** | **Piloti e auto → Auto slot** (barra Editor Auto) | `.zip`, `.csv`, `.xlsx`, `.json` | Profili auto, setup, campi personalizzati e foto. |
| **Layout schermata** | **Modifica → Editor dei layout** *(richiede Modalità Modifica per importare)* | `.json` | Un singolo layout di schermata (widget, posizioni, stile, sfondo e override audio). |
| **Set di rotazione personalizzati** | **Impostazioni Gara → Rotazioni personalizzate** (barra degli strumenti) | `.json` (importa anche `.txt`) | Set di rotazione personalizzati o singole rotazioni. |
| **Risultati e report** | **Schermata Gara → File → Esporta**, Cronologia o **Visualizza → Esplora classifiche** | `.csv`, `.xlsx`, `.pdf` | Risultati di gara, tabelle giri e classifiche ELO. |
| **Sincronizzazione ELO USB** | **Visualizza → Esplora classifiche** → Sincronizzazione Club | `.rcelo.json` | Gare in sospeso per sincronizzare offline le classifiche ELO tra PC del club. |

---

## Backup del database vs File → Esporta impostazioni del browser {: #database-vs-settings }

Un errore frequente nasce dalla differenza tra **Esporta / Importa database** e **File → Esporta / Importa impostazioni del browser**:

### Cosa fanno `File → Esporta impostazioni del browser` e `File → Importa impostazioni del browser`

**File → Esporta impostazioni del browser** salva le **preferenze locali del browser** (`localStorage`) nel file `racecoordinator_settings.json`. **File → Importa impostazioni del browser** carica quel file `.json` nel browser e ricarica la pagina.

Include: lingua, IP/porta del server, transizioni, livelli di log, volume principale e impostazioni voce TTS, modello Excel personalizzato, impostazioni demo, posizioni salvate delle finestre e ID delle ultime selezioni (gara, stagione, piloti, auto).

**Non** include: piste, interfacce o corsie, piloti, squadre, auto slot, gare, eventi, stagioni, layout, asset (immagini, audio, rotazioni), gare salvate o cronologia gare.

> [!WARNING]
> Importare `racecoordinator_settings.json` su un nuovo PC **non** ripristinerà piste, piloti, auto, gare, layout o storico. Per quelli usa **Impostazioni → Database**.

### Cosa fa **Impostazioni → Database** (Esporta / Importa database)

**Esporta database** genera un archivio `.zip` con il database SQLite e tutti i file multimediali. Importandolo su un altro PC ripristini tutti i dati completi. Vedi [Gestore database](database-manager.it.md#import-and-export).

---

## Trasferire Race Coordinator 2 su un nuovo PC {: #moving-to-new-pc }

1. **Sul vecchio PC — Esporta il database**: Apri **Impostazioni → Database**, seleziona il database, clicca **Esporta database** (<span class="material-icons" style="vertical-align: middle;">file_download</span>) e salva lo `.zip`.
2. **Opzionale — Esporta impostazioni del browser**: Clicca **File → Esporta impostazioni del browser** per salvare `racecoordinator_settings.json`.
3. **Copia i file** sul nuovo computer.
4. **Sul nuovo PC — Importa il database**: Apri Race Coordinator 2, vai in **Impostazioni → Database**, clicca **Importa database** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), scegli il file `.zip`, inserisci un nome e clicca **OK**. Verifica che sia **Attivo** (o clicca **Usa Database**).
5. **Opzionale — Importa impostazioni del browser**: Clicca **File → Importa impostazioni del browser** e seleziona `racecoordinator_settings.json`.
6. **Verifica l'hardware**: In **Preparazione gara → Piste**, controlla la **Porta COM** della tua interfaccia, che spesso cambia su un nuovo PC.

---

## Esportare i risultati di gara (CSV, Excel, PDF) {: #exporting-results }

Dalla schermata di gara, apri **File → Esporta** per scegliere **Esporta in CSV**, **Esporta in Excel** (personalizzabile in **Modifica → Personalizza UI**, vedi [Esportazione XLS Personalizzata](custom-xls-export.it.md)) o **Esporta in PDF**. Per gare passate usa **Visualizza → Cronologia gare**.
