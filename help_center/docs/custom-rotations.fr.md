# Ensembles de Rotations Personnalisées

## Aperçu {: #overview }

L'**Éditeur d'Ensembles de Rotations Personnalisées** vous permet de concevoir, modifier et organiser des schémas de rotation de manches sur mesure pour votre circuit. Alors que Race Coordinator 2 propose des rotations algorithmiques standard telles que **Round Robin**, **Round Robin Européen**, **Manche Unique** et **Courses Step Up**, les ensembles de rotations personnalisées offrent aux directeurs de course un contrôle manuel intégral, voie par voie, sur la planification des pilotes, l'ordre des manches et l'attribution des voies.

Un **Actif d'Ensemble de Rotations Personnalisées** représente une collection (ou un ensemble) de configurations de rotation individuelles spécifiquement adaptées au nombre de voies physiques d'un circuit (par exemple 2, 4, 6 ou 8 voies). Au sein d'un même actif d'ensemble de rotations personnalisées, vous pouvez définir plusieurs modèles de rotation optimisés pour différents nombres de participants.

Les ensembles de rotations personnalisées sont idéaux pour :

- **Configurations de Circuits Particulières :** Pistes avec des caractéristiques de voie spécifiques, des configurations à handicap ou des exigences de voie des stands.
- **Formats de Club et Règles Locales :** Calendriers de rotation traditionnels de clubs où certains appariements de pilotes ou certaines séquences de voies doivent être scrupuleusement respectés.
- **Séquences d'Étapes et de Relais Fixes :** Courses d'exhibition spéciales, derbys ou formats d'équipe où les séquences algorithmiques Round Robin ne correspondent pas au règlement de l'épreuve.

---

## Fonctionnement des Ensembles de Rotations Personnalisées {: #how-custom-rotations-work }

### Capacité Maximale de Pilotes par Rotation {: #maximum-driver-capacity }

Un actif d'ensemble de rotations personnalisées ne définit pas un calendrier statique unique ; il contient un **ensemble de rotations**, où **chaque rotation spécifie une rotation pour un nombre maximal de pilotes** (`numDrivers`).

Au sein de chaque rotation :

- **Têtes de Série Virtuelles :** Les pilotes sont identifiés par des numéros de tête de série : `Pilote 1`, `Pilote 2`, ... jusqu'à `Pilote N` (où `N` est la capacité maximale de pilotes de la rotation).
- **Attributions de Voies :** Pour chaque manche, chaque voie physique se voit attribuer une tête de série virtuelle spécifique (par exemple Voie 1 : Pilote 1, Voie 2 : Pilote 2), ou reste vide/non attribuée.
- **Placement des Participants :** Au début d'une course, les pilotes inscrits sont affectés aux têtes de série 1 à $M$ selon leur ordre de qualification dans la course (ou un tirage au sort).

Par exemple, un actif « Sprint de Club 4 Voies » peut contenir :

- Une **Rotation à 4 Pilotes :** Un calendrier de 4 manches où 4 pilotes courent chacun une fois sur chacune des 4 voies.
- Une **Rotation à 5 Pilotes :** Un calendrier de 5 manches où 5 pilotes tournent sur les 4 voies, un pilote étant au repos lors de chaque manche.
- Une **Rotation à 6 Pilotes :** Un calendrier de 6 manches assurant un temps de piste équilibré.
- Une **Rotation à 8 Pilotes :** Un calendrier de 8 manches adapté aux pelotons plus nombreux.

---

### Algorithme de Sélection de Rotation {: #rotation-selection-algorithm }

Lorsqu'une course configurée avec un format de rotation personnalisée démarre (ou lors de la génération de l'aperçu en direct des manches dans l'éditeur de course), Race Coordinator 2 détermine automatiquement quelle rotation de l'actif utiliser.

Le système compte le nombre de pilotes actifs et participants (`driverCount`) et sélectionne la rotation optimale selon une **stratégie de priorisation stricte à trois niveaux** :

#### 1. Niveau 1 : Correspondance Exacte {: #selection-tier-1 }
Le système recherche d'abord une rotation dont le nombre maximal de pilotes configuré (`numDrivers`) **correspond exactement** au nombre de pilotes actifs (`numDrivers == driverCount`).

