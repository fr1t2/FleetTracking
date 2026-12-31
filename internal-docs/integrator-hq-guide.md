# Integrator, HQ Sync & Documentation Portal Guide

**Audience:** System Integrators, Multi-Market HQ Administrators, Maintainers

---

## 1. Multi-Market HQ Integration (`HQPushBridge.gs` & `HQ_Locked_Fields`)

FleetTracking markets operate independently by default, and can optionally connect to a central **Command HQ** Google Sheet/App:

### Instant Push Bridge (`src/HQPushBridge.gs`)
* Configured via `_Config` key `HQ_Master_Sheet_ID` (populated with the Master HQ Spreadsheet ID).
* When a vehicle is dispatched, checked in, updated, added, retired, or receives a service ticket, `pushVehicleStatusToHQ_(ss, rentalId)` updates the matching market/vehicle row in the Master HQ sheet and bumps `HQ_State_Version` (non-blocking; failures are logged as warnings and never block local dispatch).
* **Prerequisites:** Bidirectional **Editor** access between the deploying/executing Google accounts on the spoke and Master HQ sheets, plus the `https://www.googleapis.com/auth/spreadsheets` OAuth scope in `src/appsscript.json`.

### Remote Field Lockouts (`HQ_Locked_Fields`)
* A central HQ governance script can write a JSON array of field names to `_Config` → `HQ_Locked_Fields` (e.g., `["vanName", "agency", "vin", "powertrain"]`).
* `FleetManager.gs` enforces these locks server-side on `saveVehicleDetails()` and `JS_Fleet_Roster.html` disables those inputs in the Vehicle Edit modal with a clear HQ-locked banner.

---

## 2. Hosting the User Documentation Portal (`docs/`)

The end-user guides in `docs/` are powered by **Docsify** (zero build step) and intentionally exclude `internal-docs/` so operators only see day-to-day workflows.

### Enable GitHub Pages
1. Open your repository on GitHub → **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select **`main`** and folder **`/docs`**, and click **Save**.
3. Your portal goes live at `https://<your-org-or-user>.github.io/FleetTracking/#/`.

### Preview Docs Locally
```bash
npx docsify-cli serve docs
```
*(Note: Keep real `scriptId`s, `deploymentId`s, emails, and secrets out of `docs/`—GitHub Pages sites on public or Pro/Team repos are publicly readable.)*

---

## 3. Semantic Versioning & Major-Version Docs Archive

FleetTracking uses **Semantic Versioning (`MAJOR.MINOR.PATCH`)** anchored in `package.json`:

* **Single Source of Truth:** `scripts/stamp-build-info.js` reads `package.json` (`version`) at deploy time and stamps `src/BuildInfo.gs`, keeping the live topbar pill (`v1.0.0 · STAGING` / `v1.0.0 · PROD`), GitHub Releases, and `docs/` synchronized.
* **Patch (`1.0.x`) / Minor (`1.x.0`):** Update `package.json` (`npm version patch` or `minor`), update `docs/` in place, and append to `docs/changelog.md`.
* **Major (`2.0.0+`):** Before releasing substantial breaking changes:
  1. Copy the previous major version's `docs/*.md` into `docs/v1/`.
  2. Add a version switcher link in `docs/_sidebar.md` so teams on older releases can still reference `/#/v1/`.
  3. Update root `docs/` for the new major release.

---

## 4. Extending Schema & Adding Modules

* **Schema Changes:** Bump `CURRENT_SCHEMA_VERSION` in `src/SchemaManager.gs` by `+1` and append an idempotent `if (lockedCurrent < N)` stanza. Never modify earlier stanzas.
* **Global Lint & Tests:** Register any new `.gs` globals in `.eslintrc.json` and `tests/helpers/loadGas.js`, add domain terms to `cspell.json`, and run `npm run check` before pushing to `dev`.
