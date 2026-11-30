# Architecture, Low-Level Process Flows & Schema v8

This document provides the technical blueprint for **VEO Dispatch**—including low-level runtime process flows, concurrency & sync design, the complete Google Sheets Schema `v8` dictionary, and the standardized `_HQ_Snapshot` rollup contract (`v1.0`).

---

## 1. High-Level Spoke-and-Hub Architecture

Each city market operates as an isolated Google Sheet + Apps Script Web App ("Spoke") synced from a single GitHub repository (`fr1t2/FleetTracking`). Daily, each market writes a normalized 30-day metrics row to `_HQ_Snapshot` for future company-wide **VEO Command HQ** aggregation ("Hub").

```mermaid
flowchart LR
  GH["GitHub Repo (dev / main)"] -->|ESLint + CSpell + Prettier + Jest| CI["GitHub Actions CI/CD"]
  CI -->|clasp push + deploy| M1["Market Sheet: DEN-01"]
  CI -->|clasp push + deploy| M2["Market Sheet: AUS-01"]
  CI -->|clasp push + deploy| M3["Market Sheet: Staging"]

  M1 -->|Daily _HQ_Snapshot JSON| HQ["VEO Command HQ Rollup"]
  M2 -->|Daily _HQ_Snapshot JSON| HQ
```

---

## 2. Low-Level Process Flows

### A. Initial Page Load, Auto-Migration & 15-Second Multi-Tab Sync

```mermaid
sequenceDiagram
  participant UI as Browser (Dashboard_App.html)
  participant WA as WebApp.gs
  participant SM as SchemaManager.gs
  participant NM as NotificationManager.gs
  participant GS as Google Sheets + CacheService

  UI->>WA: doGet() -> include('ui/*')
  WA-->>UI: Rendered HTML + CSS + JS partials
  UI->>WA: getDashboardState()
  WA->>SM: ensureSchemaUpToDate_()
  alt SCHEMA_VERSION < 8
    SM->>GS: Acquire ScriptLock -> run v1..v8 stanzas -> set SCHEMA_VERSION=8
  end
  WA->>GS: Read _Config, Vehicles (32 cols), Tech_Profiles, Deployments, Incidents, Accidents, Restrictions
  WA->>NM: ensureDailyDigestTrigger_()
  WA-->>UI: JSON state + stateVersion
  loop Every 15 seconds (when tab visible)
    UI->>WA: getStateVersion()
    WA->>GS: Check ScriptCache / ScriptProperties
    alt serverVer !== lastStateVersion
      UI->>WA: loadData(true) (silent refresh)
    end
  end
```

### B. Concurrent Dispatch Checkout (`DispatchManager.gs`)

Prevents two dispatchers from double-booking the same van or dispatching an Out of Service vehicle:

```mermaid
sequenceDiagram
  participant D as Dispatcher UI
  participant DM as DispatchManager.gs
  participant LS as LockService
  participant GS as Google Sheets

  D->>DM: processDispatchCheckout(payload)
  DM->>LS: lock.tryLock(10000)
  alt Lock Timeout
    DM-->>D: throw Error('System is busy...')
  else Lock Acquired
    DM->>GS: Re-read Vehicles status for rentalId
    alt Status === Dispatched or Out of Service
      DM->>LS: releaseLock()
      DM-->>D: throw Error('CONFLICT: Van was just dispatched/OOS...')
    else Status === Warehouse (Ready)
      DM->>GS: Auto-complete any prior active shift for Primary Driver
      DM->>GS: Append row to Deployments (Cols A-AG)
      DM->>GS: Update Vehicles (Status=Dispatched, Zone, Driver)
      DM->>GS: Clear Primary & Co-Driver from Tech_Profiles Bullpen (Col S)
      DM->>GS: logAudit() -> bumpStateVersion_()
      DM->>LS: releaseLock()
      DM-->>D: { success: true }
    end
  end
```

### C. Scheduled Fleet Alerts & Daily `_HQ_Snapshot` (`NotificationManager.gs` + `AnalyticsManager.gs`)

