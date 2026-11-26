
**Document ID:** `SOP-FLT-001`

**Audience:** Fleet Managers, Operations Supervisors (OS), Operations Managers (OM), Leads

**System:** VEO Dispatch Web App (`Vehicles`, `Incidents_Service`, `Accidents_Log`, `Audit_Log`)

## 1. Purpose & Scope

Standardizes how market teams onboard vehicles, track routine preventive maintenance, manage open service tickets, report vehicle accidents, monitor Fleet Health, and execute vehicle retirements or reactivations.

## 2. Pre-Requisites

Before making any changes, select your name in the topbar **👤 On Desk** dropdown. Every ticket, progress note, accident report, and lifecycle change is stamped with the active dispatcher's name and title and written to `Audit_Log`.

## 3. Monitoring Fleet Health

Fleet Health is displayed in real time on the main dashboard KPI strip, the Staging header, and inside **⚙️ Fleet** (`❤️ Health: XX%`).

- **Scoring Formula:** Every active (non-retired) vehicle starts at **100 points**.
    
    - Open minor tickets subtract their **Impact Weight** (default `10`, floored at `0` per van).
        
    - Any vehicle marked **Out of Service (OOS)** scores **0 points**.
        
    - **Fleet Health %** is the average score across all active vehicles.
        
- **Color Thresholds (Configurable in Settings):**
    
    - **Green:** ≥ 80% (Healthy)
        
    - **Yellow:** 60% – 79% (Attention Needed)
        
    - **Red:** < 60% (Critical — prioritize repairs immediately)
        

## 4. Onboarding a New Vehicle

1. Click **⚙️ Fleet** in the topbar → **➕ Add New Van**.
    
2. Complete required fields: **Van Name**, **Van ID** (rental/fleet ID), and **License Plate**.
    
3. Enter **Owner (Agency)**, **Make & Model**, **Vehicle Type**, **VIN**, **Plate Expiration**, **Samsara Serial # / Link**, **Coast Enrolled**, and baseline **Oil / Tire** dates.
    
4. Click **Save Van**. The vehicle enters `Warehouse (Ready)` status immediately and triggers a Fleet email alert if enabled in Settings.
    

## 5. Preventive Maintenance (Oil & Tires)

1. Click any vehicle card on the dashboard and open the **Service** tab.
    
2. Under **Routine Maintenance**, click **🛢️ Log** (Oil Change) or **🛞 Log** (Tire Replacement).
    
3. Enter the service date (and mileage for oil changes) and click **Save Record**.
    

## 6. Logging & Managing Service Tickets

### Opening a Ticket

1. Open a vehicle's **Service** tab and click **➕ Service**—or open **⚙️ Fleet** → **🔧 Log Service** and choose the vehicle from the dropdown.
    
2. Select the **Issue Category**, adjust the **Impact Weight** (`0–100`, default `10`) based on operational severity, and enter a concise **Issue** summary plus detailed **Description**.
    
3. Check **🚨 Mark Vehicle Out of Service (0 Health)** if the van is unsafe or inoperable. Submitting an OOS ticket automatically removes the van from active dispatch and clears its driver/zone.
    

### Tracking Progress on Open Tickets

While awaiting parts, vendor quotes, or shop appointments:

1. Open the vehicle's **Service** tab.
    
2. Under the open ticket, enter an update in the progress field (e.g., _"Scheduled at Penske Tuesday 9 AM"_ or _"Mirror ordered, ETA Thu"_).
    
3. Click **💬 Add Note**. The update is timestamped with your name and preserved in the ticket's permanent history.
    

### Closing a Ticket

1. Enter the final repair details in **Final resolution notes to close...** and click **✅ Close Ticket**.
    
2. If no other OOS tickets remain open on that van, its status automatically returns to `Warehouse (Ready)` and its health points are restored.
    

## 7. Reporting a Vehicle Accident

1. Click **🚨 Accident** from either the **⚙️ Fleet** toolbar, a van's Fleet Hub menu, or the van's **Service** tab.
    
2. Select the vehicle (if opened from Fleet Hub) and confirm **Who Was Driving?** (auto-fills if the van is currently dispatched).
    
3. Record whether an **Accident Report** was filed (`Yes`/`No`). If `Yes`, enter the **Report Number** (required).
    
4. Enter **Where Is Damage Located?** and **Accident Details / Notes**.
    
5. Leave **🔧 Also create linked Service Ticket** checked if repair is needed (optionally marking the van **Out of Service** and setting Impact Weight, default `20`).
    
6. Click **🚨 Submit Accident Report**. The record logs to `Accidents_Log`, appears in the van's **Accident Log** section on the Service tab, and triggers a single consolidated Accident email to Safety/HR/Ops (suppressing duplicate Service emails).
    

## 8. Retiring & Reactivating Vehicles

### Retiring (Decommissioning) a Vehicle

1. Open the van's **Service** tab (or **⚙️ Fleet** → select van) → click **🛑 Retire Vehicle**.
    
2. Complete **all four mandatory checklist items**:
    
    - **Samsara Removed**
        
    - **Assets Removed** (racks, tools, batteries)
        
    - **Fleet Ops Notified**
        
    - **Cleaned**
        
3. Enter the **Reason for Retirement** and click **Retire Vehicle**. The system blocks submission if any checklist item is unchecked.
    

### Reactivating (Un-Retiring) a Vehicle

1. Check **Show Retired** in the topbar (or open **⚙️ Fleet**) and select the retired vehicle.
    
2. Click **🔄 Verify & Bring Back to Service**.
    
3. Review all pre-populated specifications (Plate, Expiration, Samsara Serial/Link, Coast, Oil/Tires, Notes) and update anything that changed while the van was out of service.
    
4. Complete the **Re-Entry Verification Checklist** and enter the **Reason for Reactivation**.
    
5. Click **Verify & Bring to Warehouse**. The vehicle returns to `Warehouse (Ready)` and appends a timestamped entry to its Lifecycle Log.