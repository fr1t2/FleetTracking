# Initial & Multi-Market Deployment Guide

This guide covers the complete lifecycle of **VEO Dispatch** using our multi-market **GitHub Actions + `clasp`** pipeline (`fr1t2/FleetTracking`), including automated quality gates, Schema `v3` migrations, spinning up a new market in 10 minutes, and embedding without the Google Apps Script banner.

---

## 1. Initial Setup (One-Time Repo Configuration)

### Prerequisites
* **Node.js 20+** installed locally.
* **Google Apps Script API enabled** on the deploying Google account:
  1. Sign into the deploying Google account and open `https://script.google.com/home/usersettings`.
  2. Toggle **Google Apps Script API** to **ON**.
* **Editor access:** That Google account must have **Editor** access to every market Google Sheet.

### Step 1: Install Dev Dependencies & Verify Locally
```powershell
npm install
npm run check
```
`npm run check` runs **ESLint → CSpell → Prettier Check → Jest Integration Tests & Coverage Gate**.

### Step 2: Authorize `clasp` & Create the `CLASPRC_JSON` GitHub Secret
1. Run locally:
   ```powershell
   npx -y @google/clasp@latest login
   ```
2. Copy the entire contents of `C:\Users\<YourUser>\.clasprc.json` (Windows) or `~/.clasprc.json` (Mac/Linux).
3. In GitHub (`fr1t2/FleetTracking`), open **Settings → Secrets and variables → Actions → New repository secret**:
   * **Name:** `CLASPRC_JSON`
   * **Value:** Paste the JSON and save.

### Step 3: Register Markets in `markets.json`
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
*(Run `npm run format` after editing `markets.json` so Prettier's CI check passes.)*

---

## 2. CI/CD Quality Gate & Release Workflow

Every push to `dev` or `main` runs the **`test`** job first. If any gate fails, **`deploy` is blocked**:

1. **ESLint** (`npm run lint`) — Checks `.gs`, `.js`, and `<script>` blocks inside `src/ui/*.html`.
2. **CSpell** (`npm run spellcheck`) — Checks spelling against `cspell.json`.
3. **Prettier** (`npm run format:check`) — Verifies formatting across code, JSON, HTML, and Markdown.
4. **Jest** (`npm run test:ci`) — Runs all 7 offline integration test suites and enforces coverage thresholds (`Lines ≥ 98%`, `Functions ≥ 98%`, `Statements ≥ 97%`, `Branches ≥ 75%`).

### Promoting Code (`dev` → `main`)
```powershell
# 1. Work on dev and push to Staging
git checkout dev
npm run format
npm run check
git add .
git commit -m "Describe your change"
git push origin dev

# 2. After verifying on Staging, promote dev -> main (or open a GitHub PR)
git checkout main
git pull origin main
git merge dev
git push origin main
```
Each market's live `/exec` Web App URL remains **unchanged**—dispatchers pick up updates on their next page refresh.

### Adding Future Schema Migrations (`SchemaManager.gs`)
Whenever a new feature requires a new tab, column, or `_Config` key:
1. Increment `CURRENT_SCHEMA_VERSION` in `src/SchemaManager.gs` (currently `3`).
2. Append a new idempotent `if (lockedCurrent < N)` stanza inside `ensureSchemaUpToDate_()`.
3. Never edit or delete earlier stanzas.
4. Update `tests/integration/schema.test.js` and `tests/integration/webapp.test.js` to match the new version.

---

## 3. Deploying a Brand-New Market (10-Minute Rollout)

1. **Copy the Gold Master Sheet:**
   * Open the Gold Master Google Sheet → **File → Make a copy** (e.g., `VEO Dispatch — Austin (AUS-01)`).
   * Confirm the deploying Google account has **Editor** access.
2. **Perform the One-Time Initial Web App Deployment:**
   * Open **Extensions → Apps Script** → **Deploy → New deployment → Web app**.
   * Set **Execute as:** `Me` and **Who has access:** matching `src/appsscript.json`.
   * Click **Deploy** and approve the OAuth consent prompt (authorizes Sheets, Mail, and Triggers once).
3. **Record the Two IDs:**
   * **`scriptId`:** Apps Script **Project Settings (⚙️) → Script ID**.
   * **`deploymentId`:** **Deploy → Manage deployments → Active Web App → Deployment ID**.
4. **Add to `markets.json` & Deploy:**
   * Add the new market object to `markets.json` on `main` (and merge `main` back into `dev`), run `npm run format`, commit, and push.
   * Run **Actions → Quality Gate & Deploy VEO Dispatch to Markets → Run workflow** targeting `production`.
5. **Open the New Web App URL Once:**
   * First load automatically runs `SchemaManager.gs` (`v0 → v3`) and `ensureDailyDigestTrigger_()` (self-installing the daily email + `_HQ_Snapshot` trigger).
6. **Configure Local Market Settings:**
   * Open **⚙️ Enterprise Settings** to configure `Market_ID`, `Market_Name`, `Timezone`, Shift Windows, Health thresholds, PM intervals, Scheduled Email Rules, and local Dropdown Lists.
   * Import or add the market's vehicles (**🚐 Fleet**) and technicians (**👥 Roster**).

---

## 4. Removing the Google Apps Script Top Banner (Optional)

Google injects its warning banner outside the app frame on direct `script.google.com` URLs. Because `WebApp.gs` sets `XFrameOptionsMode.ALLOWALL`, you can remove the banner by embedding the `/exec` URL in a full-screen `iframe` on **Google Sites** (*Pages → + → Full page embed*) or a static HTML wrapper hosted on Cloudflare Pages / Netlify / GitHub Pages:

```html
<iframe
  src="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"
  style="border:0; width:100%; height:100dvh; display:block;"
  allow="clipboard-read; clipboard-write"
  allowfullscreen
></iframe>
```
*(Ensure Web App access is set to **Anyone** for cross-origin iframe embeds, and configure a **Settings Admin PIN** in `_Config` as a fallback if third-party cookies hide Workspace user emails.)*

---

## 5. Troubleshooting Quick Reference

* **CI fails on `npm run format:check`:** Run `npm run format`, re-run `npm run check`, and commit the formatted files.
* **CI fails on `npm run spellcheck`:** Fix the typo, or add valid domain shorthand to `"words"` in `cspell.json`.
* **CI fails on `npm ci`:** Commit your updated `package-lock.json` after running `npm install`.
* **CI fails with `invalid_rapt`:** Re-run `npx -y @google/clasp@latest login` locally and update the `CLASPRC_JSON` GitHub Secret.
* **Re-run all Schema checks manually:** Run `resetSchemaVersion()` once from the market's Apps Script editor (safe/idempotent).