- **Résultat :** La rotation exacte est sélectionnée.
- **Mappage des Voies :** Chaque pilote participant correspond 1:1 à sa tête de série virtuelle (le Pilote 1 court en tant que Tête de série 1, le Pilote 2 en tant que Tête de série 2, etc.). Il n'y a aucune voie vide, sauf si la rotation a été explicitement conçue avec des voies inoccupées.

#### 2. Niveau 2 : La Plus Proche au-dessus (Plus Petite Rotation Supérieure au Nombre de Pilotes) {: #selection-tier-2 }
Si aucune rotation ne correspond au nombre exact de pilotes, le système recherche toutes les rotations de l'ensemble dont la capacité est **supérieure** au nombre de pilotes actifs (`numDrivers > driverCount`). Parmi celles-ci, il sélectionne la rotation ayant la **plus petite différence** :

$$\min(\text{numDrivers} - \text{driverCount})$$

- **Résultat :** La rotation supérieure la plus proche est sélectionnée pour garantir que tous les pilotes participants puissent courir.
- **Gestion des Voies Vides :** Comme il y a moins de pilotes présents que prévu lors de la conception de la rotation, tout créneau de voie attribué à une tête de série virtuelle supérieure au nombre de pilotes actifs (`Tête de série > driverCount`) est automatiquement pourvu d'un **emplacement de pilote vide** (`Driver.EMPTY_DRIVER`). Cette voie restera inoccupée pour cette manche, tandis que tous les pilotes participants courront à leurs positions prévues.

#### 3. Niveau 3 : La Plus Proche au-dessous (Plus Grande Rotation Inférieure au Nombre de Pilotes) {: #selection-tier-3 }
Si le nombre de pilotes actifs dépasse la capacité maximale de **toutes** les rotations définies dans l'ensemble (par exemple si 9 pilotes s'inscrivent alors que la plus grande rotation de l'actif n'en accueille que 8), le système utilise la rotation ayant la **plus grande capacité inférieure au nombre de pilotes actifs** :

$$\min(\text{driverCount} - \text{numDrivers})$$

- **Résultat :** La rotation inférieure la plus proche est sélectionnée.
- **Limite de Capacité :** Seuls les pilotes dont la tête de série entre dans la capacité de la rotation choisie (Pilotes 1 à `numDrivers`) seront programmés dans les manches. Les pilotes ayant un indice de tête de série supérieur à `numDrivers` ne recevront aucune affectation de manche.

!!! tip "Conseil de Conception : Couvrez Toutes les Tailles de Peloton"
    Pour vous assurer que tous les pilotes courent sans participants non programmés ni voies vides imprévues, créez une rotation pour chaque taille de peloton attendue (par exemple 4, 5, 6, 7 et 8 pilotes) au sein du même actif d'ensemble de rotations personnalisées.

---

### Exemples Pratiques de Sélection {: #selection-examples }

Supposons que votre actif contienne trois rotations définies : **4 Pilotes**, **6 Pilotes** et **8 Pilotes**. Le tableau ci-dessous illustre la rotation choisie par Race Coordinator 2 selon le nombre d'inscrits :

| Pilotes Inscrits | Disponibles dans l'Ensemble | Rotation Sélectionnée | Règle de Sélection | Comportement en Piste et Voies Vides |
| :---: | :---: | :---: | :---: | :--- |
| **4 Pilotes** | 4, 6, 8 | **Rotation 4 Pilotes** | **Niveau 1 (Correspondance Exacte)** | Ajustement parfait. Toutes les voies occupées ; les 4 pilotes courent. |
| **5 Pilotes** | 4, 6, 8 | **Rotation 6 Pilotes** | **Niveau 2 (Plus Proche au-dessus)** | Les créneaux de tête de série 6 sont vides. Les pilotes 1 à 5 courent. |
| **6 Pilotes** | 4, 6, 8 | **Rotation 6 Pilotes** | **Niveau 1 (Correspondance Exacte)** | Ajustement parfait. Toutes les voies occupées ; les 6 pilotes courent. |
| **7 Pilotes** | 4, 6, 8 | **Rotation 8 Pilotes** | **Niveau 2 (Plus Proche au-dessus)** | Les créneaux de tête de série 8 sont vides. Les pilotes 1 à 7 courent. |
| **8 Pilotes** | 4, 6, 8 | **Rotation 8 Pilotes** | **Niveau 1 (Correspondance Exacte)** | Ajustement parfait. Toutes les voies occupées ; les 8 pilotes courent. |
| **9 Pilotes** | 4, 6, 8 | **Rotation 8 Pilotes** | **Niveau 3 (Plus Proche au-dessous)** | Les pilotes 1 à 8 courent. Le pilote 9 n'est pas programmé. |

