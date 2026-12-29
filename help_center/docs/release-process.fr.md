# Versions, Canaux et Mises à Jour

Race Coordinator 2 (RC2) applique des définitions strictes pour ses versions afin d'indiquer clairement leur niveau de stabilité et de nouveauté. Ce guide explique ce que signifient les versions **Alpha**, **Bêta** et **Officielles**, le fonctionnement des mises à jour et des rétrogradations (downgrades), ainsi que nos recommandations.

---

## Cycle de Vie et Niveaux de Stabilité {: #release-lifecycle }

Toute modification dans Race Coordinator 2 suit ce parcours :

```text
Versions Alpha (développement actif / builds quotidiens)
   └─► Versions Bêta (fonctionnalités figées, correctifs uniquement)
          └─► Versions Officielles (prêtes pour la production, correctifs sûrs uniquement)
```

### 🔵 Versions Alpha (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
Toutes les modifications de code commencent en **Alpha**.
- **Contenu** : Les toutes dernières nouveautés et un aperçu des fonctionnalités à venir ; elles peuvent évoluer rapidement.
- **Stabilité** : Bien que nous fassions tout pour garder l'Alpha utilisable, des régressions ou des fonctions partiellement achevées peuvent survenir.
- **Public visé** : Passionnés, contributeurs ou essais hors soirées de course importantes.

### 🟡 Versions Bêta (`vX.Y.Z-beta.N`)
Une fois qu'une version Alpha contient toutes les fonctionnalités prévues et semble stable, elle est promue en **Bêta** (par exemple `v1.2.0-beta.1`).
- **Contenu** : Candidates complètes sur le plan fonctionnel. Nous évitons d'ajouter de nouvelles fonctionnalités en Bêta : seuls des correctifs de bogues y sont intégrés afin de renforcer la stabilité.
- **Durée de la phase Bêta** : Variable selon l'utilisation et les retours de la communauté.

### 🟢 Versions Officielles / Production (`vX.Y.Z` et correctifs `vX.Y.Z+1`)
Lorsqu'une Bêta est publiée depuis un certain temps sans que des problèmes soient signalés, elle devient une version **Officielle** (Production), par exemple `v1.1.0`.
- **Contenu** : Version validée et recommandée pour les clubs et courses officielles.
- **Correctifs (`v1.1.0` → `v1.1.1` → `v1.1.2`)** : Les versions Officielles ne reçoivent que des correctifs simples et sûrs qui ne risquent pas de les déstabiliser.
- **Correctifs risqués** : Les correctifs délicats vont dans la **Bêta** active (ou en **Alpha**) plutôt que de mettre en danger la version Officielle.

---

## Numéros de Version et Vérification {: #version-numbers }

| Format | Signification | Exemple |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Version Officielle (`MAJEURE.MINEURE.CORRECTIF`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Préversion Bêta pour `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Build Alpha quotidien automatique | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Build Alpha manuel depuis un commit | `v1.2.0-alpha.a1b2c3d` |

### Connaître votre version
- **Aide → À propos** : Affiche la **Version du client** et la **Version du serveur**.
- **Écran de démarrage / connexion** : Affiche ces deux versions au lancement.

> [!IMPORTANT]
> Indiquez toujours votre version exacte de RC2 (ex. `v1.1.0` ou `v1.2.0-beta.1`) lorsque vous posez une question ou utilisez **Aide → Signaler un bogue**.

---

## Canaux de Mise à Jour {: #release-channels }

Sur l'écran **Configuration de course**, ouvrez **Paramètres → Mises à jour automatiques** (accès Administrateur requis) pour choisir votre canal ou cliquer sur **Rechercher des mises à jour** :

- **Versions de production** : Uniquement les versions **Officielles** (`vX.Y.Z`).
- **Versions Bêta** : Versions **Bêta** et **Officielles**.
- **Builds Alpha quotidiens** : Builds **Alpha** quotidiens et manuels.
- **Désactivé** : Désactive la vérification automatique en arrière-plan (la vérification manuelle vérifie les **Versions de production**).

---

## Mettre à Niveau et Rétrograder (Downgrade) {: #upgrading-and-downgrading }

### Mettre à niveau (vers une version plus récente)
Passer à une version supérieure (ex. `v1.1.0` → `v1.2.0`) fonctionne directement et conserve votre base SQLite (`racecoordinator.db`), vos pistes, pilotes, courses, saisons, mises en page, ressources et historiques.

### Rétrograder (revenir à une version antérieure)
Contrairement à Race Coordinator 1 (RC1), **RC2 prend en charge le retour à une version antérieure** (par exemple revenir d'une Alpha/Bêta `v1.2.0` vers `v1.1.0` Officielle). Toutefois, les configurations modifiées dans une version plus récente peuvent contenir des fonctions absentes de l'ancienne version :

1. **Confirmation de rétrogradation** : Le programme de mise à jour vous avertit avant l'installation que certaines fonctions risquent d'être inaccessibles.
2. **Lecture seule (Version rétrogradée) (badge `lock`)** : Si une course utilise des fonctions essentielles d'une version plus récente, RC2 la verrouille en **Lecture seule** et désactive l'édition, **Démarrer la course** et **Course démo** afin de protéger vos réglages.
   - Cliquez sur **Dupliquer pour lancer** (`content_copy`) sur **Configuration de course** (ou dupliquez la course dans l'**Éditeur de course**) pour créer une copie modifiable et exécutable avec des réglages compatibles, tout en conservant l'originale pour votre prochaine mise à niveau.
3. **Paramètres ignorés (`warning_amber`)** : Si seules des options secondaires sont inconnues, la course reste jouable et RC2 préserve ces champs lorsque vous enregistrez d'autres modifications.

> [!WARNING]
> Évitez de basculer fréquemment entre versions majeures ou mineures. Exportez toujours une sauvegarde complète de la base de données (**Paramètres → Bases de données → Exporter la base de données**, `.zip`) avant une mise à jour majeure ou une rétrogradation.

---

## Recommandations & Tests Communautaires {: #recommendations }

- **Ne mettez jamais à jour juste avant une course sans temps de test** : Mettez à jour uniquement lorsque vous avez le temps de vérifier votre piste, vos capteurs et vos formats, ou pour obtenir un correctif/une fonction précise. Faites un essai rapide avec **Course démo** ou quelques tours de test.
- **L'importance des tests de l'Alpha à l'Officielle** : RC2 s'appuie sur la communauté pour tester de l'**Alpha** à la **Bêta** puis à l'**Officielle**. Si tout le monde attend l'Officielle, seul le temps déclenche la sortie, et les bogues ne sont découverts qu'après coup.
- **Signalez les bogues avec votre version** : Utilisez **Aide → Signaler un bogue** (avec les journaux anonymisés joints) ou [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues). Les correctifs de bogues sont généralement prioritaires sur les nouvelles fonctionnalités, quel que soit le canal.
