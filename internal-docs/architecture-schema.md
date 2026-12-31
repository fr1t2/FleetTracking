# Architecture, Process Flows & Schema v14 Reference

**Audience:** Engineers, System Architects, Technical Administrators

This document describes the runtime architecture, concurrency model, multi-tab sync, complete Google Sheets **Schema `v14`** dictionary, and the `_HQ_Snapshot` rollup contract.

---

## 1. Spoke-and-Hub Architecture

Each market runs as an isolated Google Sheet + Apps Script Web App ("Spoke") deployed from this repository. Markets can optionally publish daily KPIs to `_HQ_Snapshot` and push real-time vehicle updates to a central HQ sheet via `HQPushBridge.gs`.

```text
GitHub Repo (dev / main)
  └── GitHub Actions (ESLint -> CSpell -> Prettier -> Jest -> stamp-build-info)
        ├── clasp push/deploy (staging) ──> Market Sheet (Staging)
        └── clasp push/deploy (prod)    ──> Market Sheets (DEN-01, AUS-01, ...)
                                                │
                                                ├── Daily _HQ_Snapshot (AnalyticsManager.gs)
                                                └── Instant Vehicle Push (HQPushBridge.gs)
```

---

## 2. Core Runtime Flows

### A. Page Load, Auth Gate & 15-Second Sync
1. `doGet(e)` in `WebApp.gs` runs `checkDashboardAuth_(authToken)`:
   * Checks `Session.getActiveUser().getEmail()` (same-domain SSO) or `AUTH_SESSION_<token>` in `CacheService` (6-digit email OTP).
   * Compares against `getAuthorizedSheetUsers_(ss)` (Sheet Owner + Editors + Viewers).
   * Denied accounts receive `AuthGate.html` (`Access Denied — Contact Administrator.`); unauthenticated cross-domain accounts receive `Dashboard_App.html` with the Sign-In overlay active.
2. `getDashboardState(authToken)` runs `ensureSchemaUpToDate_()` (fast-exits in `<5ms` once `SCHEMA_VERSION === 14`), reads all operational tabs, ensures the daily digest trigger (`ensureDailyDigestTrigger_()`), and returns JSON with `stateVersion` and `buildInfo`.
3. Every 15 seconds (while the browser tab is visible), the client polls `getStateVersion()`; if the server version changed, `loadData(true)` silently refreshes the UI.

### B. Concurrent Dispatch Checkout (`DispatchManager.gs`)
* Acquires `LockService.getScriptLock().tryLock(10000)`.
* Re-reads `Vehicles` status inside the lock to prevent double-booking or dispatching an `Out of Service` van.
* Auto-completes any prior active shift for the primary driver, appends the new row to `Deployments`, updates `Vehicles`, clears Bullpen staging in `Tech_Profiles`, logs to `Audit_Log`, bumps `stateVersion`, and optionally pushes status to HQ (`pushVehicleStatusToHQ_`).

### C. Idempotent Schema Migrations (`SchemaManager.gs`)
* `CURRENT_SCHEMA_VERSION = 14`.
* Uses double-checked `ScriptLock` + `PropertiesService` (`SCHEMA_VERSION`).
* Migrations (`v1` → `v14`) run sequentially and idempotently using `ensureTab_`, `ensureColumnHeader_`, `ensureConfigKey_`, and `ensureConfigListColumn_`—never overwriting existing market data.

---

## 3. Google Sheets Schema (`v14`)

