# Administration & Manager Operations Guide

**Audience:** Operations Managers (OM), Fleet Administrators, Market Leads  
**Primary Tabs:** `_Config`, `_HQ_Snapshot`, `Audit_Log`

---

## 1. Access Control & Security Model

FleetTracking uses a two-layer access model separating **Dashboard Access** from **Settings Administration**:

### Dashboard Access Gate (Hybrid SSO + 6-Digit Email OTP)
* **Authorized Users:** Controlled by who is shared on the market's underlying Google Sheet (`Owner`, `Editors`, or `Viewers`). Removing a user from the Google Sheet Share list revokes access immediately.
* **Same-Domain Google Workspace SSO:** Users signed into the same Google Workspace domain as the deployment open the dashboard automatically.
* **Cross-Domain / Personal Gmail Accounts:** Users are presented with the **Sign In Required** overlay (`AuthGate.html` / `Dashboard_App.html`), enter their shared email, and verify with a **6-digit OTP code** (expires in 10 minutes, max 5 attempts; session token valid for 6 hours).
* **Unauthorized Accounts:** Display a generic **`Access Denied — Contact Administrator.`** message without exposing internal spreadsheet details.

### Enterprise Settings Authorization (`SettingsManager.gs`)
1. **Google Workspace Auto-Auth:** If the signed-in user is the Google Sheet **Owner** or an **Editor**, **⚙️ Enterprise Settings** opens immediately with no PIN prompt.
2. **Settings Admin PIN Fallback:** Viewers or cross-origin iframe users are prompted for `Settings_Admin_PIN` stored in `_Config`.
   * Entering a new PIN in **Market & Shifts** updates it and masks the value (`****`) in `Audit_Log`.
   * Leaving the New PIN box blank preserves the existing PIN.

---

## 2. White-Label & Market Branding

All branding is configurable per market in **⚙️ Enterprise Settings → 🏢 Market & Shifts** (stored in `_Config` and auto-seeded by `SchemaManager.gs`):

* **App Brand Name (`App_Brand_Name`):** Defaults to `FleetTracking`. Updates the browser `<title>`, topbar brand title, Sign-In / Access Denied overlays, OTP verification emails, and notification email headers/footers.
* **Brand Accent Color (`App_Accent_Color`):** Defaults to `#00b8cc`. Dynamically overrides `--brand-accent` / `--brand-accent-dark` in the dashboard UI and email accent bars.
* **Market ID & Market Name:** Identifies the market (`MKT-01`, `Denver Central`) in topbar tooltips, email badges, and `_HQ_Snapshot` rollups.

---

## 3. Enterprise Settings Reference (4 Tabs)

### Tab 1: 🏢 Market & Shifts
* **Market & Branding:** `App Brand Name`, `Brand Accent Color`, `Market ID`, `Market Name`, `Timezone (IANA)`, `Require Battery Match on Check-In`, and `New Admin PIN`.
* **Active Shifts (1–3):** Enable/disable individual shifts for 1-, 2-, or 3-shift markets; configure shift names, 24h start/end windows (supports overnight wraparound like `22:00` → `05:00`), target headcount positions, and comma-separated shift time presets (`06:00-14:00` or `6am-2pm`).
* **Late Shift Buffer (`Shift_Late_Buffer_Mins`):** Grace minutes after scheduled shift end before a dispatched van is flagged late.
* **Bulk Shift Reset (`🛑 End All Active Shifts`):** Admin-only action (requires typing `END ALL`) that checks in all active vans, matches `Batteries In = Batteries Out`, marks checklists complete, and returns all vans to `Warehouse (Ready)`.

### Tab 2: 🚐 Fleet & Health
* **Fleet Health Scoring:** Configure `Default Ticket Weight` (default `10`), `Green Threshold` (`≥ 80%`), and `Yellow Threshold` (`≥ 60%`).
* **Preventive Maintenance Intervals:**
  * `Oil Change — ICE (Days)` (`90`) & `Oil Change — ICE (Miles)` (`5000`)
  * `Tire Rotation — ICE (Days)` (`90`) vs. `Tire Rotation — EV (Days)` (`60`)
  * `Cleaning / Detail (Days)` (`14`) & `Warning Lead (Days)` (`7`)
* **Fleet Utilization & Market Baseline:**
  * **Formula:** `Daily (≥ 1 Shift/Day = 100%)`, `Shift Capacity (Shifts / Target)`, or `Run-Time Hours (Hours / Target)`.
  * **Idle Rental Threshold (%):** Defaults to `30%`.
  * **Market Baseline Date:** Optional floor date (`YYYY-MM-DD`) so historical downtime prior to a fleet/schedule reset does not drag down utilization reports.
* **Multi-Market HQ Rollup:** Toggle `HQ_Auto_Snapshot` (`TRUE`/`FALSE`) to refresh `_HQ_Snapshot` daily.

### Tab 3: 📧 Notifications (Unified)
1. **Event-Driven Alerts & Daily Digest:** Independently set **Service Alerts**, **Fleet Add/Retire**, **Accident Alerts**, and **Technician Alerts** (Sick/NCNS, Samsara Violations, Restrictions, Deactivations) to `Off`, `Immediate`, `Digest`, or `Both`, plus the **Daily Digest Hour (`0–23`)**.
2. **Scheduled Fleet Reports:** Configure `Off` / `Daily` / `Weekly` (+ Day) and recipients for **PM Due/Overdue**, **Cleaning Schedule**, **Expiring Plates/Leases**, **Idle Rentals & Repeat Issues**, and **Tech Attendance & Compliance**. Consolidates into 1 email per unique recipient and skips if 0 actionable items (unless triggered manually via **📨 Run Enabled Reports Now**).
3. **Email Branding, Language & Deep Links:** Customize **Header Title**, **Logo Image URL** (rendered on a high-contrast white badge in the dark email header), **Dashboard Web App URL Override**, **Custom Intro Text**, and **Custom Footer Text**.
4. **Test Notifications:** Preview any single alert/report or **All Notifications (10 Tests)** to a test recipient email using the live (even unsaved) branding fields in the modal.

### Tab 4: 📋 Dropdown Lists
One item per line (duplicates stripped on save):
* `Dispatchers` (`Full Name | Title`), `Zones`, `Shift Focus Options`, `Service Issue Categories`, `Rental Agencies / Owners`, `Vehicle Types`, `Dispatch Roles`, and `Roster Roles`.

---

## 4. Auditing & Shift Recovery

* Every write mutation appends an immutable row to **`Audit_Log`** with `Log ID`, `Timestamp`, `User`, `Action`, `Entity`, `Record ID`, `Details`, `Actor`, `Target Name`, and `Changes JSON`.
* **Shift Recovery:** Deleting a shift (`DELETE_SHIFT_PERMANENT`) stores a `RECOVERY_JSON:{...}` payload in `Audit_Log`. Admins can restore the shift from **📜 Log → ♻️ Recover Shift**.
