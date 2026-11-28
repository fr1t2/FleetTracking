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
* **Shift Windows (24-Hour `HH:mm`):** Defines Shift 1, Shift 2, and Shift 3 names and start/end windows (supports overnight wraparound such as `22:00` → `05:00`). Drives the live shift pill in the topbar and default shift selector.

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
  * **🔧 PM Due / Overdue:** Oil (ICE) and Tire Rotation items due soon or overdue.
  * **🧼 Cleaning Schedule:** Vehicles overdue, due soon, or never logged for cleaning.
  * **⏰ Expiring Plates / Leases:** Plates or lease/rental contracts expiring within 30 days.
  * **💸 Idle Rentals & Repeat Issues:** Rentals `< 30%` utilized (30d) and vehicles with `≥ 3` tickets in 90 days.
* **📨 Send / Test Enabled Now:** Runs all saved & enabled scheduled rules immediately (`forceSend: true`) and refreshes `_HQ_Snapshot` so admins can verify delivery on demand.
* **Multi-Market HQ Rollup:** Toggle **Auto-update `_HQ_Snapshot` tab daily** so the market's standardized 30-day KPIs stay current for company-wide HQ rollups.

### Tab 4: 📋 Dropdown Lists
Enter **one item per line** (duplicates are automatically stripped on save):
* **👤 Dispatchers:** Use `Full Name | Title` format (e.g., `Jane Doe | OS`).
* **📍 Zones:** Standard zones and OZ groups (`All Zones` is always prepended automatically).
* **🎯 Shift Focus Options**, **🔧 Service Issue Categories**, **🏢 Rental Agencies / Owners**, **🚐 Vehicle Types**, and **🪪 Dispatch Roles**.

---

## 3. Auditing & Change History

Every write operation across Dispatch, Fleet, Roster, and Settings appends an immutable row to **`Audit_Log`** containing:
`Log ID | Timestamp | User Email | Action Type | Target Entity | Record ID | Details / Change Delta`.
