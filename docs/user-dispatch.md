# Shift Staging, Deployment & End-of-Shift Check-In

**Document ID:** `SOP-OPS-002`  
**Audience:** Dispatchers, Leads, Operations Supervisors (OS), Operations Managers (OM)  
**Primary Tabs:** `Deployments`, `Vehicles`, `Attendance_Log`

---

## 1. Purpose & Scope

Defines the end-to-end daily shift workflow: setting the active desk dispatcher, staging incoming technicians in the Bullpen, assigning vans and zones, logging mid-shift reassignments, verifying end-of-shift returns, and running operational reports and Oppenheimer exports.

---

## 2. Pre-Shift Setup (Start of Desk Coverage)

1. Confirm the topbar displays the correct **Market Date** and **Current Shift**.
2. Select your name in the **👤 On Desk** dropdown. If left blank, a red warning banner persists and all dispatch, edit, service, and check-in actions are blocked.
3. *(Optional)* Click the theme toggle button in the topbar to cycle between **Light (`🌙`)**, **Dark (`🛸`)**, and **90s Neon UFO (`☀️`)**. Your choice is saved automatically per browser.
4. Click **🚀 Staging** to open the split Active Fleet + Bullpen workspace.

> **Retired Vans Hidden by Default:** Retired (`Decommissioned`) vans never clutter the main dashboard or Staging grid. To view or reactivate a retired van, open **🚐 Fleet** and check **Show Retired**.

---

## 3. Staging the Incoming Shift (The Bullpen)

1. In the bottom Bullpen pane, click **➕ Stage Shift**.
2. Select the upcoming shift, check off all scheduled technicians, and click **Stage Selected Techs**.
3. Review the live pairing KPI pill in the Bullpen header:
   * **✅ Solo OK:** Enough `Warehouse (Ready)` vans for every staged tech to drive solo.
   * **👥 Double-Up: X vans:** More staged techs than ready vans; pair 2 techs in `X` vans.
   * **🚨 Double All • X Short:** Even doubling every ready van leaves `X` techs without a seat—escalate to Fleet/OM immediately.
4. *(Optional)* Click any staged tech card to **Pre-Assign Zone(s)** before they arrive, or mark them **🤢 Sick** / **🚨 NCNS** (logged to `Attendance_Log` for today only; click again to **↩️ Revert Call-off** if they arrive late).
5. To leave Staging at any time, click **✖ Exit Staging** right next to **Clear** and **Stage Shift** in the Bullpen header (or click **🔙 Exit Staging** in the topbar).

---

## 4. Dispatching a Vehicle

1. **From Staging:** Drag a tech card from the Bullpen onto any Ready van (on touch/mobile, tap the tech → **🚀 Assign to Van** → tap the van).  
   **From Main Dashboard:** Click any green `Warehouse (Ready)` van card.
2. Verify **Primary Driver**. If the driver has an active Driving Restriction, a red modal blocks dispatch until an authorized manager enters a resolution note to lift the hold.
3. Add a **Co-Driver / Trainee** if doubling up or running a training shift (check **Training Shift** if applicable).
4. Set **Shift**, **Role** (`🔧 Technician`, `🧭 Rover`, etc.), **E-Key Number**, **Zone(s)**, **Primary Shift Focus**, and **Battery Out**.
5. Enter the **Shift Baseline** counts (`Damaged`, `Error`, `IoT Batt`, `Idle`, `Low Batt`, `Offline`, `Retrieval`, `Ticket`) capturing the starting state of the assigned zone(s).
6. Add any **Dispatch Notes** and click **🚀 Dispatch Now**. The van turns cyan (`Dispatched`), the tech(s) clear from the Bullpen, and `Dispatched By` is stamped automatically.

> **Dropping a Tech onto an Already-Dispatched Van:** A prompt asks whether to **👥 Add as Co-Driver (Current Shift)** or **🔄 End Current Shift & Re-Issue Van (New Shift)** (which walks through End-of-Shift check-in for the outgoing driver first).

---

## 5. Mid-Shift Edits & Shift Progression Tracking

1. Click any Dispatched van card to view **Active Shift Details** (Drivers, Zone, Shift, Out Since, Focus, Battery Out, E-Key, Dispatched By, Shift Baseline, and Shift Progression).
2. Click **✏️ Edit Shift** to update **Zone(s)**, **Shift Focus**, **Co-Driver**, **Role**, **Battery Out**, **Shift Baseline**, or **Notes**.
3. **Primary Driver Lock:** Primary Driver is read-only mid-shift. If a different primary driver takes the van, end the current shift first and open a new dispatch.
4. Every change to Zone, Focus, Co-Driver, Role, or Battery Out is timestamped with your name and appended to the **Shift Progression** timeline (`[14:10 - Riley Chen (OS)] Zone: 1A → 1C`).

---

## 6. Monitoring Zone Coverage

Click the **📍 Zones: X/Y** KPI pill at any time to open **Active Zone Coverage**:
* Displays a sorted table of every covered zone, van, driver, focus, and role (click any row to jump directly into that van's modal).
* Lists all **Uncovered Standard Zones** at the bottom so dispatchers can immediately close coverage gaps.

---

## 7. Ending a Shift (2-Step Check-In & Safety Confirmation)

1. Open the Dispatched van card and click **🛑 End Shift**.
2. **Step 1 — Check-In Details:**
   * Compare **Batteries Out** against **Batteries In**. If `Require Battery Match` is enabled in Settings and counts differ, a reason in **Check-In Notes** is mandatory.
   * Select **E-Key Returned** (`Yes` / `No` / `N/A`).
   * Verify **🧰 Tools / Tool Bag Returned** and **🧹 Van Clean & Trash Removed**.
   * Check **🔧 Report a Van Issue after Check-In** if the driver reports damage or mechanical trouble (auto-launches the Maintenance modal immediately after check-in).
   * Click **Complete Shift**.
3. **Step 2 — Safe Operation & Loading Confirmation:**
   * Confirm safe vehicle operation, secured cargo/batteries, and verified keys/tools.
   * Click **✅ Confirm & Complete Shift**. The shift closes, the checklist saves to `Deployments`, and the van returns to `Warehouse (Ready)`.

---

## 8. Unified Reports & Oppenheimer Exports

Click **📊 Reports** in the topbar to access all operational exports and historical reports in one modal:

* **📋 Active Dispatch** *(Tooltip: Export Active Dispatch For Oppenheimer)*: Preview and copy live dispatched drivers (including `VAN_ID`, `DISPATCHED_BY`, `SHIFT_PROGRESSION`, and today's Sick/NCNS call-offs) as **CSV** or **JSON**.
* **📅 Day / Shift:** View all active shifts for your market (1, 2, or 3) side-by-side for any date, or filter to a single shift.
* **👤 Driver History:** Audit any individual tech (active or inactive) over 30 days, 90 days, or All Time.
* **📈 Utilization / 🔧 Downtime & MTTR / 🗓️ PM & Cleaning / 📋 Assets & Leases:** Fleet-level analytics reports (see [Fleet View, PM & Lifecycle](user-fleet.md)).
* **📜 Audit Log:** Also accessible in 1 click from the topbar **📜 Log** button to inspect before → after change diffs.
* Click **📥 CSV** to download a spreadsheet or **🖨️ PDF** to print a formatted report.
