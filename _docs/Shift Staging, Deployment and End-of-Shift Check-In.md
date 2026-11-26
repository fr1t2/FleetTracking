
**Document ID:** `SOP-OPS-002`

**Audience:** Dispatchers, Leads, Operations Supervisors (OS), Operations Managers (OM)

**System:** VEO Dispatch Web App (`Deployments`, `Vehicles`, `Attendance_Log`)

## 1. Purpose & Scope

Defines the end-to-end daily shift workflow: setting the active desk dispatcher, staging incoming technicians, assigning vans and zones, logging mid-shift reassignments, verifying end-of-shift returns, and generating operational reports.

## 2. Pre-Shift Setup (Start of Desk Coverage)

1. Confirm the topbar displays the correct **Market Date** and **Current Shift**.
    
2. Select your name in the **👤 On Desk** dropdown. If left blank, a red warning banner persists and all dispatch/edit/check-in actions are blocked.
    
3. Click **🚀 Staging** to enter the split Active Fleet + Bullpen workspace.
    

## 3. Staging the Incoming Shift (The Bullpen)

1. In the bottom Bullpen pane, click **➕ Stage Shift**.
    
2. Select the upcoming shift, check off all scheduled technicians, and click **Stage Selected Techs**.
    
3. Review the live pairing KPI pill in the Bullpen header:
    
    - **✅ Solo OK:** Enough `Warehouse (Ready)` vans for every staged tech to drive solo.
        
    - **👥 Double-Up: X vans:** More staged techs than ready vans; pair 2 techs in `X` vans.
        
    - **🚨 Double All • X Short:** Even doubling every ready van leaves `X` techs without a seat—escalate to Fleet/OM immediately.
        
4. _(Optional)_ Click any staged tech card to **Pre-Assign Zone(s)** before they arrive, or mark them **🤢 Sick** / **🚨 NCNS** if they call off (logged to `Attendance_Log` for today only; click the card again to **↩️ Revert Call-off** if they arrive late).
    

## 4. Dispatching a Vehicle

1. **From Staging:** Drag a tech card from the Bullpen onto any Ready van (on touch/mobile, tap the tech → **🚀 Assign to Van** → tap the van).
    
    **From Main Dashboard:** Click any green `Warehouse (Ready)` van card.
    
2. Verify **Primary Driver** (if restricted, a red warning modal blocks dispatch until an authorized manager enters a resolution note to lift the hold).
    
3. Add a **Co-Driver / Trainee** if doubling up or running a training shift (check **Training Shift** if applicable).
    
4. Set **Shift**, **Role** (`🔧 Technician` or `🧭 Rover`), **E-Key Number**, **Zone(s)**, **Primary Shift Focus**, and **Battery Out**.
    
5. Enter the **Shift Baseline** counts (Damaged, Error, IoT Batt, Idle, Low Batt, Offline, Retrieval, Ticket) capturing the starting state of the assigned zone(s).
    
6. Add any **Dispatch Notes** and click **🚀 Dispatch Now**. The van turns cyan (`Dispatched`), the tech(s) clear from the Bullpen, and `Dispatched By` is stamped automatically.
    

> **Dropping a Tech onto an Already-Dispatched Van:** A prompt asks whether to **👥 Add as Co-Driver (Current Shift)** or **🔄 End Current Shift & Re-Issue Van (New Shift)** (which automatically walks through End-of-Shift check-in for the outgoing driver first).

## 5. Mid-Shift Edits & Shift Progression Tracking

1. Click any Dispatched van card to view its **Active Shift Details** (Drivers, Zone, Shift, Out Since, Focus, Battery Out, E-Key, Dispatched By, Shift Baseline, and Shift Progression).
    
2. Click **✏️ Edit Shift** to update **Zone(s)**, **Shift Focus**, **Co-Driver**, **Role**, **Battery Out**, **Shift Baseline**, or **Notes**.
    
3. **Primary Driver Lock:** Primary Driver is read-only during an active shift. If a different primary driver takes the vehicle, end the current shift first and open a new dispatch.
    
4. Every change to Zone, Focus, Co-Driver, Role, or Battery Out is automatically timestamped with your name and appended to the **Shift Progression** timeline (`Zone: 1A → 1C`).
    

## 6. Monitoring Zone Coverage

Click the **📍 Zones: X/Y** KPI pill at any time to open **Active Zone Coverage**:

- Displays a sorted table of every covered zone, van, driver, focus, and role (click any row to jump directly into that van's modal).
    
- Lists all **Uncovered Standard Zones** at the bottom so dispatchers can immediately spot coverage gaps.
    

## 7. Ending a Shift (2-Step Check-In & Safety Confirmation)

1. Open the Dispatched van card and click **🛑 End Shift**.
    
2. **Step 1 — Check-In Details:**
    
    - Compare **Batteries Out** against **Batteries In**. If `Require Battery Match` is enabled and counts differ, a reason in **Check-In Notes** is mandatory.
        
    - Select **E-Key Returned** (`Yes` / `No` / `N/A`).
        
    - Verify **🧰 Tools / Tool Bag Returned** and **🧹 Van Clean & Trash Removed**.
        
    - Check **🔧 Report a Van Issue after Check-In** if the driver reports damage or mechanical trouble (this auto-launches the Maintenance modal immediately after check-in).
        
    - Click **Complete Shift**.
        
3. **Step 2 — Safe Operation & Loading Confirmation:**
    
    - Review the safety verification popup confirming safe vehicle operation, secured cargo/batteries, and verified keys/tools.
        
    - Click **✅ Confirm & Complete Shift**. The shift closes, the checklist is saved to `Deployments`, and the van returns to `Warehouse (Ready)`.
        

## 8. Exports & Shift History Reports

- **Live Dispatch Export (`📋 Export`):** Copies the active shift roster (including `VAN_ID`, `DISPATCHED_BY`, `SHIFT_PROGRESSION`, and today's Sick/NCNS call-offs) as **CSV** or **JSON** for downstream systems or shift handoffs.
    
- **Historical Reports (`🚀 Staging` → `📄 Shift Reports`):**
    
    - **Day / Shift View:** Displays all 3 shifts side-by-side in a single viewport with call-offs, Dispatched By, and Shift Progression.
        
    - **Driver History:** Audits any individual tech (active or inactive) over 30 days, 90 days, or All Time.
        
    - Export via **📥 CSV** or print cleanly via **🖨️ PDF**.