### `Vehicles` (34 Columns: `A–AH`)
* **`A–I` (1–9):** `Name`, `Rental ID` (immutable primary key), `Agency`, `Model`, `VIN`, `Plate`, `Plate Exp`, `Samsara Serial`, `Samsara Link`
* **`J–R` (10–18):** `Status` (`Warehouse (Ready)` | `Dispatched` | `Out of Service` | `Decommissioned`), `Pickup Date`, `Service #`, `Zone`, `Driver`, `Last Service`, `Notes`, `Updated By`, `Updated TS`
* **`S–X` (19–24):** `Addons`, `Coast`, `Vehicle Type`, `Last Oil Date`, `Last Oil Miles`, `Last Tires Date`
* **`Y` (25, v1):** `Lifecycle / Retired Notes`
* **`Z–AF` (26–32, v2):** `Powertrain` (`ICE` | `EV` | `Hybrid`), `Ownership Type` (`Owned` | `Leased` | `Rental`), `Contract End Date`, `Odometer`, `Last Tire Rotation`, `Last Cleaned Date`, `Last Cleaned By`
* **`AG` (33, v7):** `Util Baseline Date`
* **`AH` (34, v12):** `Target Zone` (Rebalance drop-off target)

### `Deployments` (36 Columns: `A–AJ`)
* **`A–U` (1–21):** `ID`, `Date`, `Shift`, `Vehicle`, `Rental ID`, `Primary Tech`, `Zone(s)`, `Focus / Goals`, `Battery Out`, `Status`, `Time Out`, `Time In`, `Logged By`, `Timestamp`, `Co-Driver`, `Training`, `E-Key`, `Batteries In`, `E-Key Returned`, `Dispatch Notes`, `Check-In Notes`
* **`V–AC` (22–29):** Shift Baseline counts (`DM`, `ER`, `IB`, `ID`, `LB`, `OF`, `RT`, `TK`)
* **`AD–AG` (30–33, v1):** `Role`, `Dispatched By`, `Shift Change Log`, `End Shift Checklist`
* **`AH` (34, v12):** `Target Zone`
* **`AI–AJ` (35–36, v13):** `Custom Start`, `Custom End`

### `Incidents_Service` (16 Columns: `A–P`)
* **`A–M` (1–13):** `ID`, `Date Reported`, `Vehicle`, `Rental ID`, `Category`, `Description`, `OOS`, `Issue Summary`, `Resolution`, `Date Resolved`, `Resolved By`, `Logged By`, `Timestamp`
* **`N–P` (14–16, v1):** `Severity`, `Impact Weight`, `Progress Notes`

### Supporting Tabs
* **`Tech_Profiles` (`A–U`):** Profile, shift/schedule, certifications, flags, `Staged JSON` (`S`/19), `Employment Type` (`T`/20, v4), `Roster Role` (`U`/21, v8).
* **`Attendance_Log` (`A–G`, v1):** Daily Sick / NCNS / Reverted log.
* **`Restriction_Log` (`A–I`, v1):** Permanent Driving Restriction & Lift ledger.
* **`Accidents_Log` (`A–L`, v1):** Accident reports with optional linked Service Ticket ID.
* **`Samsara_Log` (`A–I`, v8):** Active and resolved Samsara safety violations.
* **`Tech_Notes_Log` (`A–E`, v8):** Timestamped technician admin/coaching notes.
* **`Audit_Log` (`A–J`, v6):** `Log ID`, `Timestamp`, `User`, `Action`, `Entity`, `Record ID`, `Details`, `Actor`, `Target Name`, `Changes JSON`.
* **`_Config` (`A–B` + Dropdown Columns `D–N`):** Key/value market configuration (including `App_Brand_Name`, `App_Accent_Color`, `HQ_Locked_Fields`, `HQ_Master_Sheet_ID`, `Shift_Late_Buffer_Mins`, and `Notify_Email_*`) plus configurable dropdown lists.

---

## 4. `_HQ_Snapshot` Contract (`v1.0`)

`AnalyticsManager.gs → writeHqSnapshot_()` writes the latest market rollup to Row 2 of `_HQ_Snapshot`:
* **`A–D`:** `Market ID`, `Market Name`, `Generated At` (ISO), `Contract Version` (`1.0`)
* **`E–L`:** `Active Fleet`, `Avg Util %`, `Fleet Health %`, `OOS Count`, `Avg MTTR (Days)`, `PM Compliance %`, `Idle Rentals`, `Expiring Docs`
* **`M`:** Full `getMarketFleetMetrics()` JSON payload (`summary`, `byPowertrain`, `byOwnership`, `mttrByAgency`, and normalized `vehicles[]`).
