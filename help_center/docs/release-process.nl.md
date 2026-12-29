# Releases, Kanalen & Upgrades

Race Coordinator 2 (RC2) hanteert strikte definities voor zijn releases, zodat u precies weet hoe recent de wijzigingen zijn en hoe uitgebreid een versie is getest. Deze gids legt uit wat **Alpha-**, **Beta-** en **Officiële releases** betekenen, hoe upgraden en downgraden werkt en welke aanbevelingen gelden.

---

## Releasecyclus & Stabiliteitsniveaus {: #release-lifecycle }

Elke wijziging in Race Coordinator 2 doorloopt drie fasen:

```text
Alpha-builds (dagelijkse / actieve ontwikkeling)
   └─► Beta-releases (functiecompleet, alleen bugfixes)
          └─► Officiële releases (productieklaar, alleen veilige patches)
```

### 🔵 Alpha-builds (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
Alle nieuwe codewijzigingen beginnen in een **Alpha**-build.
- **Inhoud**: De nieuwste functies en een voorproefje van wat eraan komt; kan van dag tot dag sterk veranderen.
- **Stabiliteit**: Hoewel we ons best doen om Alpha bruikbaar te houden, kunnen regressies of half voltooide functies voorkomen.
- **Voor wie**: Enthousiastelingen en testers buiten belangrijke clubavonden om.

### 🟡 Beta-releases (`vX.Y.Z-beta.N`)
Zodra een Alpha-cyclus alle geplande functies bevat en stabiel oogt, wordt deze gepromoveerd naar **Beta** (bijv. `v1.2.0-beta.1`).
- **Inhoud**: Functiecomplete kandidaten voor de volgende officiële release. Er worden bewust geen nieuwe functies toegevoegd—alleen bugfixes om elke Beta stabieler te maken.
- **Duur**: Er is geen vaste termijn; promotie naar Officieel hangt af van gebruik en meldingen uit de community.

### 🟢 Officiële / Productiereleases (`vX.Y.Z` en patches `vX.Y.Z+1`)
Als een Beta langere tijd zonder nieuwe problemen is gebruikt, wordt deze gepromoveerd naar een **Officiële** (Productie-)release (bijv. `v1.1.0`).
- **Inhoud**: Volledig geteste versies, aanbevolen voor clubs en officiële wedstrijden.
- **Patchreleases (`v1.1.0` → `v1.1.1` → `v1.1.2`)**: Krijgen alleen veilige bugfixes met laag risico die de release niet destabiliseren.
- **Risicovollere fixes**: Grotere of riskantere fixes gaan naar een actieve **Beta** (of **Alpha**) in plaats van de officiële release in gevaar te brengen.

---

## Versienummers & Huidige Versie Controleren {: #version-numbers }

| Formaat | Betekenis | Voorbeeld |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Officiële productierelease (`MAJOR.MINOR.PATCH`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Beta-preview voor `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Automatische dagelijkse Alpha-build | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Handmatige Alpha-build van een commit | `v1.2.0-alpha.a1b2c3d` |

### Uw versie controleren
- **Help → Over** (**Help → About**): Toont zowel de **Client-versie** als de **Server-versie**.
- **Opstart-/verbindingsscherm**: Toont beide versies tijdens het verbinden.

> [!IMPORTANT]
> Vermeld altijd uw exacte RC2-versie (bijv. `v1.1.0` of `v1.2.0-beta.1`) bij vragen of bij het melden van een fout via **Help → Een bug melden**.

---

## Updatekanalen & Automatische Updates {: #release-channels }

Open op **Wedstrijdvoorbereiding** **Instellingen → Automatische updates** (beheerderstoegang vereist) om uw kanaal te kiezen of te klikken op **Controleren op updates**:

- **Productiereleases**: Zoekt alleen naar **Officiële** releases (`vX.Y.Z`).
- **Beta-releases**: Zoekt naar **Beta**-previews en **Officiële** releases.
- **Dagelijkse Alpha-builds**: Zoekt naar dagelijkse en handmatige **Alpha**-builds.
- **Uitgeschakeld**: Schakelt automatische achtergrondcontroles uit (handmatig **Controleren op updates** controleert nog wel **Productiereleases**).

---

## Upgraden & Downgraden {: #upgrading-and-downgrading }

### Upgraden (naar een nieuwere versie)
Upgraden (bijv. `v1.1.0` → `v1.2.0`) wordt altijd ondersteund en behoudt uw SQLite-database (`racecoordinator.db`), banen, coureurs, races, seizoenen, lay-outs, assets en racegeschiedenis.

### Downgraden (terug naar een oudere versie)
In tegenstelling tot Race Coordinator 1 (RC1) ondersteunt **RC2 downgraden** (bijv. terug van `v1.2.0` Alpha/Beta naar `v1.1.0` Officieel). Configuraties uit een nieuwere versie kunnen echter functies gebruiken die niet in de oudere versie bestaan:

1. **Downgrade-bevestiging**: De updater waarschuwt vooraf dat functies ontoegankelijk kunnen worden.
2. **Alleen-lezen (Gedowngrade versie) (`lock`-badge)**: Gebruikt een race kernfuncties uit een nieuwere versie, dan vergrendelt RC2 de race als **Alleen-lezen** en schakelt bewerken, **Race starten** en **Demorace** uit om uw instellingen te beschermen.
   - Klik op **Dupliceren om uit te voeren** (`content_copy`) op **Wedstrijdvoorbereiding** (of dupliceer de race in de **Race-editor**) voor een bewerkbare kopie met terugvalinstellingen. Het origineel blijft behouden voor wanneer u weer upgradet.
3. **Instellingen genegeerd (`warning_amber`-badge)**: Bij alleen optionele nieuwe instellingen kan de race gewoon starten en bewaart RC2 de onbekende velden als u andere wijzigingen opslaat.

> [!WARNING]
> Regelmatig heen en weer schakelen tussen hoofd- of subversies wordt afgeraden. Maak vóór grote upgrades of elke downgrade altijd eerst een volledige databaseback-up (**Instellingen → Databases → Database exporteren**, `.zip`).

---

## Aanbevelingen & Communitytests {: #recommendations }

- **Update nooit vlak voor een raceavond zonder testtijd**: Werk alleen bij als u tijd hebt om hardware, sensoren en raceformats te testen—of wanneer u een specifieke fix/functie nodig hebt. Test na een update even met **Demorace** of oefenronden.
- **Waarom testen van Alpha → Beta → Officieel belangrijk is**: Als iedereen op Officiële releases blijft, bepaalt alleen verstreken tijd wanneer een release uitkomt en worden bugs pas na de officiële release ontdekt.
- **Meld bugs met uw versienummer**: Gebruik **Help → Een bug melden** (met geanonimiseerde diagnoselogs) of [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues). Bugfixes krijgen doorgaans voorrang op nieuwe functies in elk kanaal.
