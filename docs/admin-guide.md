# Administration & Enterprise Settings Guide

**Audience:** Operations Managers (OM), Fleet Admins, System Administrators  
**Primary Tabs:** `_Config`, `_HQ_Snapshot`, `Audit_Log`

---

## 1. Access Control (Workspace Editors & Admin PIN)

The **⚙️ Enterprise Settings** modal is protected by a two-tier authorization model (`SettingsManager.gs`):

1. **Google Workspace Auto-Auth (Primary):** If the signed-in user's Google email matches the spreadsheet **Owner** or any **Editor**, Settings opens immediately with no PIN prompt.
2. **Settings Admin PIN (Fallback):** If the user is not a Sheet Editor (or the app is embedded in a cross-origin iframe where Workspace email is unavailable), the app prompts for `Settings_Admin_PIN` stored in `_Config`.
   * Entering a new PIN in **Market & Shifts** updates it and masks the value (`****`) in `Audit_Log`.
   * Leaving the New PIN box blank preserves the existing PIN.

---

## 2. Settings Tabs Reference

### Tab 1: 🏢 Market & Shifts
* **Market ID** (e.g., `DEN-01`), **Market Name** (e.g., `Denver Central`), and **Timezone (IANA)** (e.g., `America/Denver`, `America/Chicago`, `America/New_York`).
* **Require Battery Match on Check-In:** When checked, dispatchers must enter a Check-In Note explaining any discrepancy between Batteries Out and Batteries In.
* **Active Shifts (1–3), Windows, Target Positions & Time Presets:**
  * Check or uncheck **Active in this Market** on Shift 1, Shift 2, or Shift 3 (e.g., uncheck Shift 3 for a 2-shift market running `6–2` and `2–10`). Inactive shifts are automatically removed from the topbar clock, Roster headcount pills, Open Positions, Dispatch selectors, and side-by-side Shift History columns.
  * Set each shift's **Name**, 24-hour **Window Start/End**, and **Target Positions** (drives Roster Open Positions math).
  * Set comma-separated **Shift Time Presets** using either 24h (`06:00-14:00`) or 12h (`6am-2pm, 6:30am-2:30pm`) notation—these populate the quick-pick dropdown in Add/Edit Tech Profile.

* **Fleet Utilization Calculation & Market Baseline:**
  * **Default Formula (`Util_Mode`):** `daily` (`≥1 shift/day = 100%`), `shift_slots` (`shifts ÷ target shifts/day`), or `hours` (`hours ÷ target hours/day`).
  * **Target Shifts / Day (`Util_Target_Shifts_Per_Day`):** Set to `auto` to automatically match the number of enabled shifts (`1–3`), or enter a manual number.
  * **Target Hours / Day (`Util_Target_Hours_Per_Day`):** Default `16` (used in `hours` mode).
  * **Idle Rental Threshold (`Util_Idle_Threshold_Pct`):** Default `30%` (flags rental units below this threshold).
  * **Market Baseline Date (`Util_Baseline_Date`):** Optional `YYYY-MM-DD` floor date so standard `30/60/90d` windows ignore downtime prior to a market-wide adjustment.

### Tab 2: 📧 Health & Alerts (Event-Driven + Daily Operations Digest)
* **Fleet Health Scoring:** Configure **Default Ticket Weight** (`10`), **Green Threshold** (`≥ 80%`), and **Yellow Threshold** (`≥ 60%`).
* **Event Notification Modes:** Independently set **Service Alerts**, **Fleet Add/Retire**, and **Accident Alerts** to `Off`, `Immediate`, `Digest`, or `Both`, with comma-separated recipient lists per department.
* **Daily Digest Hour (`0–23`):** Sets the local hour when the automated daily trigger (`sendDailyDigestEmail`) runs. Saving a new Digest Hour or Timezone automatically reschedules the Apps Script time-driven trigger.

### Tab 3: 🗓️ PM & Schedules (Preventive Maintenance & Recurring Fleet Reports)
* **Preventive Maintenance Intervals:**
  * `Oil Change — ICE (Days)` (default `90`) & `Oil Change — ICE (Miles)` (default `5000`)
  * `Tire Rotation — ICE (Days)` (default `90`) vs. `Tire Rotation — EV (Days)` (default `60`)
  * `Cleaning / Detail (Days)` (default `14`)
  * `Warning Lead (Days)` (default `7` — controls when items switch from `OK` to `Due Soon`)
* **Scheduled Fleet Email Rules:** Runs during the Daily Digest hour and consolidates all due topics into **1 email per recipient** (skipping completely if there are 0 actionable items):
  * **🔧 PM Due / Overdue**, **🧼 Cleaning Schedule**, **⏰ Expiring Plates / Leases**, and **💸 Idle Rentals & Repeat Issues**.
* **📨 Send / Test Enabled Now:** Runs all saved & enabled scheduled rules immediately (`forceSend: true`) and refreshes `_HQ_Snapshot` on demand.
* **Multi-Market HQ Rollup:** Toggle **Auto-update `_HQ_Snapshot` tab daily** so the market's standardized 30-day KPIs stay current for company-wide HQ rollups.

### Tab 4: 📋 Dropdown Lists
Enter **one item per line** (duplicates are automatically stripped on save):
* **👤 Dispatchers:** Use `Full Name | Title` format (e.g., `Riley Chen | OS`).
* **📍 Zones**, **🎯 Shift Focus Options**, **🔧 Service Issue Categories**, **🏢 Rental Agencies / Owners**, **🚐 Vehicle Types**, **🪪 Dispatch Roles** (Col `M`), and **🏷️ Roster Roles** (Col `N` — e.g., `Tech`, `OS`, `Pitmaster`, `OM`, `Lead`; any non-Tech role is grouped into the Roster **Support Group** and excluded from automatic Bullpen shift imports).

---

## 3. Dashboard Audit Log Viewer (`📜 Log`)

Every write operation appends an immutable, structured row to **`Audit_Log`** (Schema `v6`) and is immediately reviewable inside the dashboard:

1. Click **📜 Log** in the topbar (or **📊 Reports → 📜 Audit Log**).
2. Filter by **Search** (driver name, van, actor, field name, or old/new value), **Entity** (`Tech Profile`, `Vehicle`, `Deployment`, `Incident`, `Accident`, `Settings`, `System`), and **Time Window** (`7 / 30 / 90` days or `All Time`).
3. Review each row's **Time**, **Changed By (Actor)** (hover for Google account email), color-coded **Action**, **Target Name**, and visual **Before → After** diff chips (e.g., `Shift: First Shift → Second Shift`).
4. Export the filtered log anytime via **📥 CSV** or **🖨️ PDF**.
