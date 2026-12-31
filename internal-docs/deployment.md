# Deployment, CI/CD & Multi-Market Rollout Guide

**Audience:** DevOps, System Administrators, Market Rollout Leads

This guide covers one-time repository setup, automated quality gates, `dev` → `main` Semantic Versioning releases via **GitHub Actions + `clasp`**, onboarding a new market in 10 minutes, banner-free iframe embedding, and known system quirks.

---

## 1. Prerequisites

* **Node.js 20+** installed locally (matching the CI runner in `.github/workflows/deploy.yml`).
* **Google Apps Script API enabled** on the deploying Google account:
  1. Sign into the deploying Google account and open `script.google.com/home/usersettings`.
  2. Toggle **Google Apps Script API** to **ON**.
* **Editor access:** The deploying Google account must have **Editor** (or Owner) access to every target market Google Sheet.

---

## 2. GitHub Secrets & Local Setup

Keep credentials and market IDs out of Git. Ensure `.gitignore` includes:

```text
.clasp.json
.clasprc.json
markets.json
node_modules/
```

### Step 1: Authorize `clasp` Locally
```bash
npx -y @google/clasp@latest login
```
Sign in with your deploying Google account. Copy the entire JSON contents of `~/.clasprc.json` (Mac/Linux) or `%USERPROFILE%\.clasprc.json` (Windows).

### Step 2: Create Repository Secrets
In GitHub (**Settings → Secrets and variables → Actions → New repository secret**), add:

| Secret Name | Value |
| :--- | :--- |
| **`CLASP_CREDENTIALS`** | Full JSON contents of `.clasprc.json` |
| **`MARKETS_JSON`** | JSON array of Staging and Production markets (see below) |

Example `MARKETS_JSON` structure (keep a local gitignored `markets.json` as your editable copy):

```json
[
  {
    "name": "Market Staging",
    "env": "staging",
    "scriptId": "<STAGING_SCRIPT_ID>",
    "deploymentId": "<STAGING_DEPLOYMENT_ID>"
  },
  {
    "name": "Denver Production (DEN-01)",
    "env": "production",
    "scriptId": "<DENVER_SCRIPT_ID>",
    "deploymentId": "<DENVER_DEPLOYMENT_ID>"
  }
]
```

*(Tip: With GitHub CLI installed, sync updates in one command: `gh secret set MARKETS_JSON < markets.json`.)*

---

## 3. CI/CD Quality Gate & Release Workflow

Every push or PR to `dev` or `main` runs the **`quality`** job first. If any gate fails, **`deploy`** is blocked:

1. **ESLint (`npm run lint`)** — Checks `.gs`, `.js`, and `<script>` blocks inside `src/ui/*.html`.
2. **CSpell (`npm run spellcheck`)** — Checks spelling across `src/`, `tests/`, and root `*.md` against `cspell.json`.
3. **Prettier (`npm run format:check`)** — Verifies formatting across `.gs`, `.html`, `.json`, `.js`, and root `*.md`.
4. **Jest (`npm test`)** — Runs all 10 offline integration test suites and enforces coverage thresholds (`Functions >= 98%`, `Lines >= 98%`, `Statements >= 97%`, `Branches >= 75%`).

### Branch Promotion & Automatic Version Stamping
* **`dev` branch → `staging`:** Runs `scripts/stamp-build-info.js` using `package.json` version (`1.0.0`), stamps `src/BuildInfo.gs`, and deploys to all `"env": "staging"` markets (`v1.0.0 · STAGING` badge).
* **`main` branch → `production`:** Stamps `src/BuildInfo.gs`, deploys to all `"env": "production"` markets (`v1.0.0 · PROD` badge), and automatically creates Git tag `v<version>` + a GitHub Release if the tag does not already exist.
* **Manual Dispatch (`workflow_dispatch`):** Run from the GitHub **Actions** tab to target `staging`, `production`, or `all` with a custom release note.

---

## 4. Onboarding a New Market (10-Minute Rollout)

1. **Copy the Gold Master Sheet:** Open your template Google Sheet → **File → Make a copy** and confirm the deploying Google account has **Editor** access.
2. **Initial Web App Deployment:** Open **Extensions → Apps Script → Deploy → New deployment → Web app**, set **Execute as: Me**, **Who has access** matching `src/appsscript.json` (`ANYONE` for hybrid SSO + OTP), and approve the OAuth consent prompt.
3. **Record IDs:**
   * `scriptId`: **Project Settings (⚙️) → IDs → Script ID**
   * `deploymentId`: **Deploy → Manage deployments → Active Web App → Deployment ID**
4. **Register & Deploy:** Add the new market object to `MARKETS_JSON` secret and trigger **Actions → FleetTracking CI/CD → Run workflow** (`production`).
5. **First-Load Self-Provisioning:** Open the new `/exec` URL once. `SchemaManager.gs` automatically migrates the sheet to `CURRENT_SCHEMA_VERSION` (`14`) and installs the daily digest trigger (`ensureDailyDigestTrigger_`).
6. **Configure Market Settings:** Open **⚙️ Enterprise Settings** to set `App_Brand_Name`, `App_Accent_Color`, `Market_ID`, `Market_Name`, `Timezone`, Shifts, PM intervals, Notifications, and Dropdown Lists.

---

## 5. Banner-Free Iframe Embedding (Optional)

Google injects its warning banner outside the app frame on direct Apps Script URLs. Because `WebApp.gs` sets `XFrameOptionsMode.ALLOWALL`, you can embed your Web App `/exec` URL cleanly inside Google Sites (Full page embed) or a static wrapper page:

```html
<iframe
  src="<YOUR_WEB_APP_EXEC_URL>"
  style="border:0; width:100%; height:100dvh; display:block;"
  allow="clipboard-read; clipboard-write"
  allowfullscreen
></iframe>
```

*(Ensure Web App access is `ANYONE` and set a `Settings_Admin_PIN` in `_Config` for cross-origin iframe users.)*

---

## 6. System Quirks & Troubleshooting

* **`rootDir: "src"` is required:** Always keep `"rootDir": "src"` in `.clasp.json` so files push as `WebApp.gs` and `ui/Layout.html` rather than `src/WebApp.gs`.
* **`invalid_rapt` in GitHub Actions:** Google Workspace session timeouts expire OAuth tokens periodically. Re-run `npx -y @google/clasp@latest login` locally and update the `CLASP_CREDENTIALS` secret.
* **Cross-domain `clasp deploy`:** An external Google account can `clasp push` if it has Editor access, but Google Apps Script requires a same-domain account to run `clasp deploy` on domain-restricted scripts.
* **Force schema re-verification:** Run `resetSchemaVersion()` once from the market's Apps Script editor (safe and idempotent; never overwrites existing values).
* **Manual single-market push:** Create a temporary local `.clasp.json` with that market's `scriptId`, run `clasp push --force`, and delete `.clasp.json` afterward (it is gitignored).
