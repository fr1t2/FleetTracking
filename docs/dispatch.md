# 🚀 Dispatch & Staging

## 1. Pre-Shift Setup, Search & Sort
* Select your name in the topbar **👤 On Desk** dropdown before making changes—this stamps `Dispatched By`, Shift Progression notes, and the `Actor` column in **📜 Audit Log**.
* Use the main **Search** bar to filter live across van names, IDs, drivers, zones, target zones, roles, and shift focus.
* Switch **Sort** between **Numerical** (`Van #2` before `Van #10`) and **Dispatch Waves** (grouped into 30-minute dispatch windows plus Ready and Out of Service sections).
* Use the topbar theme icon to cycle between **Light (🌙)**, **Dark (🛸)**, and **90s Neon UFO (☀️)**.

## 2. Staging the Incoming Shift (The Bullpen)
* Click **🚀 Staging** to open the split Active Fleet + Bullpen workspace.
* Click **📥 Import Shift** to auto-pull scheduled **Techs** for the current or upcoming shift (within 1 hour of shift start, automatically excluding Support Group roles), or click **➕ Stage Shift** to pick manually.
* Live pairing math calculates **✅ Solo OK**, **👥 Double-Up: X vans**, or **🚨 Double All • X Short**.
* Click any staged tech to pre-assign zones or log today-only **🤢 Sick** / **🚨 NCNS** call-offs (written to `Attendance_Log` without altering permanent status).

## 3. Dispatching a Vehicle (Desktop & Mobile)
* **Desktop:** Drag a tech from the Bullpen onto any green `Warehouse (Ready)` van.
* **Touch/Mobile:** Tap a tech → **🚀 Assign to Van** → tap a van. You can also click any Ready van directly.
* **Form Controls:**
  * **Primary Driver & Co-Driver:** Restricted drivers are blocked from solo/primary dispatch unless lifted with a note.
  * **Shift Start / End Overrides:** Optional overrides for partial or extended shifts (saved per deployment).
  * **E-Key:** Clean **`No` / `Yes`** dropdown.
  * **Zone(s) Search:** Clicking **Zone(s)** auto-focuses a search filter; clicking elsewhere inside the modal closes open dropdowns.
  * **Rebalance Target Zone(s):** Checking **Rebalance** in Primary Shift Focus reveals **Rebalance Target Drop-off Zone(s)**, displaying routes as `Zone 2C --> DEN OZ Group 1`.
  * **Unsaved Changes Guard:** Clicking outside a filled-in Ready van dispatch modal prompts before discarding unsaved input.

## 4. Incoming vs. Late Card Status & Shift Changeovers
Dispatched cards calculate remaining time against each van's effective shift end (**Custom End Override** → **Tech Schedule** → **Shift Window**):
* **Blue (Dispatched):** More than 60 minutes remaining (remains Blue even across shift changeovers).
* **Yellow (Incoming):** **16–60 minutes** remaining.
* **Red Border (Late):** **15 minutes or less** remaining, or past shift end.
* Re-dispatching a van for the next shift resets it to **Blue**.

## 5. Dropping Onto an Already-Dispatched Van
Dragging a staged tech onto an active Blue/Yellow van prompts you to either **👥 Add as Co-Driver (Current Shift)** or **🔄 End Current Shift & Re-Issue Van**.

## 6. Mid-Shift Edits, Shift Progression & Permanent Delete
* Click any Dispatched van → **✏️ Edit Shift** to update Zones, Target Zones, Focus, Co-Driver, Role, E-Key, Shift Start/End Overrides, Battery Out, Shift Baseline, or Notes.
* **Primary Driver is locked** mid-shift for accountability; end the shift first if a new primary driver takes over.
* Every change is timestamped in the **Shift Progression** timeline.
* **🗑️ Delete Shift:** Permanently removes an erroneous shift and returns the van to `Warehouse (Ready)` while archiving a `RECOVERY_JSON` snapshot in **📜 Log**.

## 7. Active Zone Coverage
Click the **📍 Zones: X/Y** KPI pill to view a sorted table of every covered zone, van, driver, focus, and role—plus a live list of **Uncovered Standard Zones**.

## 8. Ending a Shift (2-Step Safety Check-In)
Open a Dispatched van → **🛑 End Shift**. Enter **Batteries In** (if *Require Battery Match* is enabled and counts differ, a Check-In Note is mandatory), E-Key Returned, and verify **🧰 Tools** and **🧹 Clean**. Check **Report a Van Issue** to auto-open Maintenance right after check-in, then confirm the **Safe Operation & Loading** popup.