```mermaid
flowchart TD
  T["Daily Time-Driven Trigger (Digest Hour)"] --> D["sendDailyDigestEmail()"]
  D --> OPS["Send 24h Operations Digest (Open Tickets, Fleet Add/Retire, Accidents)"]
  D --> SCH["sendScheduledFleetReports()"]
  SCH --> HQ{"HQ_Auto_Snapshot == TRUE?"}
  HQ -->|Yes| SNAP["writeHqSnapshot_() -> Updates _HQ_Snapshot row 2"]
  HQ -->|No| MET["getMarketFleetMetrics(30d)"]
  SNAP --> EVAL["Evaluate Cadence (Daily / Weekly Day) for PM, Clean, Expiry, Idle"]
  MET --> EVAL
  EVAL --> CONS["Consolidate 1 HTML email per unique recipient"]
  CONS --> SEND{"Actionable items > 0 or forceSend?"}
  SEND -->|Yes| MAIL["MailApp.sendEmail()"]
  SEND -->|No| SKIP["Skip (zero noise)"]
```

---

## 3. Complete Google Sheets Schema (`v3`)

All new columns and tabs are provisioned automatically and idempotently by `src/SchemaManager.gs`.

### `Vehicles` (33 Columns: `A`–`AG`)

| Col # | Letter | Header | Schema | Notes / Canonical Values |
| :---: | :---: | :--- | :---: | :--- |
| 1–9 | `A`–`I` | Name, Rental ID, Agency, Model, VIN, Plate, Plate Exp, Samsara Serial, Samsara Link | Core | `Rental ID` (`B`) is the immutable primary key. |
| 10–18 | `J`–`R` | Status, Pickup Date, Service #, Zone, Driver, Last Service, Notes, Updated By, Updated TS | Core | Status: `Warehouse (Ready)` \| `Dispatched` \| `Out of Service` \| `Decommissioned`. |
| 19–24 | `S`–`X` | Addons, Coast, Vehicle Type, Last Oil Date, Last Oil Miles, Last Tires Date | Core | `Coast`: `Yes` \| `No`. |
| 25 | `Y` | `Lifecycle / Retired Notes` | `v1` | Timestamped append-only retire / un-retire checklists. |
| 26 | `Z` | `Powertrain` | `v2` | Canonical: `ICE` \| `EV` \| `Hybrid`. |
| 27 | `AA` | `Ownership Type` | `v2` | Canonical: `Owned` \| `Leased` \| `Rental`. |
| 28 | `AB` | `Contract End Date` | `v2` | `YYYY-MM-DD`; triggers 30-day expiry alerts. |
| 29 | `AC` | `Odometer` | `v2` | Auto-advances when higher mileage is logged on Oil or Tire Rotation. |
| 30 | `AD` | `Last Tire Rotation` | `v2` | `YYYY-MM-DD`; evaluated against 60d (EV) or 90d (ICE). |
| 31 | `AE` | `Last Cleaned Date` | `v2` | `YYYY-MM-DD`; evaluated against `PM_Clean_Days` (default 14d). |
| 32 | `AF` | `Last Cleaned By` | `v2` | Dispatcher, technician, or wash vendor name. |
| 33 | `AG` | `Util Baseline Date` | `v7` | Optional `YYYY-MM-DD` floor; clamps utilization start date post-adjustment. |

### `Deployments` (33 Columns: `A`–`AG`)
* `A`–`U`: `ID`, `Date`, `Shift`, `Vehicle`, `Rental ID`, `Primary Tech`, `Zone(s)`, `Focus/Goals`, `Battery Out`, `Status`, `Time Out`, `Time In`, `Logged By`, `Timestamp`, `Co-Driver`, `Training`, `E-Key`, `Batteries In`, `E-Key Returned`, `Dispatch Notes`, `Check-In Notes`.
* `V`–`AC` (22–29): Shift Baseline counts (`DM`, `ER`, `IB`, `ID`, `LB`, `OF`, `RT`, `TK`).
* `AD`–`AG` (30–33, `v1`): `Role`, `Dispatched By`, `Shift Change Log` (Progression), `End Shift Checklist`.

