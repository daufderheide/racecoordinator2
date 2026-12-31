# Exporting & Importing Data

Race Coordinator 2 provides several **Export** and **Import** tools for backups, moving to a new computer, sharing setups, and saving race results.

!!! important "Every Export & Import Is Paired to Its Page"
    Export and Import buttons in Race Coordinator 2 are **page-specific and paired**. A file exported from one screen can only be imported back on that same screen or menu—for example, a database `.zip` exported from **Settings → Databases** must be imported in **Settings → Databases**, not via **File → Import Browser Settings**.

---

## Quick Reference: Where Each Export & Import Lives {: #quick-reference }

| What You Want to Export / Import | Where to Find It | File Format | What Is Included |
| :--- | :--- | :--- | :--- |
| **Full Club / Track Database** | **Settings → Databases** (Database Manager toolbar) | `.zip` | SQLite database and all stored assets: drivers, teams, slot cars, tracks (interfaces, pins, lanes), race formats, events, seasons, custom layouts, images/audio/rotations, saved races, and race history. |
| **Browser / Client Settings** | **File → Export Browser Settings** / **File → Import Browser Settings** | `racecoordinator_settings.json` | **Browser-local preferences only**: language, server IP/port, page transitions, log levels, master audio & TTS settings, custom Excel export template, demo configuration, saved window layouts, tutorial flags, and last-selected lineup/race IDs. **Does not include database data.** |
| **Single Race Configuration** | **Race Setup → Race** (Race Editor toolbar) | `.rccfg.zip` (also `.rccfg.json` on import) | Rules, scoring, fuel, Crash & Learn, tech flags, images, and audio for one race format (no drivers or run history). |
| **Completed Race Package** | **View → Race History** (**Export Package** / **Import Race**) or **Race Setup → Seasons** (**Add Finished Race → Import Race Package...**) | `.rcpack` | One finished race run, its race configuration, lap/heat data, season points, and participating drivers. |
| **Drivers** | **Drivers & Cars → Drivers** (Driver Editor toolbar) | `.zip`, `.csv`, `.xlsx`, `.json` | Driver names, nicknames, labels, avatars, and personal audio callouts. |
| **Slot Cars** | **Drivers & Cars → Slot Cars** (Slot Car Editor toolbar) | `.zip`, `.csv`, `.xlsx`, `.json` | Slot car profiles, setup specs, custom fields, and pictures. |
| **Screen Layouts** | **Edit → Layout Editor** toolbar *(Edit Mode required to import)* | `.json` | One screen layout (widgets, positions, styling, background, and layout driver audio overrides). |
| **Custom Rotation Sets** | **Race Setup → Custom Rotations** (Custom Rotation Editor toolbar) | `.json` (also `.txt` on import) | Custom heat rotation sets or individual rotations. |
| **Race Results & Reports** | **Race Day → File → Export**, Race History, Race Results, or **View → Rankings Explorer** | `.csv`, `.xlsx`, `.pdf` | Completed or active race results, lap tables, and ELO standings for spreadsheets or printing. |
| **Club ELO USB Sync** | **View → Rankings Explorer** → Club ELO Sync | `.rcelo.json` | Pending club race results for offline ELO synchronization between track PCs. |

---

## Database Backup vs. File → Export Browser Settings {: #database-vs-settings }

A common source of confusion is the difference between **Database Export/Import** and **File → Export Browser Settings / Import Browser Settings**:

### What `File → Export Browser Settings` and `File → Import Browser Settings` Do

**File → Export Browser Settings** saves your **browser-local preferences** (stored in the browser's `localStorage`) to a `racecoordinator_settings.json` file. **File → Import Browser Settings** reads that `.json` file back into your browser's `localStorage` and reloads the page.

It includes:

- **Interface & Connection**: Language, server IP/port, page transition style, client/server log levels, and analytics preference.
- **Audio & TTS**: Master volume, urgent queue timeout, callout spacing, TTS voice, speech rate, pitch, and voice volume.
- **Custom Excel Template**: Your uploaded `.xlsx` export template (if set in **Edit → Customize UI**).
- **Local UI & Session Preferences**: Demo race configuration, saved child window positions per race, tutorial flags, and the IDs of your last-selected race, season, drivers, cars, and results layouts.

It does **not** include:

- Tracks, hardware interfaces, pins, or lane settings
- Drivers, teams, or slot cars
- Race formats, events, or seasons
- Screen layouts, custom rotation sets, or Asset Manager images and audio files
- Saved races or race history

> [!WARNING]
> Importing `racecoordinator_settings.json` on a brand-new PC or clean install will **not** restore your tracks, drivers, cars, races, layouts, or race history. To restore those, you must export and import your **database** in **Settings → Databases**.

### What **Settings → Databases** (Export / Import Database) Does

**Export Database** creates a portable `.zip` archive of the selected SQLite database and all its stored binary assets. Importing that `.zip` on another PC (or after reinstalling) restores all your tracks, drivers, teams, slot cars, races, events, seasons, custom layouts, assets, saved races, and race history. See [Database Manager](database-manager.md#import-and-export).

---

## Moving Race Coordinator 2 to a New PC {: #moving-to-new-pc }

Follow these steps to transfer your entire setup to another computer:

1. **On the old PC — Export your database**: Open **Settings → Databases**, select your database, click **Export Database** (<span class="material-icons" style="vertical-align: middle;">file_download</span>), and save the `.zip` file.
2. **Optional — Export browser settings**: If you want to copy browser preferences (such as TTS voice/volume, language, or a custom Excel export template), click **File → Export Browser Settings** to save `racecoordinator_settings.json`.
3. **Copy the file(s)** to your new computer.
4. **On the new PC — Import your database**: Install and open Race Coordinator 2, go to **Settings → Databases**, click **Import Database** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), select your `.zip` archive, give it a name, and click **OK**. Verify the imported database is marked **Active** (or click **Use Database**).
5. **Optional — Import browser settings**: Click **File → Import Browser Settings** and select `racecoordinator_settings.json`.
6. **Check track hardware**: Open **Race Setup → Tracks**, edit your track, and verify the **COM Port** for your Arduino, Trackmate, or DS interface—port numbers often differ on a new computer.

---

## Exporting Race Results (CSV, Excel, PDF) {: #exporting-results }

During or after a race on the **Race Day** screen, open **File → Export** and choose:

- **Export to CSV**: Comma-separated data for spreadsheets and external tools.
- **Export to Excel**: Formatted `.xlsx` workbook (customizable via **Edit → Customize UI → Excel Template**; see [Custom XLS Export](custom-xls-export.md)).
- **Export to PDF**: Printable race report.

To export results from a previously completed race, open **View → Race History**, select the race run, and either click **Export CSV** / **Export Package** (`.rcpack`) directly or click **Open** to view it on the Race Day screen and export CSV, Excel, or PDF.
