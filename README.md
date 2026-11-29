# VEO Dispatch — Multi-Market Fleet Tracking & Dispatch Platform

A zero-license-fee, multi-market fleet operations, employee scheduling, and dispatch web application built on **Google Apps Script + Google Sheets**, managed via **GitHub Actions + `clasp`**, and guarded by automated **ESLint, CSpell, Prettier, and Jest** quality gates.

> **Full Documentation Portal:** Browse the searchable documentation in [`docs/`](./docs/README.md) or view it live on **GitHub Pages** (`https://fr1t2.github.io/FleetTracking/`). The same user workflows are also built directly into the app's **📘 Help Center** (`?` button).

---

## Core Capabilities

- **Live Dispatch & Staging Bullpen:** Visual fleet board, split-screen Staging Bullpen with desktop & touch drag-and-drop, live Solo vs. Double-Up van math, mid-shift progression logging, and 2-step Safe Operation & Loading check-in.
- **Fleet Command View:** Full-screen asset health and utilization workspace with multi-axis filtering (Status, Powertrain, Ownership, PM Status), visual Health & Utilization bars, and automatic alerts for **Idle Rentals (`< 30%`)**, **Repeat-Issue Units (`≥ 3` tickets / 90d)**, and **Expiring Plates/Leases (`≤ 30d`)**.
- **Powertrain-Aware Preventive Maintenance (EV vs. ICE):** Tracks `ICE`, `EV`, and `Hybrid` vehicles separately—hiding oil changes on EVs, applying tighter EV tire rotation intervals, and offering 1-click Oil, Tire Rotation, Tire Replacement, and Cleaning/Detailing logs.
- **Employee Roster, Weekly Schedule & Open Positions:** Full-screen Sun–Sat schedule matrix with green `ON` / red `X` cells, configurable active shifts (1–3) & shift time presets, **Show Open Positions** toggle with `+ Fill`, Full-Time/Part-Time tracking, restored `⚠️ Needs Training` flag, and **Employee 360** performance & compliance metrics.
- **Unified Reports & Structured Audit Log Viewer:** One modal for **Active Dispatch (Oppenheimer CSV/JSON)**, **Day/Shift History**, **Driver History**, 4 runnable fleet reports (**Utilization**, **Downtime & MTTR by Agency**, **PM & Cleaning Compliance**, **Assets & Leases**), and the **📜 Audit Log** viewer with On-Desk actor attribution and visual Before → After diff chips.
- **Event-Driven & Scheduled Alerts:** Immediate email alerts for Service/OOS, Fleet changes, and Accidents, plus configurable Daily/Weekly scheduled digests for PM Due, Cleaning Schedules, Expiring Plates/Leases, and Idle Rentals.
- **HQ-Ready Multi-Market Architecture:** Every market runs on an isolated Google Sheet and automatically writes a standardized daily `_HQ_Snapshot` (Contract `v1.0`, Schema `v7`) for future company-wide **VEO Command HQ** rollups.
- **In-App Help Center & 3-Way Theme Toggle:** Dedicated 6-pillar searchable Help Center (`JS_Help_Docs.html`) plus Light, Dark, and **90s Neon UFO** themes persisted per browser.

---

## Repository Structure

```text
FleetTracking/
├── .github/workflows/deploy.yml   # CI/CD: Lint -> Spell -> Format -> Jest -> clasp deploy
├── docs/                          # Searchable Docsify documentation portal (GitHub Pages)
│   ├── index.html                 # Docsify shell (search, Mermaid diagrams, copy-code)
│   ├── _sidebar.md                # Portal navigation
│   ├── README.md                  # Docs home
│   ├── user-dispatch.md           # SOP-OPS-002: Shift Staging, Dispatch & Check-In
│   ├── user-fleet.md              # SOP-FLT-001: Fleet View, EV/ICE PM, Service & Lifecycle
│   ├── user-roster.md             # SOP-HR-003: Weekly Schedule, Open Positions & Employee 360
│   ├── admin-guide.md             # Enterprise Settings, Shifts/Presets, Alerts & Audit Log
│   ├── architecture-schema.md     # Low-level process flows & full Sheet Schema v7 reference
│   ├── deployment.md              # Initial setup, CI/CD, Schema migrations & New Market rollout
│   ├── github-pages-setup.md      # How to serve docs/ via GitHub Pages
│   └── executive-brief.md         # ROI model & company-wide HQ expansion plan
├── src/                           # Apps Script source pushed via clasp
│   ├── appsscript.json            # Manifest & OAuth scopes
│   ├── Dashboard_App.html         # Modular shell using include('ui/...')
│   ├── WebApp.gs                  # Router, include(), state compiler, sync, structured Audit Log
│   ├── DispatchManager.gs         # Checkout (LockService), mid-shift edits, end-shift, history
│   ├── FleetManager.gs            # Vehicles, PM logs, service tickets, accidents, tech profiles
│   ├── AnalyticsManager.gs        # Utilization, MTTR, PM compliance, Employee 360 & _HQ_Snapshot
│   ├── NotificationManager.gs     # Immediate alerts, daily digest & scheduled fleet reports
│   ├── SettingsManager.gs         # Workspace/PIN auth & _Config editor
│   ├── SchemaManager.gs           # Automatic idempotent Schema v1 -> v7 migrations
│   └── ui/                        # Modular HTML/CSS/JS partials
│       ├── Styles.html
│       ├── Layout.html
│       ├── Modals_Dispatch.html
│       ├── Modals_Fleet_Roster.html
│       ├── Modals_Admin_Reports.html
│       ├── JS_Core.html
│       ├── JS_Dispatch.html
│       ├── JS_Fleet_Roster.html
│       ├── JS_Reports_Admin.html
│       └── JS_Help_Docs.html      # Dedicated 6-pillar searchable In-App Help Center
├── tests/                         # Offline Jest integration test suite + GAS mocks
├── markets.json                   # Registry of Staging & Production market IDs
├── package.json                   # Scripts & dev dependencies
├── jest.config.js                 # Coverage thresholds (Lines 98%, Funcs 98%, Stmts 97%, Branches 75%)
├── .eslintrc.json                 # ESLint rules for .gs, .js, and HTML <script> blocks
├── .prettierrc.json               # Code formatting rules
└── cspell.json                    # Domain spellcheck dictionary
```

---

## Local Development & Quality Gate

```powershell
# 1. Install dev dependencies (Jest, ESLint, Prettier, CSpell)
npm install

# 2. Auto-format all code, HTML partials, JSON & Markdown
npm run format

# 3. Run the full quality gate (ESLint + CSpell + Prettier Check + Jest Coverage)
npm run check

# 4. Run tests and open the interactive HTML coverage report
npm run test:open
```

## Branch & Release Flow

| Branch     | Target Environment | Automation                                                                                  |
| :--------- | :----------------- | :------------------------------------------------------------------------------------------ |
| **`dev`**  | `staging`          | Runs full quality gate → pushes & redeploys all `env: "staging"` markets in `markets.json`. |
| **`main`** | `production`       | Runs full quality gate → pushes & redeploys all `env: "production"` markets simultaneously. |

See [`docs/deployment.md`](./docs/deployment.md) for complete setup and new-market onboarding instructions.
