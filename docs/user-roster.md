# Employee Roster, Weekly Schedule & Compliance Administration

**Document ID:** `SOP-HR-003`  
**Audience:** Operations Managers (OM), Operations Supervisors (OS), Trainers, HR Partners  
**Primary Tabs:** `Tech_Profiles`, `Restriction_Log`, `Samsara_Log`, `Tech_Notes_Log`, `Attendance_Log`, `Accidents_Log`, `Deployments`, `Audit_Log`

---

## 1. Purpose & Scope

Governs the full-screen **👥 Employee Roster & Weekly Schedule** workspace, open position headcount tracking, shift time presets, technician onboarding, `⚠️ Needs Training` and certification badges, daily attendance logging, Driving Restrictions, Samsara safety coaching, **Employee 360** performance metrics, and offboarding.

---

## 2. Full-Screen Weekly Schedule & Open Positions

Click **👥 Roster** in the topbar to open the full-screen master schedule (click **✖ Exit Roster** to return):

* **Weekly Sun–Sat Schedule Matrix:** Displays every active technician's scheduled days (`ON` in green) and days off (`X` in red), with a bottom **Scheduled Headcount by Day** summary row.
* **Technicians vs. Support Group Separation:** Employees are tagged with a configurable **Roster Role** (`Tech`, `OS`, `Pitmaster`, `OM`, `Lead` from `_Config` Col `N`). Non-Tech roles display in a dedicated **🛡️ Support Group** section with their own headcount tally and daily summary row so they never skew Tech Open Positions or Bullpen shift imports.
* **Live Headcount & Open Positions KPI Strip:** Tracks active headcount (`Full-Time` vs. `Part-Time`), total open slots, and per-shift filled vs. target pills (e.g., `🌅 First: 18/20 (2 Open)`), automatically reflecting whichever shifts (1, 2, or 3) are enabled for your market in **⚙️ Enterprise Settings**.
* **Show Open Positions Toggle:** Displays unfilled `⬜ OPEN POSITION #1` placeholder rows for each active shift. Click **➕ Fill** on any open row to open **Add New Tech** pre-filled with that shift.
* **Search, Filter & Sort:** Filter by **Employee Name**, **Shift**, **Working Day** (*On Sunday* … *On Saturday*), **Employment Type** (`Full-Time` / `Part-Time`), **Flags** (`⚠️ Needs Training`, `🛑 Restricted`, `🚨 Samsara Violation`), and **Show Inactive**; sort by **Shift & Start Time**, **Name (A–Z)**, or **FT / PT First**.
* **Exports:** Click **📥 Export CSV** (respecting the **Show Open Positions** toggle) or **🖨️ Print** for a clean schedule handout.

---

## 3. Adding & Editing Technician Profiles (Shift Presets & Day Toggles)

1. Click **➕ Add New Tech** (or click **✏️ Edit** on any employee row).
2. Set **Name**, **Phone**, **HR Status**, **Current Status**, **Shift** (lists only your market's active shifts), and **Employment Type** (`Full-Time` or `Part-Time`).
3. Choose a **Shift Time Preset** from your market's configured list (e.g., `5:00am–1:00pm`, `6:00am–2:00pm`, `2:00pm–10:00pm`) or type custom Start/End times.
4. Click the interactive **Sun–Sat** day pills to toggle working days (Green = Working, Red `✕` = Off).
5. Keep **Certifications & Flags** current—these drive badges across Roster, Employee 360, Staging, Driver Search, and Van 360:
   * **✅ Passed Drive Test** (required before solo dispatch)
   * **💳 Coast Fuel Card** (fuel card enrolled)
   * **🔋 EVGo Enabled** (EV charging access)
   * **⚡ Go-Fast Tech** (specialized certification)
   * **🎓 Trainer** (authorized to run Training Shifts)
   * **⚠️ Needs Training** (displays a yellow warning badge across all cards until cleared)
6. Click **Save Profile**. New hires log `CREATE_TECH` and edits log `EDIT_TECH` with structured Before → After diffs and your On-Desk actor name in **📜 Audit Log**.

---

## 4. Employee 360 Profile & Performance Metrics

Click any employee's name in the Roster to open their 3-tab **Employee 360** modal:

* **Overview & Schedule:** Shift, Shift Times, FT/PT type, Sun–Sat schedule bar, all certifications/flags, Admin Notes, and quick **✏️ Edit Profile**.
* **Metrics & Compliance:** Server-computed totals (`getTechProfileMetrics`) for **Total Shifts** (All-Time & 30d), **Total Hours Worked**, **Batteries Moved**, **Accidents Reported** (`Accidents_Log`), **Sick / NCNS Call-Offs** (`Attendance_Log`), and **Past & Present Driving Restrictions** (`Restriction_Log`).
* **Past Shifts:** Scrollable table of their most recent 50 shifts (Date, Shift, Primary vs. Co-Driver role, Partner, Van, Zone, Focus, and Out/In times).

---

## 5. Managing Driving Restrictions (Co-Driver Only Holds)

Driving Restrictions prevent a technician from being dispatched as a **Primary Driver** while still allowing them to ride as a **Co-Driver / Trainee**.

1. Open the tech's profile → click **🛑 Manage Driving Restriction**.
2. **Placing a Restriction:** Enter the required **Reason for Restriction** and click **🛑 Place on Driving Restriction**.
3. **Lifting a Restriction:** Enter a mandatory **Resolution / Lift Note** and click **✅ Lift Restriction**.
4. **Audit Ledger:** Every restriction and lift is permanently stored in `Restriction_Log` and mirrored to **📜 Audit Log**.

---

## 6. Dedicated Samsara Violations (`Samsara_Log`) & Running Notes (`Tech_Notes_Log`)

Restrictions (**🛑**), Samsara Violations (**🚨**), and Running Notes (**📝**) are accessible in 1 click from Roster rows, Employee 360, and active Van 360 → Driver tabs. Each event stores its own dedicated note and resolution note permanently for historical review.

### Coaching Samsara Violations

1. Open the tech's profile → click **🚨 Manage Samsara Violations**.
2. Select **Yes, Active Violation** and enter a concise **Flagged Issue Summary**. A red `SAMSARA VIO` badge displays in Roster, Staging, and Driver Search.
3. Once coached, reopen and click **✅ Coached (Clear)** to clear the active flag and append `Samsara Coached on [Date]` to Admin Notes.

---

## 7. Daily Attendance & Offboarding

* **Call-Offs (Sick / NCNS):** Record from the Bullpen or Tech Profile for **today only** (`Attendance_Log`); permanent `Available` status resets automatically the next day.
* **Deactivation / Offboarding:** Open the tech's profile → **🚫 Deactivate / Terminate** → enter Reason. Sets `Status = Inactive` and `HR Status = Terminated`, hides them from active views, logs Before → After changes to **📜 Audit Log**, and preserves 100% of past shift and compliance history (viewable via **Show Inactive** or **📊 Reports → Driver History**).