---

## Création d'un Ensemble de Rotations Personnalisées {: #creating-custom-rotations }

Pour ouvrir l'Éditeur de rotations personnalisées et créer un ensemble de rotations :

1. Ouvrez **Configuration de course → Rotations personnalisées** depuis le menu principal (ou dans l'[Éditeur de Course](race-editor.md), sélectionnez **Ensemble de rotations personnalisées** et cliquez sur le **crayon** pour modifier un ensemble compatible ou sur **`+`** pour en créer un préconfiguré pour ce circuit).
2. Cliquez sur **`+`** dans la barre d'outils supérieure pour créer un nouvel ensemble (ou sur **Nouvel ensemble de rotations** s'il n'en existe aucun). Un ensemble neuf s'ouvre en mode **Édition** ; les ensembles enregistrés s'ouvrent en mode **Consultation** jusqu'à ce que vous cliquiez sur le **crayon** (`edit`) ou appuyiez sur `Ctrl+E`.
3. Saisissez un **Nom de l'ensemble** unique en haut à gauche.
4. Sous **Configuration → Circuit et groupes**, choisissez le **Circuit** dont le nombre de voies s'applique à toutes les rotations de l'ensemble.
5. Sous **Rotations**, cliquez sur **+ Rotation** en bas de la liste (ou sur la carte vide) pour ajouter votre première rotation (voir [Ajout de Rotations à l'Ensemble](#adding-rotations)). Les modifications sont enregistrées automatiquement avec Annuler/Rétablir (`Ctrl+Z` / `Ctrl+Y`).

### S'y retrouver {: #section-menu }

L'Éditeur de rotations personnalisées reprend la disposition standard à deux colonnes :

- **À gauche :** le **Nom de l'ensemble** et le plan repliable **Sections** (**Circuit et groupes**, plus **Général**, **Liste des manches** et **Résumé** pour chaque rotation). Le défilement à droite met automatiquement à jour la section active. Un champ de recherche permet de filtrer le plan et `«` / `»` replie le panneau gauche.
- **À droite :** les cartes défilantes organisées en **Configuration** (**Circuit et groupes** avec le sélecteur de **Circuit** et le tableau **Tailles de plateau**) et **Rotations** (une carte dépliable par nombre de pilotes, divisée en **Général**, **Liste des manches** et **Résumé**). La barre d'outils offre le **Zoom** (`50%`–`150%`), **Tout développer/réduire** et **Trier les rotations** (`swap_vert`). Même en mode **Consultation**, vous pouvez déplier les cartes, filtrer par groupe ou palier, replier les lignes au repos, surligner des pilotes et utiliser **Exporter la rotation** ou **Exporter** dans la barre d'outils.

---

## Conception des Manches et des Voies {: #designing-heats }

### Ajout de Rotations à l'Ensemble {: #adding-rotations }

Chaque rotation possède sa propre carte dépliable (nommée d'après son nombre de pilotes, ex. **4 pilotes** ou **6 pilotes**) divisée en trois sous-cartes : **Général**, **Liste des manches** et **Résumé**.

1. Cliquez sur **+ Rotation** en bas de la section **Rotations** (sous la dernière carte). La nouvelle rotation s'ajoute en bas avec une manche vide et prend le prochain nombre de pilotes disponible au-dessus de la précédente (`numDrivers + 1`).
2. Dans **Général**, réglez **Pilotes**, saisissez éventuellement une **Description** (par ex. `EURO D18 G3-666 X>1`, `Format Sprint` ou `Exhibition`) et définissez le nombre de positions **Step-Up**. Si deux rotations partagent le même nombre de pilotes, les deux affichent un badge et une alerte d'erreur.
3. Choisissez un modèle de rotation standard (**Round Robin**, **Round Robin Amical**, **Round Robin Européen**, **Manche Unique**, **Manche Unique (Solo)** ou **Manche Unique (Solo Toutes Voies)**) dans **Général** puis cliquez sur **Remplir** pour générer automatiquement les manches pour ce nombre de pilotes et de voies.
4. **Général** propose aussi le bouton **Exporter la rotation** pour exporter uniquement cette rotation.

### Ajout et Réorganisation des Manches {: #adding-heats }

La carte **Liste des manches** comporte une ligne par manche et une colonne par voie dans sa couleur. Les pilotes qui ne courent pas une manche figurent dans la ligne **Au repos** sous ses voies.

- **Ajouter une manche :** cliquez sur **+ Manche** en bas de la **Liste des manches**.
- **Libellé de la manche :** chaque ligne affiche **Manche k**, son groupe et son palier (si des frontières existent).
- **Réorganiser les manches :** faites glisser une ligne par sa poignée (`drag_indicator`) à droite.
- **Supprimer une manche :** cliquez sur la corbeille (`delete`) en fin de ligne.

### Attribution des Pilotes aux Voies {: #assigning-drivers }

En mode **Édition**, chaque case de voie est directement interactive :

- **Affecter ou vider une voie (Sélecteur de voie) :** cliquez sur une voie vide ou sur la flèche (`▾`) d'une voie occupée pour ouvrir le sélecteur contextuel. Choisissez un pilote dans **Disponibles** (triés par plus petit nombre de manches), cliquez sur **Voie vide** pour vider la case ou choisissez un emplacement **Step-Up** (`Montée 1`, `Montée 2`, etc.).
- **Échanger des pilotes entre voies :** faites glisser une voie occupée sur une autre voie de la même manche — ou d'une autre manche — pour échanger les deux pilotes.
- **Mise en évidence :** cliquez sur la pastille d'un pilote sur une voie (ou dans **Au repos** ou **Résumé**) pour le mettre en surbrillance sur toutes les manches en mode Consultation comme Édition. Plusieurs pilotes peuvent être surlignés simultanément avec des couleurs distinctes.

### Affectation des Groupes {: #group-assignments }

En mode Édition, chaque ligne de manche comporte un champ numérique **Groupe** sous le titre de la manche, à gauche :

- Attribuez des manches à différents numéros de groupe (par exemple `1`, `2`) lors de courses par groupes.
- Les pilotes de groupes distincts courent indépendamment, et les classements peuvent être séparés par groupe dans la configuration de course.
- Si la rotation utilise plusieurs groupes ou paliers, des filtres en haut de la **Liste des manches** permettent d'afficher un groupe ou un palier à la fois et d'afficher/masquer les séparateurs.
- Affecter un même numéro de pilote à des manches de plusieurs groupes affiche un avertissement sur ces manches et un badge d'erreur sur la rotation.

### Résumé : Équilibre des voies et repos entre les manches {: #lane-equality-validation }

La sous-carte **Résumé** contrôle l'équité de chaque rotation en temps réel :

- **Badge d'en-tête :** l'en-tête affiche une coche verte si chaque pilote court autant sur chaque voie, un avertissement orange sinon, ou une icône rouge en cas d'erreur de validation (nombre de pilotes en double ou pilote de montée au Palier 1).
- **Équilibre des pistes :** indique combien de fois chaque pilote court sur chaque voie (vert = part égale, orange = trop peu, rouge = trop).
- **Repos entre les manches :** affiche une bande par pilote sur l'ensemble des manches pour repérer les enchaînements ou attentes excessives.

### Tailles de plateau {: #field-sizes }

Le tableau **Tailles de plateau** sous **Configuration → Circuit et groupes** indique quelle rotation sera utilisée selon le nombre de participants :

- **exact :** l'ensemble dispose d'une rotation pour ce nombre exact de pilotes.
- **k vide(s) :** la rotation supérieure la plus proche est utilisée avec `k` places laissées vides.
- **k ne courent pas :** seules des rotations plus petites existent ; la plus proche est utilisée et `k` pilotes ne courent pas.

### Tri et Organisation des Rotations {: #sorting-rotations }

- **Trier les rotations :** cliquez sur **Trier les rotations par nombre de pilotes** (`swap_vert`) dans la barre d'outils supérieure pour classer les cartes par nombre croissant de pilotes.

---

## Courses Step Up & Paliers de Progression {: #step-up-races }

Race Coordinator 2 prend pleinement en charge les **courses Step Up** (également appelées courses à échelle, progression par finales ou bump-up) au sein des ensembles de rotations personnalisées. Dans un format step up, l'événement est divisé en plusieurs paliers ou tours ascendants—tels que **Finale D $\rightarrow$ Finale C $\rightarrow$ Finale B $\rightarrow$ Finale A**. Les concurrents les moins bien classés s'affrontent lors des premiers paliers, et les meilleurs pilotes sont promus ("Step Up") vers les paliers suivants pour y défier les têtes de série directement qualifiées dans ces niveaux supérieurs.

### Positions d'accession (Step-Up) {: #step-up-driver-pool }

Dans la sous-carte **Général** de chaque rotation, le réglage **Step-Up** fixe le nombre de positions qualificatives (`Montée 1`, `Montée 2`, etc.) affichées dans la section **Step-Up** du sélecteur de voie :

- **Configurer le nombre :** réglez **Step-Up** de `1` à `99` (par défaut l'indice maximal utilisé dans l'ensemble, ou `2`).
- **Affectation aux voies :** dans une manche du Palier 2 ou supérieur, cliquez sur une voie vide ou sur la flèche (`▾`) et choisissez un emplacement **Step-Up** (`↑ Step-Up 1`, `↑ Step-Up 2`, etc.). En course, ces places sont remplies automatiquement par les pilotes qualifiés du palier précédent.

### Frontières de Montée et Paliers {: #step-up-boundaries }

La progression entre les niveaux est encadrée par des **Frontières de Montée** :

- **Terminer un palier :** survolez l'espace entre deux manches et cliquez sur **+ terminer le palier ici**. Une ligne violette apparaît, par exemple *« Le palier 1 se termine ici · les meilleurs montent au palier 2 »*. La manche au-dessus est la dernière de ce palier.
- **Retirer une frontière :** cliquez sur **Retirer** dans la ligne violette.
- **Calcul automatique des paliers :** chaque manche après une frontière dans ce groupe passe au palier suivant (Palier 1, puis **Palier 2**, **Palier 3**, etc.). Le palier figure dans le libellé de chaque manche (`Palier N`), et la barre de filtre permet d'afficher un palier à la fois.
- **Promotion Dynamique le Jour de la Course :** Dès que la manche frontière se termine lors de la journée de course, le moteur calcule le classement cumulé du palier et place instantanément les pilotes les mieux classés sur les positions `Montée 1`, `Montée 2`, etc. du palier suivant.

### Nombre Variable de Montées par Palier {: #variable-step-ups }

Contrairement aux courses step up algorithmiques standard qui imposent un nombre fixe et uniforme de montées à chaque niveau (par exemple, 2 pilotes promus à chaque étape), les ensembles de rotations personnalisées autorisent des **montées variables par palier** :

- **Schémas de Progression Personnalisés :** Vous pouvez déterminer des quotas de montée distincts pour chaque palier. Par exemple :
  - **Palier 1 (Finale D) :** Les 2 meilleurs pilotes montent au Palier 2 (`Montée 1` et `Montée 2`).
  - **Palier 2 (Finale C) :** Les 3 meilleurs pilotes montent au Palier 3 (`Montée 1`, `Montée 2` et `Montée 3`).
  - **Palier 3 (Finale B) :** Seul le 1 meilleur pilote monte en Finale A (`Montée 1`).
- Le moteur de course examine les jetons de montée assignés dans chaque palier et qualifie avec exactitude le nombre de pilotes requis.

### Règles et Validation des Montées {: #step-up-validation }

L'éditeur applique des règles de contrôle fondamentales :

- **Aucun Pilote de Montée au Palier 1 :** Le Palier 1 est la manche inaugurale où tous les concurrents doivent être des pilotes réguliers inscrits. Assigner un pilote de montée au Palier 1 est interdit puisqu'aucun tour préalable n'existe pour générer des qualifiés. L'éditeur affiche une icône d'avertissement (`warning`) précisant *"Le palier 1 ne peut pas contenir de pilotes de montée."*, et le serveur refusera l'enregistrement de configurations non conformes au palier 1.
- **Groupes Indépendants :** Lorsque plusieurs groupes sont configurés (par exemple Groupe 1 et Groupe 2), les échelles de progression et les montées sont calculées de façon totalement indépendante au sein de chaque groupe.
- **Protection de l'Ordre Séquentiel :** Les courses step up requièrent un déroulement chronologique rigoureux afin d'établir les qualifiés avant d'engager le palier suivant. De ce fait, les options telles que **Tours de Manches Complets** ($> 1$) et **Inverser les Manches** sont automatiquement désactivées pour les courses comportant des montées afin de préserver la hiérarchie.

---

## Importation et Exportation de Rotations {: #importing-exporting }

Vous pouvez partager des rotations entre différents systèmes ou les archiver :

- **Exporter l'Actif Complet :** Cliquez sur le bouton **Exporter** dans la barre d'outils supérieure pour télécharger l'ensemble de l'actif d'ensemble de rotations personnalisées au format `.json`.
- **Exporter une Rotation Individuelle :** cliquez sur **Exporter la rotation** dans la carte **Général** de la rotation pour exporter uniquement cette rotation.
- **Importer des Rotations :** Cliquez sur **Importer** pour charger des fichiers `.json` ou d'anciens fichiers Race Coordinator (`.txt` au format RC1) dans votre actif. La description de la rotation reprend automatiquement par défaut le nom du fichier importé.

---

## Utilisation des Ensembles de Rotations Personnalisées en Course {: #using-in-races }

Une fois votre actif d'ensemble de rotations personnalisées enregistré :

1. Ouvrez l'[Éditeur de Course](race-editor.md).
2. Dans **Configuration de Course** (ou **Manches**), réglez le **Type de rotation des manches** sur **Ensemble de rotations personnalisées**.
3. Sélectionnez un ensemble compatible dans **Ensemble de rotations personnalisées** (filtré selon le nombre de voies du circuit). Cliquez sur le **crayon (`edit`)** pour l'ouvrir dans l'éditeur, ou sur **`+`** si aucun ensemble ne correspond encore au nombre de voies.
4. Ajustez les paramètres de course selon vos besoins :
   - **Tours de Manches Complets :** Répète la séquence complète de rotation personnalisée $N$ fois (désactivé si des montées sont présentes).
   - **Inverser les Manches :** Inverse l'ordre des manches pour courir la séquence à l'envers (désactivé si des montées sont présentes).
   - **Groupes :** Comme votre ensemble de rotations personnalisées définit déjà les pilotes, voies vides, ordre des manches et numéros de groupe, **Nombre Max de Groupes**, **Équilibrer les Têtes de Série**, **Autoriser les Voies Vides**, **Forcer Multiple du Max** et **Entrelacer les Heats de Groupe** sont désactivés. Vous pouvez toujours activer ou désactiver **Activer les Groupes** (si désactivé, les groupes de la rotation sont ignorés) et régler **Min. Avancement** et **Noms des groupes**.
5. **Intégration Step Up :** Si votre rotation personnalisée comporte des frontières et des pilotes de montée, Race Coordinator 2 gère automatiquement la promotion des pilotes tout au long de la compétition. Dans l'**Aperçu des Manches en Direct**, les paliers initiaux affichent les pilotes assignés tandis que les paliers supérieurs présentent des jetons d'attente qui se complèteront le jour de la course.
6. Utilisez le curseur d'**Aperçu du Nombre de Pilotes** et examinez l'**Aperçu des Manches en Direct** dans le panneau de droite pour vérifier les affectations avant le jour de course.
