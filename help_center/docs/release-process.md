# Releases, Channels & Upgrades

Race Coordinator 2 (RC2) uses intentional, structured release tiers so you always know how recent the code in a build is and how thoroughly it has been tested. This guide explains what **Alpha**, **Beta**, and **Official** releases mean, how upgrading and downgrading work, and best practices for keeping your track computer reliable.

---

## Release Lifecycle & Stability Tiers {: #release-lifecycle }

Every change in Race Coordinator 2 follows a progression from active development through community testing to long-term stability:

```text
Alpha Builds (daily / active development)
   └─► Beta Releases (feature-complete, bug fixes only)
          └─► Official Releases (production-ready, safe patch fixes only)
```

### 🔵 Alpha Builds (`vX.Y.Z-alpha.YYYYMMDD` / `vX.Y.Z-alpha.<hash>`)
All new code changes start in an **Alpha** build.
- **What's inside**: The latest features, early previews of upcoming work, and active refactoring.
- **Stability**: Alpha builds can change significantly from day to day. While every effort is made to keep Alpha usable, regressions and partially working features can happen.
- **Who should use it**: Enthusiasts, contributors, or racers testing upcoming capabilities on a non-critical setup.

### 🟡 Beta Releases (`vX.Y.Z-beta.N`)
Once an Alpha cycle has all planned features and those features appear stable, it is promoted to a **Beta** release (for example, `v1.2.0-beta.1`).
- **What's inside**: Feature-complete candidates for the next Official release. New features are intentionally held out of Beta—only bug fixes are applied so each Beta build becomes progressively more stable.
- **How long it stays in Beta**: There is no fixed calendar timer. Promotion to Official depends on how long the Beta has been out and whether the community is actively racing with it and reporting issues (or confirming it is solid).

### 🟢 Official / Production Releases (`vX.Y.Z` and `vX.Y.Z+1` patches)
Once a Beta release has had sufficient real-world testing without new issues being reported, it is promoted to an **Official** (Production) release (for example, `v1.1.0`).
- **What's inside**: Production-ready code recommended for all clubs, race nights, and general users.
- **Patch releases (`v1.1.0` → `v1.1.1` → `v1.1.2`)**: Official releases only receive safe, low-risk bug fixes that will not destabilize the release.
- **Riskier fixes**: If a fix is complex or carries a risk of side effects—and especially if a Beta release is already active—that fix goes into the **Beta** release (or **Alpha** if no Beta is open yet) rather than risking instability in the Official build.

---

## Version Numbers & Checking Your Version {: #version-numbers }

Understanding your exact version string helps you know which release tier you are running:

| Format | Meaning | Example |
| :--- | :--- | :--- |
| **`vX.Y.Z`** | Official Production Release (`MAJOR.MINOR.PATCH`) | `v1.1.0`, `v1.1.1` |
| **`vX.Y.Z-beta.N`** | Beta Prerelease candidate for `vX.Y.Z` | `v1.2.0-beta.1` |
| **`vX.Y.Z-alpha.YYYYMMDD`** | Automated daily Alpha build from `develop` | `v1.2.0-alpha.20261228` |
| **`vX.Y.Z-alpha.<hash>`** | Manual Alpha build pinned to a specific commit | `v1.2.0-alpha.a1b2c3d` |

### How to Check Which Version You Are Running
- **Help → About**: Displays both your **Client Version** and **Server Version**.
- **Startup / Connection Screen**: Shows the Client Version and Server Version while connecting.

> [!IMPORTANT]
> Always include your exact RC2 version (for example, `v1.1.0` or `v1.2.0-beta.1`) whenever you ask questions on the forums, use the Help Assistant, or submit a bug report via **Help → Report a Bug**. Because features and fixes differ across Alpha, Beta, and Official builds, knowing your version is essential for troubleshooting.

---

## Release Channels & Automatic Updates {: #release-channels }

On **Race Day Setup**, open **Settings → Automatic Updates** (requires Administrator access) to choose which releases RC2 checks for, or click **Check for Updates** to check immediately:

- **Production Releases**: Checks only for **Official** stable releases (`vX.Y.Z`). Recommended for club tracks and race-night stability.
- **Beta Releases**: Checks for both **Beta** previews and **Official** releases. Recommended if you want to help test upcoming features before they become Official.
- **Alpha Daily Builds**: Checks for automated daily **Alpha** builds and manual Alpha builds.
- **Disabled**: Turns off automatic background update checks. Selecting **Check for Updates** manually still checks **Production Releases**.

When an update is found, the top banner lets you click **Install Now** (or **Download Update** on macOS), **Install Later** (snoozes for 7 days), or **Skip This Version**.

---

## Upgrading & Downgrading {: #upgrading-and-downgrading }

### Upgrading (Moving to a Newer Version)
Upgrading forward (for example, `v1.1.0` → `v1.2.0`) is always supported and preserves your SQLite database (`racecoordinator.db`), tracks, drivers, slot cars, races, seasons, layouts, assets, and race history.

### Downgrading (Moving Back to an Older Version)
Unlike Race Coordinator 1 (RC1), which did not support downgrading, **RC2 allows you to downgrade** between versions (for example, moving from a `v1.2.0` Alpha or Beta back down to an Official `v1.1.0` release). However, configurations created or edited in a newer version may rely on features that do not exist in the older version:

1. **Confirm Downgrade Prompt**: The updater warns you before installing an older version that newer features may become inaccessible.
2. **Read-Only (Downgraded Version) (`lock` badge)**: If a race uses core features or scoring options introduced in a newer release, RC2 locks that race as **Read-Only** and disables editing, **Start Race**, and **Demo Race** so your newer settings are not lost or corrupted.
   - To run that race in the older version, click **Duplicate to Run** (`content_copy`) on **Race Day Setup** (or duplicate it in the **Race Editor**). RC2 creates an editable, runnable copy using fallback settings supported by the older version, while keeping your original race intact for when you upgrade again.
3. **Settings Ignored (Downgraded Version) (`warning_amber` badge)**: If a race only contains newer optional settings that the older version does not recognize, it can still run. RC2 shows an **Ignored Settings** warning and preserves those newer fields if you edit and save other options.

> [!WARNING]
> Although downgrading works, switching back and forth between major or minor versions frequently is not recommended. Always export a full database backup (**Settings → Databases → Export Database**, `.zip`) before major upgrades or any downgrade.

---

## Best Practices & Community Testing {: #recommendations }

- **Never update right before race night without time to test**: Update only when you have time to verify your track hardware, sensors, relays, and race formats—or when you specifically need a new feature, need a bug fix, or have fallen several versions behind and want to catch up carefully. After updating, run a quick **Demo Race** or test laps before drivers arrive.
- **Why community testing matters**: RC2 relies on users following releases from **Alpha** → **Beta** → **Official**. In RC1, when everyone stayed on Official releases, time alone forced a release out—often followed immediately by bug reports that could have been caught earlier. Even testing a Beta build on a practice night or home setup helps make the Official release rock-solid for everyone.
- **Report issues with your version**: If you update and run into a problem, report it via **Help → Report a Bug** (keep **Attach scrubbed diagnostic logs** checked) or on [GitHub Issues](https://github.com/daufderheide/racecoordinator2/issues) with your exact version. Bug fixes are generally prioritized ahead of new feature work regardless of which release tier you are running.
