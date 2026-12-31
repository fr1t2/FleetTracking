# Fleet Command View, EV/ICE Maintenance & Vehicle Lifecycle

**Document ID:** `SOP-FLT-001`  
**Audience:** Fleet Managers, Operations Supervisors (OS), Operations Managers (OM), Leads  
**Primary Tabs:** `Vehicles`, `Incidents_Service`, `Accidents_Log`, `Audit_Log`

---

## 1. Purpose & Scope

Standardizes how market teams use the **🚐 Fleet Command View**, onboard new vehicles, track powertrain-aware preventive maintenance (EV vs. ICE), log cleaning/detailing, manage service tickets and accidents, monitor Fleet Health, run fleet analytics reports, and execute vehicle retirements or reactivations.

---

## 2. Pre-Requisites

Select your name in the topbar **👤 On Desk** dropdown before logging tickets, progress notes, accidents, or lifecycle changes. Every action is stamped with your name and written to `Audit_Log`.

---

## 3. Using the Full-Screen Fleet Command View

Click **🚐 Fleet** in the topbar to switch into the dedicated full-screen **Fleet Command View** (click **✖ Exit Fleet** to return to the Dispatch board):

* **Live Fleet KPI Strip:** Shows Active Fleet breakdown (`Out / Ready / OOS`), **Avg Utilization %**, **Fleet Health %**, **Avg MTTR**, **PM Compliance %**, plus alert counts for **💸 Idle Rentals**, **⏰ Expiring ≤ 30d**, and **🍋 Repeat Issues**.
* **Multi-Axis Filters:** Filter by **Search** (name, ID, agency), **Time Window** (`7 / 30 / 60 / 90` days), **Status**, **Powertrain** (`ICE`, `EV`, `Hybrid`), **Ownership** (`Rental`, `Leased`, `Owned`), and **PM Status** (`Overdue`, `Due Soon`, `Current`, `Not Logged`).
* **Show Retired:** Check **Show Retired** on the right side of the filter bar to inspect or reactivate `Decommissioned` vehicles.
* **Row Actions:** Click any row to open the full **Vehicle 360** modal, or click **⚙️ Manage** for quick Edit, Service, Accident, or Retire/Un-Retire actions.

---

## 4. How Do I Add a New Van?

1. Click **🚐 Fleet** in the topbar → click **➕ Add New Van**.
2. Fill in the **required fields**:
   * **Van Name*** (e.g., `BrightDrop #22` or `Transit #4`)
   * **Van ID*** (unique rental/fleet ID, e.g., `EP8402` — read-only after creation to protect historical links)
   * **License Plate***
3. Fill in **Asset & Contract Metadata**:
   * **Owner (Agency)** (e.g., `Enterprise`, `Penske`, `VEO Owned`)
   * **Make & Model** and **Vehicle Type**
   * **Powertrain:** `⛽ Gas / ICE`, `⚡ Electric (EV)`, or `🔋 Hybrid` *(drives EV vs. ICE maintenance rules)*
   * **Ownership Type:** `Rental`, `Leased`, or `Owned` *(Rentals automatically trigger Idle Rental alerts if `< 30%` utilized)*
   * **Contract / Lease End** *(triggers 30-day expiration alerts)* and **Current Odometer**
   * **VIN**, **Plate Expiration**, **Samsara Serial # / Link**, and **Coast Enrolled** (`Yes`/`No`)
4. *(Optional)* Enter baseline **Last Oil Date / Miles** (for ICE/Hybrid) and **Last Tires Date**, plus **Notes** (shelving, inverter, existing dents).
5. Click **Save Van**. The vehicle enters `Warehouse (Ready)` immediately, logs `ADD_VEHICLE` to `Audit_Log`, and sends a Fleet notification email if enabled in Settings.

---

## 5. Powertrain-Aware Preventive Maintenance (EV vs. ICE) & Cleaning

Open any vehicle card → **Service** tab. The **Routine Maintenance** section adapts automatically to the vehicle's **Powertrain**:

* **Gas / ICE & Hybrid Vehicles:** Displays **Last Oil Change**, **Last Tire Rotation** (default `90d`), **Last Tires Replaced**, and **Last Cleaned / Detail** (default `14d`).
* **Electric (EV) Vehicles:** Automatically **hides Oil Change** and applies the tighter EV **Tire Rotation** interval (default `60d`, configurable in Settings) alongside **Last Tires Replaced** and **Last Cleaned / Detail**.
* **Live Due Badges:** Each PM item displays `OK (Xd left)`, `Due in Xd`, or `Overdue Xd` based on the market's intervals in **⚙️ Enterprise Settings → 🗓️ PM & Schedules**.