### `Incidents_Service` (16 Columns: `A`–`P`)
* `A`–`M`: `ID`, `Date Reported`, `Vehicle`, `Rental ID`, `Category`, `Description`, `OOS (YES/NO)`, `Issue Summary`, `Resolution`, `Date Resolved`, `Resolved By`, `Logged By`, `Timestamp`.
* `N`–`P` (14–16, `v1`): `Severity` (`Minor` | `OOS`), `Impact Weight` (`0–100`), `Progress Notes` (timestamped updates).

### Supporting Operational Tabs
* **`Tech_Profiles` (`A`–`U`):** Core profile, schedule, certifications, `Needs Training` (Col `R`), JSON Bullpen staging payload (Col `S`), **`Employment Type`** (`Full-Time` | `Part-Time`, Col `T` / `v4`), and **`Roster Role`** (`Tech` | `OS` | `Pitmaster` | `OM` | `Lead`, Col `U` / `v8`).
* **`Attendance_Log` (`A`–`G`, `v1`):** Daily Sick / NCNS / Reverted attendance log.
* **`Restriction_Log` (`A`–`I`, `v1`):** Permanent ledger of Driving Restrictions and Lifts (dedicated reason + lift resolution note).
* **`Samsara_Log` (`A`–`I`, `v8`):** Permanent ledger of Samsara Violations (`Violation ID`, `Tech Name`, `Status`, `Date Logged`, `Violation Note`, `Logged By`, `Date Resolved`, `Resolution Note`, `Resolved By`).
* **`Tech_Notes_Log` (`A`–`E`, `v8`):** Permanent timestamped running notes per technician (`Note ID`, `Timestamp`, `Tech Name`, `Note`, `Logged By`).
* **`Accidents_Log` (`A`–`L`, `v1`):** Dedicated accident reports with driver, report #, damage location, and optional linked Service Ticket ID.
* **`Audit_Log` (`A`–`J`, `v6`):** Immutable structured audit trail — `Log ID`, `Timestamp`, `User Email`, `Action Type`, `Target Entity`, `Record ID`, `Details / Change Delta`, **`Actor`** (Col `H`), **`Target Name`** (Col `I`), and **`Changes JSON`** (`[{ field, old, new }]`, Col `J`). Queried by `queryAuditLog()` for the dashboard viewer.
* **`_Config` (`A`–`B` + Dropdown Columns `D`–`N`, including Col `N` `Roster Roles` / `v8`):** Market settings, Shift Windows, Health thresholds, PM intervals (`v2`), Scheduled Alert rules & `HQ_Auto_Snapshot` (`v3`), Shift Target Positions (`Shift_1..3_Positions`, `v4`), Configurable Active Shifts & Time Presets (`Shift_1..3_Enabled`, `Shift_1..3_Presets`, `v5`), Utilization calculation & baseline settings (`Util_*`, `v7`), and dropdown lists.

---

## 4. Standardized `_HQ_Snapshot` Contract (`v1.0`)

`AnalyticsManager.gs → writeHqSnapshot_()` maintains a single latest rollup row on Row 2 of `_HQ_Snapshot`:

| Col | Field | Description |
| :--- | :--- | :--- |
| `A`–`D` | `Market ID`, `Market Name`, `Generated At`, `Contract Version` | Market identity & ISO timestamp (`contractVersion: "1.0"`). |
| `E`–`L` | `Active Fleet`, `Avg Util %`, `Fleet Health %`, `OOS Count`, `Avg MTTR (Days)`, `PM Compliance %`, `Idle Rentals`, `Expiring Docs` | Flat numeric KPIs ready for direct Looker Studio / HQ Sheet ingestion. |
| `M` | `Full JSON` | Complete `getMarketFleetMetrics()` JSON payload (`summary`, `byPowertrain`, `byOwnership`, `mttrByAgency`, and normalized `vehicles[]`). |
