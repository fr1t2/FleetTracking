# VEO Dispatch — Documentation Portal

Welcome to the official operations, administration, and engineering documentation for **VEO Dispatch** (Schema `v8` • HQ Contract `v1.0`).

Use the **search bar** in the left sidebar to jump straight to any procedure, schema column, error message, or workflow—or start with your role below.

---

## Choose Your Guide

| Role | Where to Start | What You'll Learn |
| :--- | :--- | :--- |
| **🚀 Dispatchers & Leads** | [Shift Staging & Dispatch](user-dispatch.md) | On-Desk selection, Bullpen staging, Solo/Double-Up math, dispatching vans, mid-shift edits, 2-step check-in, Oppenheimer exports, and Shift History. |
| **🚐 Fleet Managers** | [Fleet View, PM & Lifecycle](user-fleet.md) | Full-screen Fleet Command View, adding a new van, EV vs. ICE maintenance, Oil/Tire Rotation/Cleaning logs, Service tickets, Accidents, Retiring/Unretiring, and 4 Fleet Reports. |
| **👥 Supervisors & HR** | [Roster, Schedule & Compliance](user-roster.md) | Full-screen Weekly Sun–Sat Schedule, Open Positions & `+ Fill`, Shift Time Presets, FT/PT tracking, `⚠️ Needs Training`, Driving Restrictions, Samsara coaching, and Employee 360 metrics. |
| **⚙️ Operations Admins** | [Admin & Enterprise Settings](admin-guide.md) | Workspace Editor vs. Admin PIN auth, Configurable Active Shifts (1–3) & Presets, Health thresholds, PM intervals, Scheduled Email Rules, `_HQ_Snapshot`, Dropdown Lists, and the Dashboard Audit Log Viewer. |
| **🧬 Engineers & Architects** | [Architecture, Flows & Schema](architecture-schema.md) | Low-level Mermaid sequence diagrams, concurrency locks, 15s sync, complete Google Sheet Schema `v8` column map, and HQ Rollup JSON contract. |
| **🛰️ DevOps / Market Rollout** | [Initial & Market Deployment](deployment.md) | One-time `clasp` + GitHub Actions setup, ESLint/CSpell/Prettier/Jest quality gates, Schema migrations, 10-minute New Market spin-up, and banner-free embedding. |

---

## System Snapshot

* **Current Schema Version:** `v6` (auto-migrated via `src/SchemaManager.gs`)
* **HQ Rollup Contract:** `v1.0` (`_HQ_Snapshot` + `getMarketFleetMetrics()`)
* **UI Architecture:** Modular Google Apps Script `include()` partials (`src/ui/*.html`) + Dedicated In-App Help Center (`JS_Help_Docs.html`)
* **Themes:** Light (`🌙`), Dark (`🛸`), and **90s Neon UFO** (`☀️`)
* **Quality Gate:** ESLint + CSpell + Prettier + Jest Integration Suite (`npm run check`)