### Logging Routine Maintenance (1-Click Quick Logs)
* **🛢️ Log Oil Change:** Enter Date and Mileage (automatically advances the vehicle's Odometer if higher).
* **🔄 Log Tire Rotation:** Enter Date and optional Odometer.
* **🛞 Log Tire Replacement:** Enter Date.
* **🧼 Log Cleaning / Detail:** Enter Date, **Cleaned By** (auto-fills active dispatcher or enter vendor/tech), and optional detail notes.

---

## 6. Monitoring Fleet Health

Fleet Health appears on the main dashboard KPI strip, Staging header, and Fleet Command View (`❤️ Health: XX%`):
* Every active (non-retired) vehicle starts at **100 points**.
* Open minor tickets subtract their **Impact Weight** (default `10`, floored at `0` per van).
* Any **Out of Service (OOS)** vehicle scores **0 points**.
* **Thresholds (Configurable in Settings):** Green `≥ 80%`, Yellow `60% – 79%`, Red `< 60%`.

---

## 7. Logging & Managing Service Tickets

### Opening a Ticket
1. Open a vehicle's **Service** tab → **➕ Service** (or click **🔧 Log Service** in Fleet Command View and pick the vehicle).
2. Choose **Issue Category**, adjust **Impact Weight** (`0–100`), and enter a concise **Issue** summary plus **Description**.
3. Check **🚨 Mark Vehicle Out of Service (0 Health)** if the van is unsafe or inoperable. Submitting an OOS ticket pulls the van off active dispatch and clears its driver/zone.

### Tracking Progress on Open Tickets
While awaiting parts or shop appointments, open the van's **Service** tab, type an update under the open ticket (e.g., *"At Penske; parts ETA Thursday"*), and click **💬 Add Note**. Notes are timestamped with your name and preserved permanently.

### Closing a Ticket
Enter the final repair details in **Final resolution notes to close...** and click **✅ Close Ticket**. If no other OOS tickets remain open on that van, it automatically returns to `Warehouse (Ready)` and restores its health points.

---

## 8. Reporting a Vehicle Accident

1. Click **🚨 Accident** from the Fleet Command View toolbar, the **⚙️ Manage** menu, or the van's **Service** tab.
2. Confirm the vehicle and **Who Was Driving?** (auto-fills if currently dispatched).
3. Record **Accident Report Filed?** (`Yes`/`No`). If `Yes`, enter the **Report Number** (required).
4. Enter **Where Is Damage Located?** and **Accident Details / Notes**.
5. Leave **🔧 Also create linked Service Ticket** checked if repair is needed (optionally marking the van **OOS** and setting Impact Weight, default `20`).
6. Click **🚨 Submit Accident Report**. Logs to `Accidents_Log`, links the service ticket if checked, and sends one consolidated Accident email alert (suppressing duplicate Service emails).

---

## 9. Running Fleet Analytics Reports

Click **📊 Reports** in the topbar (or **📊 Fleet Reports** inside Fleet Command View) and choose from 4 runnable reports, each supporting `7 / 30 / 60 / 90` days or a **Custom Date Range**, **📥 CSV**, and **🖨️ PDF**:

| Report Tab | What It Shows |
| :--- | :--- |
| **📈 Utilization** | Shifts dispatched, active vs. idle days, Utilization %, hours out, batteries moved, and **IDLE RENTAL** flags (`< 30%` on Rentals). |
| **🔧 Downtime & MTTR** | Fleet Health, open/closed tickets, 90-day ticket count, OOS downtime days, Avg MTTR per van & **by Rental Agency**, and **🍋 REPEAT** flags (`≥ 3` tickets in 90d). |
| **🗓️ PM & Cleaning** | Powertrain, odometer, Oil (ICE only), Tire Rotation, Cleaning/Detail dates & `OK / DUE SOON / OVERDUE` status badges. |
| **📋 Assets & Leases** | Ownership breakdown, Agency, Model, VIN, Plate & Expiration, Contract End Date (red highlight when `≤ 30d`), Samsara & Coast status. |

---


### Utilization Formulas, Custom Ranges & Post-Change Baselines
* **Custom Date Range:** Select **Custom Range...** in either **🚐 Fleet Command View** or **📊 Reports** to analyze any exact start/end date window.
* **Live Formula Switcher:** Switch between **Daily (`≥1 Shift/Day = 100%`)** (ideal for 1–2 shift markets), **Shift Capacity (`Shifts ÷ Target Shifts/Day`)** (ideal for 24/7 3-shift markets), and **Run-Time Hours (`Hours ÷ Target Hours/Day`)**.
* **Post-Change Baselines:** To prevent prior downtime from dragging down utilization after a major repair or fleet adjustment:
  * **Per Vehicle:** Click **🔄 Util Baseline** on Vehicle 360 → Specs, edit **Util Baseline Date** in Edit Specs, or check **🔄 Reset Utilization Baseline to Today** when closing an OOS service ticket.
  * **Market-Wide:** Set **Market Baseline Date** in **⚙️ Enterprise Settings → 🏢 Market & Shifts**.
  * **Raw History:** Uncheck **Baselines** in Fleet View or Reports anytime to view unfiltered history.

## 10. Retiring & Reactivating Vehicles

### Retiring (Decommissioning) a Vehicle
1. Open the van's **Service** tab (or **🚐 Fleet → ⚙️ Manage**) → **🛑 Retire Vehicle**.
2. Complete **all four mandatory checklist items**: **Samsara Removed**, **Assets Removed**, **Fleet Ops Notified**, and **Cleaned**.
3. Enter the **Reason for Retirement** and click **Retire Vehicle**.

### Reactivating (Un-Retiring) a Vehicle
1. Open **🚐 Fleet**, check **Show Retired**, and open the retired vehicle.
2. Click **🔄 Verify & Bring Back to Service**.
3. Review and update all pre-filled specs (Powertrain, Ownership, Contract End, Odometer, Plate, Samsara, Coast, Oil/Tires).
4. Complete the **Re-Entry Verification Checklist**, enter the **Reason for Reactivation**, and click **Verify & Bring to Warehouse**.
