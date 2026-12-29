# Rilasci, Canali & Aggiornamenti

Race Coordinator 2 (RC2) adotta definizioni rigorose per i propri rilasci in modo da rendere chiaro quanto siano recenti le modifiche e quanto sia stata testata una versione. Questa guida spiega il significato di **Alpha**, **Beta** e **Ufficiale**, come funzionano aggiornamenti e downgrade e quali pratiche seguire.

---

## Ciclo di Rilascio e Livelli di Stabilità {: #release-lifecycle }

Ogni modifica in Race Coordinator 2 segue un percorso preciso:

```text
Build Alpha (sviluppo attivo / build giornaliere)
   └─► Rilasci Beta (funzionalità complete, solo correzioni di bug)
          └─► Rilasci Ufficiali (pronti per la produzione, solo patch sicure)
```

### 🔵 Build Alpha (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
Tutte le nuove modifiche iniziano in una build **Alpha**.
- **Contenuto**: Le novità più recenti e anteprime delle funzionalità future; possono cambiare rapidamente.
- **Stabilità**: Anche se lavoriamo per mantenerle utilizzabili, possono verificarsi regressioni o funzioni parzialmente funzionanti.
- **A chi è consigliata**: Appassionati, collaboratori o test su configurazioni non critiche.

### 🟡 Rilasci Beta (`vX.Y.Z-beta.N`)
Quando un ciclo Alpha include tutte le funzionalità previste e appare stabile, viene promosso a **Beta** (ad esempio `v1.2.0-beta.1`).
- **Contenuto**: Candidate complete per il prossimo rilascio ufficiale. Non vengono aggiunte nuove funzionalità in Beta, ma solo correzioni di bug per aumentare progressivamente la stabilità.
- **Durata**: Non esiste una scadenza fissa; il passaggio a Ufficiale dipende dal tempo trascorso e dai riscontri della community.

### 🟢 Rilasci Ufficiali / Produzione (`vX.Y.Z` e patch `vX.Y.Z+1`)
Quando una Beta è stata provata a sufficienza senza nuovi problemi segnalati, viene promossa a rilascio **Ufficiale** (Produzione), ad esempio `v1.1.0`.
- **Contenuto**: Versioni stabili consigliate per club, serate di gara e uso quotidiano.
- **Rilasci patch (`v1.1.0` → `v1.1.1` → `v1.1.2`)**: Ricevono solo correzioni sicure e a basso rischio.
- **Correzioni rischiose**: Le correzioni complesse vanno nella **Beta** attiva (o in **Alpha**) invece di rischiare di destabilizzare la versione Ufficiale.

---

## Numeri di Versione e Verifica {: #version-numbers }

| Formato | Significato | Esempio |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Rilascio Ufficiale di Produzione (`MAJOR.MINOR.PATCH`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Anteprima Beta per `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Build Alpha giornaliera automatica | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Build Alpha manuale da un commit | `v1.2.0-alpha.a1b2c3d` |

### Come controllare la propria versione
- **Aiuto → Informazioni**: Mostra sia la **Versione Client** sia la **Versione Server**.
- **Schermata iniziale / di connessione**: Mostra entrambe le versioni durante la connessione.

> [!IMPORTANT]
> Indica sempre la versione esatta di RC2 (es. `v1.1.0` o `v1.2.0-beta.1`) quando fai domande o usi **Aiuto → Segnala un bug**.

---

## Canali di Aggiornamento {: #release-channels }

In **Impostazione Gara**, apri **Impostazioni → Aggiornamenti automatici** (richiede accesso Amministratore) per scegliere il canale o cliccare su **Controlla aggiornamenti**:

- **Rilasci di produzione**: Solo rilasci **Ufficiali** (`vX.Y.Z`).
- **Rilasci Beta**: Anteprime **Beta** e rilasci **Ufficiali**.
- **Build Alpha giornaliere**: Build **Alpha** giornaliere e manuali.
- **Disabilitato**: Disattiva i controlli automatici in background (il controllo manuale verifica i **Rilasci di produzione**).

---

## Aggiornamento (Upgrade) e Downgrade {: #upgrading-and-downgrading }

### Aggiornare a una versione più recente
L'aggiornamento in avanti (es. `v1.1.0` → `v1.2.0`) è sempre supportato e conserva il database SQLite (`racecoordinator.db`), piste, piloti, gare, stagioni, layout, risorse e storico.

### Tornare a una versione precedente (Downgrade)
A differenza di Race Coordinator 1 (RC1), **RC2 supporta il downgrade** (ad esempio tornare da una Alpha/Beta `v1.2.0` alla Ufficiale `v1.1.0`). Tuttavia, le configurazioni create in una versione più recente possono usare opzioni assenti nella versione precedente:

1. **Conferma downgrade**: Prima di installare una versione precedente, l'updater avvisa che alcune funzionalità potrebbero non essere accessibili.
2. **Sola lettura (Versione precedente) (badge `lock`)**: Se una gara usa funzioni principali introdotte in una versione successiva, RC2 la blocca in **Sola lettura** e disabilita modifica, **Avvia gara** e **Gara demo** per evitare di perdere le impostazioni.
   - Fai clic su **Duplica per eseguire** (`content_copy`) in **Impostazione Gara** (o duplicala nell'**Editor Gare**) per creare una copia modificabile ed eseguibile con impostazioni compatibili, lasciando intatta l'originale per il prossimo upgrade.
3. **Impostazioni ignorate (`warning_amber`)**: Se sono presenti solo opzioni secondarie più recenti, la gara può comunque partire e RC2 preserva i campi sconosciuti quando salvi altre modifiche.

> [!WARNING]
> Passare frequentemente avanti e indietro tra versioni principali o secondarie è sconsigliato. Esporta sempre un backup completo del database (**Impostazioni → Database → Esporta database**, `.zip`) prima di aggiornamenti importanti o downgrade.

---

## Consigli Utili e Test della Community {: #recommendations }

- **Non aggiornare subito prima di una gara senza tempo per testare**: Aggiorna solo quando hai tempo di verificare hardware, sensori e formati, o quando ti serve una correzione o funzione specifica. Dopo l'aggiornamento, prova con **Gara demo** o alcuni giri di test.
- **Perché servono tester su Alpha e Beta**: RC2 ha bisogno di utenti che seguano i rilasci da **Alpha** → **Beta** → **Ufficiale**. Se tutti restano sulla versione Ufficiale, solo il tempo forza la pubblicazione e i bug emergono troppo tardi.
- **Segnala i bug indicando la versione**: Usa **Aiuto → Segnala un bug** (mantenendo allegati i log anonimizzati) o [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues). In genere i bug hanno priorità rispetto alle nuove funzionalità su qualsiasi canale.
