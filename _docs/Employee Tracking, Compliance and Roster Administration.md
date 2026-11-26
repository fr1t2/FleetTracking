

**Document ID:** `SOP-HR-003`

**Audience:** Operations Managers (OM), Operations Supervisors (OS), Trainers, HR Partners

**System:** VEO Dispatch Web App (`Tech_Profiles`, `Restriction_Log`, `Attendance_Log`, `Audit_Log`)

## 1. Purpose & Scope

Governs technician onboarding, certification and system-access tracking, daily attendance logging, Driving Restrictions, Samsara safety coaching, and employee offboarding.

## 2. Adding & Maintaining Technician Profiles

1. Click **👥 Roster** in the topbar.
    
2. Click **➕ Add New Tech** (or click an existing tech card to edit).
    
3. Maintain core profile fields: **Name**, **Phone**, **HR Status**, **Current Status** (`Available`, `Off-Duty`, `PTO`, etc.), **Shift**, **Start/End Time**, and **Work Days**.
    
4. Keep **Certifications & System Access** checkboxes current—these drive live badges in Staging and Driver Search:
    
    - **✅ Passed Drive Test** (required before solo dispatch)
        
    - **💳 Coast Fuel Card** (fuel card enrolled)
        
    - **🔋 EVGo Enabled** (EV charging access)
        
    - **⚡ Go-Fast Tech** (specialized certification)
        
    - **🎓 Trainer** (authorized to run Training Shifts with new hires)
        
5. Click **Save Profile**. All field-level changes are diffed and recorded in `Audit_Log`.
    

## 3. Managing Driving Restrictions (Co-Driver Only Holds)

Driving Restrictions prevent a technician from being dispatched as a **Primary Driver** while still allowing them to ride as a **Co-Driver / Trainee**.

1. Open the tech's profile in **👥 Roster** → click **🛑 Manage Driving Restriction**.
    
2. **Placing a Restriction:** Enter the required **Reason for Restriction** (e.g., _Pending license renewal_, _Post-incident review_, _Drive test retraining_) and click **🛑 Place on Driving Restriction**.
    
3. **Lifting a Restriction:** Open the Restriction Manager (or lift inline during dispatch if authorized), enter a mandatory **Resolution / Lift Note** (e.g., _Cleared by HR; retest passed_), and click **✅ Lift Restriction**.
    
4. **Audit Ledger:** Every restriction and lift is permanently stored in `Restriction_Log` with timestamps, reasons, and actors, and displayed chronologically inside the Restriction Manager.
    

## 4. Tracking & Coaching Samsara Violations

1. Open the tech's profile → click **🚨 Manage Samsara Violations**.
    
2. To record an active violation, select **Yes, Active Violation**, enter a concise **Flagged Issue Summary** (e.g., _Harsh braking 11/18_), and save. A red `SAMSARA VIO` badge displays in Roster, Staging, and Driver Search.
    
3. Once a supervisor coaches the driver, reopen **Manage Samsara Violations** and click **✅ Coached (Clear)**. The system clears the active violation flag and appends `Samsara Coached on [Date]` to **Admin Notes**.
    

## 5. Daily Attendance & Call-Offs (Sick / NCNS)

- Call-offs can be recorded from either the **Bullpen** (click tech → **🤢 Mark Sick** / **🚨 Mark NCNS**) or the **Tech Profile** (**Today's Attendance** bar at the top).
    
- Call-offs write to `Attendance_Log` for **today only**—they do **not** overwrite the tech's permanent `Available` status, so the roster automatically resets the following day.
    
- All call-offs appear automatically in **Current Dispatch Export** and **Shift History** reports.
    

## 6. Employee Deactivation & Offboarding

When a technician resigns, is terminated, or transfers out of the market:

1. Ensure your name is selected in **👤 On Desk**.
    
2. Open **👥 Roster** → select the technician → click **🚫 Deactivate / Terminate**.
    
3. Enter the **Reason** (e.g., _Terminated_, _Resigned_, _Transferred to Austin_) and click **Save**.
    
4. **System Behavior:**
    
    - Sets `Status = Inactive` and `HR Status = Terminated`, clears any Bullpen staging, and appends a timestamped `[DEACTIVATED ...]` note to Admin Notes.
        
    - Immediately hides the tech from the active Roster, Staging, and all driver search dropdowns.
        
    - Preserves 100% of past shift, attendance, and restriction records. Check **Show Inactive** in Roster—or look up their name in **Shift Reports → Driver History**—to audit historical records at any time.