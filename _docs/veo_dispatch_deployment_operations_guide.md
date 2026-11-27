# VEO Dispatch — Deployment, Updates & Market Rollout Guide

This guide covers the end-to-end lifecycle of **VEO Dispatch** using our multi-market **GitHub Actions + `clasp`** pipeline (`fr1t2/FleetTracking`). Every market operates on an isolated Google Sheet with its own Web App URL, while sharing a single version-controlled codebase.

---

## Table of Contents
1. [Repository Architecture](#1-repository-architecture)
2. [Initial Deployment (One-Time Setup)](#2-initial-deployment-one-time-setup)
3. [Updating the System (CI/CD & Schema Migrations)](#3-updating-the-system-cicd--schema-migrations)
4. [Deploying a New Market](#4-deploying-a-new-market)
5. [Quirks, Gotchas & Troubleshooting](#5-quirks-gotchas--troubleshooting)

---

## 1. Repository Architecture

The `fr1t2/FleetTracking` repository is **private**, allowing `markets.json` to be committed directly while OAuth credentials remain protected in GitHub Secrets.

```text
FleetTracking/
├── .github/
│   └── workflows/
│       └── deploy.yml          # Multi-market automated deployer
├── src/                        # Exact 8 files pushed to every Apps Script project
│   ├── appsscript.json         # Manifest (OAuth scopes, timezone, Web App access)
│   ├── Dashboard_App.html      # Self-contained frontend (HTML, CSS, JS)
│   ├── DispatchManager.gs      # Dispatch checkout, edits, end-shift, shift history
│   ├── FleetManager.gs         # Vehicles, service tickets, accidents, tech profiles
│   ├── NotificationManager.gs  # Immediate alerts & daily email digest + auto-trigger
│   ├── SchemaManager.gs        # Automated versioned Sheet/Config migrations
│   ├── SettingsManager.gs      # Enterprise Settings backend & PIN validation
│   └── WebApp.gs               # Router, state compiler, audit logger, sync versioner
├── markets.json                # Registry of all Staging & Production Script/Deployment IDs
├── DEPLOYMENT.md               # This documentation
└── .gitignore                  # Ignores .clasp.json, .clasprc.json, node_modules/
```

---

## 2. Initial Deployment (One-Time Setup)

### Prerequisites
* **Node.js 20+** installed locally (used once to generate the `clasp` OAuth token).
* **Google Apps Script API enabled** on the deploying Google account:
  1. Sign into the Google account that owns/edits all market sheets.
  2. Visit `https://script.google.com/home/usersettings`.
  3. Toggle **Google Apps Script API** to **ON**.
* **Editor access:** That same Google account must have **Editor** permissions on every market Google Sheet.

### Step 1: Verify `.gitignore`
Ensure local OAuth and temporary `clasp` pointer files are never committed:
```text
.clasp.json
.clasprc.json
node_modules/
```

### Step 2: Verify `src/appsscript.json`
Confirm explicit OAuth scopes are declared so new markets approve Sheets, Mail, and Triggers in a single consent prompt:
```json
{
  "timeZone": "America/Denver",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/script.send_mail",
    "https://www.googleapis.com/auth/script.scriptapp",
    "https://www.googleapis.com/auth/userinfo.email"
  ],
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "DOMAIN"
  }
}
```
*(Adjust `"access"` to `"ANYONE"` or `"ANYONE_ANONYMOUS"` if deploying outside a single Google Workspace domain.)*

### Step 3: Authorize `clasp` & Add the `CLASPRC_JSON` GitHub Secret
1. Run the login flow locally:
   ```bash
   npx -y @google/clasp@latest login
   ```
2. Sign in with the deploying Google account and approve access.
3. Locate the generated credentials file:
   * **Windows:** `C:\Users\<YourUser>\.clasprc.json`
   * **Mac / Linux:** `~/.clasprc.json`
4. Copy the **entire JSON contents** of `.clasprc.json`.
5. In GitHub (`fr1t2/FleetTracking`), go to **Settings → Secrets and variables → Actions → New repository secret**:
   * **Name:** `CLASPRC_JSON`
   * **Value:** Paste the JSON and save.

### Step 4: Configure `markets.json`
Create `markets.json` at the **root** of the repository (all lowercase) with your Staging and Production IDs:
```json
[
  {
    "name": "Denver Staging",
    "env": "staging",
    "scriptId": "YOUR_STAGING_SCRIPT_ID",
    "deploymentId": "YOUR_STAGING_DEPLOYMENT_ID"
  },
  {
    "name": "Denver Production (DEN-01)",
    "env": "production",
    "scriptId": "YOUR_DENVER_SCRIPT_ID",
    "deploymentId": "YOUR_DENVER_DEPLOYMENT_ID"
  }
]
```

### Step 5: Set Up the `dev` and `main` Branches
```bash
git checkout main
git pull origin main
git checkout -b dev
git push -u origin dev
```

---

## 3. Updating the System (CI/CD & Schema Migrations)

### Branch-to-Environment Mapping

| Branch | Target `env` in `markets.json` | Trigger | Purpose |
| :--- | :--- | :--- | :--- |
| **`dev`** | `staging` | Auto-deploy on push to `src/**` | Test new features & bug fixes safely on the Staging sheet. |
| **`main`** | `production` | Auto-deploy on push/merge to `src/**` | Promote verified releases to all live city markets simultaneously. |
| **Manual** | `staging`, `production`, or `all` | **Actions → Run workflow** | Force a redeploy or push to a newly added market with a custom release note. |

### Day-to-Day Release Workflow
1. **Develop on `dev`:**
   ```bash
   git checkout dev
   # Make edits inside src/
   git add src/
   git commit -m "Describe your change"
   git push origin dev
   ```
2. **Verify on Staging:** Wait for the green checkmark in GitHub **Actions**, hard-refresh (`Ctrl+Shift+R`) your Staging Web App URL, and test end-to-end.
3. **Promote to Production:** Merge `dev` into `main` via a Pull Request on GitHub (recommended) or locally:
   ```bash
   git checkout main
   git pull origin main
   git merge dev
   git push origin main
   ```
4. GitHub Actions runs `clasp push --force` and `clasp deploy -i "<deploymentId>"` for every `"env": "production"` market. Each city's live Web App URL stays **identical**—dispatchers never need to update bookmarks.

> [!TIP]
> **Deploy outside shift-change rush.** Updating the deployment does not force-reload already-open browser tabs; dispatchers pick up the new frontend on their next page refresh.

### Rolling Out Sheet / Config Changes (`SchemaManager.gs`)
`clasp` only syncs code—it does **not** edit cells or tabs inside Google Sheets. Whenever a feature requires a new tab, column header, `_Config` key, or dropdown column, add a migration stanza to **`src/SchemaManager.gs`** so every market upgrades itself automatically on its next page load:

1. Bump `CURRENT_SCHEMA_VERSION` by `+1` (e.g., `1` → `2`).
2. Add a new `if (lockedCurrent < 2)` block inside `ensureSchemaUpToDate_()` using the built-in idempotent helpers:
   * `ensureTab_(ss, 'Tab_Name', ['Col1', 'Col2'])`
   * `ensureColumnHeader_(ss, 'Vehicles', 26, 'Header Name')`
   * `ensureConfigKey_(ss, 'Config_Key', 'Default_Value')`
   * `ensureConfigListColumn_(ss, 14, 'Header Name', ['Option A', 'Option B'])`
3. **Never edit or delete old stanzas**—newly copied sheets run them sequentially to catch up.
4. Push to `dev` first and confirm a `SCHEMA_MIGRATION` entry appears in Staging's `Audit_Log`.

---

## 4. Deploying a New Market

Spinning up a brand-new independent market takes ~10 minutes and requires **zero manual code copying** or manual trigger setup.

1. **Copy the Gold Master Sheet:**
   * Open your Gold Master Google Sheet → **File → Make a copy**.
   * Name it clearly (e.g., `VEO Dispatch — Austin (AUS-01)`).
   * Confirm the deploying Google account has **Editor** access.
2. **Do the One-Time Initial Web App Deployment:**
   * In the new sheet, open **Extensions → Apps Script**.
   * Click **Deploy → New deployment → Web app**.
   * Set **Execute as:** `Me` and **Who has access:** `Anyone within your organization` (or matching your `appsscript.json`).
   * Click **Deploy** and complete the Google OAuth consent prompt (this authorizes Sheets, Mail, and Triggers all at once).
3. **Copy the Market's Two IDs:**
   * **`scriptId`**: Apps Script **Project Settings (gear icon) → IDs → Script ID**.
   * **`deploymentId`**: **Deploy → Manage deployments → Active Web App → Deployment ID** (the ID inside `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`).
4. **Enroll the Market in `markets.json`:**
   * Add the new market object to `markets.json` on `main` (and merge `main` back into `dev` so both branches stay in sync):
     ```json
     {
       "name": "Austin Production (AUS-01)",
       "env": "production",
       "scriptId": "NEW_MARKET_SCRIPT_ID",
       "deploymentId": "NEW_MARKET_DEPLOYMENT_ID"
     }
     ```
   * Run **Actions → Deploy VEO Dispatch to Markets → Run workflow** targeting `production` to verify it pushes cleanly.
5. **Open the New Web App URL:**
   * On first load, **`SchemaManager.gs`** automatically verifies all tabs/columns/defaults and **`ensureDailyDigestTrigger_()`** automatically installs that market's daily email digest trigger.
6. **Configure Local Market Settings:**
   * Click **⚙️ Enterprise Settings** in the topbar to set:
     * `Market_ID`, `Market_Name`, **Timezone (IANA)** (e.g., `America/Chicago`), and 24-hour Shift Windows.
     * Fleet Health thresholds & Email Notification modes/recipients (changing `Timezone` or `Notify_Digest_Hour` automatically reschedules the daily digest trigger).
     * Local **Dispatchers (`Full Name | Title`)**, **Zones**, **Roles**, **Shift Focus**, **Issue Categories**, **Rental Agencies**, and **Vehicle Types**.
   * Populate the market's `Vehicles` and `Tech_Profiles` tabs (either in the sheet or via the **🚐 Fleet** and **👥 Roster** hubs).

---

## 5. Quirks, Gotchas & Troubleshooting

### Code & Deployment Gotchas
* **Google Workspace OAuth Expiration (`invalid_rapt`):** If your Workspace enforces periodic Google Cloud re-authentication, GitHub Actions will fail with `invalid_rapt`. Re-run `npx -y @google/clasp@latest login` locally and update the `CLASPRC_JSON` secret (or ask your Workspace Admin to mark `clasp`'s OAuth client as Trusted).
* **GitHub is the Single Source of Truth:** `clasp push --force` completely overwrites any edits made in the browser Apps Script editor. Always make code changes in GitHub/VS Code.
* **Node.js 20 Pinned in Actions:** `deploy.yml` intentionally pins `node-version: '20'` to avoid keep-alive token refresh bugs present in certain newer Node point releases with `clasp`.
* **Keep `markets.json` Synced Across Branches:** Whenever you add a new city to `markets.json` on `main`, merge `main` back into `dev` (`git checkout dev && git merge main && git push`) so a future `dev → main` PR doesn't overwrite it.

### Runtime & Sheet Gotchas
* **Copying a Sheet Strips All Triggers:** Google Sheets removes installable triggers on copy for security. VEO Dispatch works around this via `ensureDailyDigestTrigger_()` on first Web App load—meaning you **must open the new Web App URL at least once** after deploying a new market so the digest trigger self-installs. Existing markets keep their triggers intact across all `clasp` redeploys.
* **Wrong Shift Showing in Topbar:** Usually caused by an incorrect IANA `Timezone` in **⚙️ Enterprise Settings** (e.g., `America/New_York` instead of `America/Denver`) or 12-hour shift times instead of 24-hour `HH:mm`. Note that Google Sheets auto-converts `HH:mm` strings to `Date` objects; `WebApp.gs` handles this via `cfgTime()`.
* **Active Dispatcher (`On Desk`) Selector:** Persisted per browser via `localStorage`. Dispatchers must select their name in the topbar before dispatching, editing shifts, logging service/accidents, or retiring vehicles. If a dispatcher is missing from the dropdown, add them in **⚙️ Enterprise Settings → Dropdown Lists** as `Full Name | Title`.
* **Multi-Tab Sync & Simultaneous Edits:**
  * Open tabs poll `getStateVersion()` every **15 seconds** (paused automatically when the tab is hidden/minimized) and silently refresh only when another user modifies data.
  * `DispatchManager.gs` uses `LockService.getScriptLock()` and pre-write conflict checks to prevent two dispatchers from double-dispatching the same van or editing an already-ended shift.
  * Every mutation that calls `logAudit()` (plus `updateTechStageAction()` in `FleetManager.gs`) bumps the state version. If you ever add a new write endpoint that does **not** call `logAudit()`, make sure to call `bumpStateVersion_()` at the end of it.
* **Role Dropdown (`_Config` Column M):** Pulls live from `_Config` Column M (and is editable in **⚙️ Enterprise Settings → Dropdown Lists**). If Column M is empty, the UI safely falls back to `Technician` and `Rover`.
* **Schema Re-Verification Utility:** If you ever need to force a market sheet to re-run all `SchemaManager.gs` checks from scratch (safe/idempotent), run `resetSchemaVersion()` once from that market's Apps Script editor.