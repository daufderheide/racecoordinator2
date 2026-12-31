# Exporter et Importer des Données

Race Coordinator 2 propose plusieurs outils d'**Exportation** et d'**Importation** pour sauvegarder vos données, migrer vers un autre PC, partager des configurations et exporter les résultats.

!!! important "Chaque export et import est associé à sa propre page"
    Les boutons Exporter et Importer sont **spécifiques à chaque écran et fonctionnent par paire**. Un fichier exporté depuis un écran ne peut être importé que depuis ce même écran ou menu : par exemple, une archive `.zip` exportée depuis **Paramètres → Bases de données** doit être réimportée dans **Paramètres → Bases de données**, et non via **Fichier → Importer les paramètres du navigateur**.

---

## Référence rapide : où trouver chaque export / import {: #quick-reference }

| Ce que vous voulez exporter / importer | Où le trouver | Format | Contenu |
| :--- | :--- | :--- | :--- |
| **Base de données complète** | **Paramètres → Bases de données** (barre du Gestionnaire de bases de données) | `.zip` | Base SQLite et tous les médias : pilotes, équipes, voitures slot, pistes (interfaces, broches, voies), courses, événements, saisons, mises en page, images/audio/rotations, courses sauvegardées et historique. |
| **Paramètres du navigateur** | **Fichier → Exporter les paramètres du navigateur** / **Fichier → Importer les paramètres du navigateur** | `racecoordinator_settings.json` | **Préférences locales du navigateur uniquement** : langue, IP/port du serveur, transitions, niveaux de log, audio principal & TTS, modèle Excel personnalisé, config démo, positions des fenêtres et IDs sélectionnés récemment. **Ne contient pas la base de données.** |
| **Configuration d'une course** | **Préparation de course → Course** (barre de l'Éditeur de Course) | `.rccfg.zip` (import `.rccfg.json` accepté) | Règles, classement, carburant, Crash & Learn, drapeaux techniques, images et audio d'une course (sans pilotes ni historique). |
| **Paquet de course terminée** | **Affichage → Historique des courses** (**Exporter le paquet** / **Importer une course**) ou **Préparation de course → Saisons** | `.rcpack` | Une session terminée avec sa configuration, ses tours/manches, ses points de saison et ses pilotes. |
| **Pilotes** | **Pilotes & voitures → Pilotes** (barre de l'Éditeur de Pilotes) | `.zip`, `.csv`, `.xlsx`, `.json` | Noms, surnoms, étiquettes, avatars et annonces audio personnelles. |
| **Voitures slot** | **Pilotes & voitures → Voitures slot** (barre de l'Éditeur de Voitures) | `.zip`, `.csv`, `.xlsx`, `.json` | Profils des voitures, réglages, champs personnalisés et photos. |
| **Mises en page** | **Édition → Éditeur de mises en page** *(Mode Édition requis pour importer)* | `.json` | Une mise en page d'écran (widgets, positions, style, arrière-plan et surcharges audio). |
| **Ensembles de rotations personnalisées** | **Configuration de course → Rotations personnalisées** (barre d'outils) | `.json` (import `.txt` accepté) | Ensembles de rotations de manches ou rotations individuelles. |
| **Résultats & rapports** | **Écran de course → Fichier → Exporter**, Historique ou **Affichage → Explorateur de classement** | `.csv`, `.xlsx`, `.pdf` | Résultats, feuilles de temps et classements ELO. |
| **Synchro ELO USB du club** | **Affichage → Explorateur de classement** → Synchro Club | `.rcelo.json` | Courses en attente pour synchroniser l'ELO hors ligne entre les PC du club. |

---

## Sauvegarde de base de données vs Fichier → Exporter les paramètres du navigateur {: #database-vs-settings }

Une confusion fréquente vient de la différence entre **Exporter / Importer la base de données** et **Fichier → Exporter / Importer les paramètres du navigateur** :

### Que font `Fichier → Exporter les paramètres du navigateur` et `Fichier → Importer les paramètres du navigateur` ?

**Fichier → Exporter les paramètres du navigateur** enregistre vos **préférences locales du navigateur** (`localStorage`) dans le fichier `racecoordinator_settings.json`. **Fichier → Importer les paramètres du navigateur** recharge ce fichier `.json` dans le navigateur puis actualise la page.

Cela inclut : la langue, l'adresse IP/port du serveur, les transitions, les niveaux de log, le volume principal et les réglages TTS, le modèle Excel personnalisé, la configuration démo, les positions de fenêtres enregistrées et les identifiants de la dernière sélection (course, saison, pilotes, voitures).

Cela n'inclut **pas** : les pistes, interfaces ou voies, les pilotes, équipes ou voitures slot, les courses, événements ou saisons, les mises en page, les images/sons/rotations de la bibliothèque d'Assets, ni l'historique ou les courses sauvegardées.

> [!WARNING]
> Importer `racecoordinator_settings.json` sur un nouveau PC ne restaurera **pas** vos pistes, pilotes, voitures, courses, mises en page ou résultats. Utilisez **Paramètres → Bases de données** pour cela.

### Que fait **Paramètres → Bases de données** (Exporter / Importer la base de données) ?

**Exporter la base de données** crée une archive `.zip` complète contenant le fichier SQLite et tous les fichiers médias associés. Son importation sur un autre PC restaure l'intégralité de vos données. Voir [Gestionnaire de bases de données](database-manager.fr.md#import-and-export).

---

## Transférer Race Coordinator 2 vers un nouveau PC {: #moving-to-new-pc }

1. **Sur l'ancien PC — Exportez la base de données** : Ouvrez **Paramètres → Bases de données**, sélectionnez votre base, cliquez sur **Exporter la base de données** (<span class="material-icons" style="vertical-align: middle;">file_download</span>) et enregistrez le `.zip`.
2. **Optionnel — Exportez les paramètres du navigateur** : Cliquez sur **Fichier → Exporter les paramètres du navigateur** (`racecoordinator_settings.json`).
3. **Copiez les fichiers** sur le nouveau PC.
4. **Sur le nouveau PC — Importez la base de données** : Ouvrez Race Coordinator 2, allez dans **Paramètres → Bases de données**, cliquez sur **Importer la base de données** (<span class="material-icons" style="vertical-align: middle;">file_upload</span>), sélectionnez le `.zip`, saisissez un nom et validez avec **OK**. Vérifiez qu'elle soit **Active** (ou cliquez sur **Utiliser la base de données**).
5. **Optionnel — Importez les paramètres du navigateur** : Cliquez sur **Fichier → Importer les paramètres du navigateur** et choisissez `racecoordinator_settings.json`.
6. **Vérifiez le matériel** : Dans **Préparation de course → Pistes**, vérifiez le **Port COM** de votre interface (souvent différent sur un nouvel ordinateur).

---

## Exporter les résultats de course (CSV, Excel, PDF) {: #exporting-results }

Pendant ou après une course, ouvrez **Fichier → Exporter** sur l'écran de course pour choisir **Exporter en CSV**, **Exporter vers Excel** (personnalisable dans **Édition → Personnaliser l'UI**, voir [Personnalisation de l'Exportation XLS](custom-xls-export.fr.md)) ou **Exporter en PDF**. Pour les courses passées, passez par **Affichage → Historique des courses**.
