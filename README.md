# FleetTracking (`v1.0.0`)

**Zero-License-Fee, Multi-Market Fleet Operations & Dispatch Platform**

FleetTracking is an enterprise-ready, white-label fleet tracking, shift dispatch, preventive maintenance, and workforce compliance web application built on **Google Apps Script + Google Sheets**. Designed for regional operations teams and multi-market organizations, it turns a standard Google Sheet into a real-time operations control center—without per-seat SaaS fees, external servers, or database hosting costs.

> **Live Operator Documentation:** Browse the end-user operations portal in [`docs/README.md`](./docs/README.md) (or via your GitHub Pages site at `https://<your-org-or-user>.github.io/FleetTracking/#/`).  
> **For Admins, Managers, Integrators & DevOps:** See the [Internal Administration & Engineering Guides](#documentation-by-role) below.

---

## Why FleetTracking?

- **Zero Infrastructure & Per-Seat Costs:** Runs natively on your Google Workspace or Google Drive account using Google Sheets as the live datastore.
- **White-Label & Multi-Market Ready:** Configure your **App Brand Name**, **Brand Accent Color**, **Logo URL**, **Timezone**, **Shift Windows**, and **Email Templates** directly in **Enterprise Settings**—zero code edits required per market.
- **Built for Real-World Dispatch Speed:** Split-screen Staging Bullpen with desktop and mobile touch drag-and-drop, live Solo vs. Double-Up van pairing math, mid-shift progression timelines, and 2-step Safety Check-In.
- **Powertrain-Aware Maintenance (EV, Hybrid & ICE):** Automatically hides oil changes on EVs, enforces tighter EV tire rotation schedules, tracks fleet health scores, and flags idle rentals, repeat-issue units, and expiring plates/leases.
- **Enterprise Guardrails:** Hybrid Google Workspace SSO + 6-digit email OTP access gate, `LockService` concurrency protection against double-booking, immutable `Audit_Log` change deltas, and automated `SchemaManager` migrations.
- **Automated Multi-Market CI/CD:** Push updates from one GitHub repository to Staging (`dev`) and all Production markets (`main`) simultaneously via GitHub Actions and `clasp`, guarded by ESLint, CSpell, Prettier, and Jest coverage gates.

---

## Core Capabilities

| Pillar                      | What You Get                                                                                                                                                                                                                           |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Live Dispatch & Bullpen** | Visual fleet grid, Bullpen shift staging, pre-assigned zones, Rebalance Target Drop-Off Zones, Incoming/Late shift timers, custom shift start/end overrides, and Shift Recovery from audit logs.                                       |
| **Fleet Command & PM**      | Full-screen Fleet Command View with multi-axis filtering, 1-click Oil / Tire Rotation / Tire Replacement / Cleaning logs, Service Tickets with progress notes, Accident reporting, and Retire / Reactivate checklists.                 |
| **Roster & Compliance**     | Weekly Sun–Sat schedule matrix, Open Positions headcount, Employee 360, Drive Test / Fuel / EV charging badges, Driving Restrictions ledger, Samsara violation coaching, daily Sick/NCNS tracking, and offboarding.                    |
| **Reports & Alerts**        | Active Dispatch CSV/JSON export, Day/Shift & Driver History, 4 runnable Fleet Analytics reports (Utilization, Downtime & MTTR, PM & Cleaning, Assets & Leases), branded HTML alerts, Daily Digest, and scheduled weekly/daily reports. |
| **Themes & UX**             | Light, Dark, and 90s Neon themes persisted per browser, 15-second silent multi-tab sync, contextual in-app Help Center, and live `v1.0.0 · STAGING` / `PROD` environment badge.                                                        |

---

## Documentation by Role

End-user guides live in [`docs/`](./docs/) (published via GitHub Pages). Upper-level administration, architecture, integration, and deployment docs live in [`internal-docs/`](./internal-docs/) so operators are not distracted by backend setup.

### End-User & Shift Operations (`docs/`)

- **[Quick Start & Beginner FAQs](./docs/quickstart.md)** — First-shift walkthroughs for dispatchers and leads
- **[Dispatch & Staging](./docs/dispatch.md)** — Bullpen pairing, zones, rebalance targets, and 2-step check-in
- **[Fleet & EV/ICE Maintenance](./docs/fleet.md)** — Fleet Command View, PM logs, service tickets, accidents, and retirement
- **[Employee Roster & Schedule](./docs/roster.md)** — Weekly schedule, restrictions, Samsara coaching, and offboarding
- **[Reports & Audit Log](./docs/reports.md)** — Operational exports, utilization baselines, MTTR, and shift recovery

### Administration, Managers, Integrators & Deployment (`internal-docs/`)

| Audience                   | Guide                                                                    | Covers                                                                                                                                                                  |
| :------------------------- | :----------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admins & Ops Managers**  | **[Admin & Manager Operations](./internal-docs/admin-operations.md)**    | 4-tab Enterprise Settings, White-Label Branding, Hybrid SSO + 6-digit OTP Gate, Admin PIN, Utilization Baselines, Bulk Shift Reset, Unified Notifications & Test Emails |
| **DevOps & Market Leads**  | **[Deployment, CI/CD & Rollout](./internal-docs/deployment.md)**         | GitHub Secrets (`CLASP_CREDENTIALS`, `MARKETS_JSON`), `dev` → `main` SemVer workflow, 10-minute New Market spin-up, banner-free iframe embedding, and system gotchas    |
| **Engineers & Architects** | **[Architecture & Schema v14](./internal-docs/architecture-schema.md)**  | Runtime sequence flows, `LockService` concurrency, 15s sync, complete Google Sheets Schema `v14` column dictionary, and `_HQ_Snapshot` contract                         |
| **Integrators & HQ Teams** | **[Integrator & HQ Sync Guide](./internal-docs/integrator-hq-guide.md)** | Multi-market spoke-and-hub sync (`HQPushBridge.gs`), remote `HQ_Locked_Fields` governance, GitHub Pages docs hosting, and SemVer release management                     |

---

## Quick Start (Local Development)

```bash
# 1. Install dev dependencies (Jest, ESLint, Prettier, CSpell)
npm install

# 2. Run the full quality gate (Lint + Spellcheck + Format Check + Jest Coverage)
npm run check

# 3. Auto-format code, HTML partials, JSON & Markdown
npm run format
```

## License

Licensed under the **Apache-2.0 License**. See `LICENSE` in the repository for details.
