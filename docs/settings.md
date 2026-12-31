# ⚙️ Settings, Access Control & Alerts

## 1. Access Control (Sheet-Share Auth Gate & Admin PIN)
* **Dashboard Access Gate:** Only users shared on the underlying Google Sheet (Owner, Editors, or Viewers) can open FleetTracking.
  * **Same-Domain Workspace Accounts:** Sign in automatically via SSO.
  * **Personal `@gmail.com` / Cross-Domain Accounts:** Verify via a **6-digit email OTP code** (session valid 6 hours).
  * **Instant Revocation:** Removing a user from the Google Sheet's **Share** list revokes their dashboard access immediately.
* **Settings Access:** Google Sheet **Owners** and **Editors** open **⚙️ Enterprise Settings** immediately; other users authenticate with the optional `Settings_Admin_PIN`.
* **Raw Sheet Link:** Use **📊 Open Sheet Data** in the bottom-left footer of Settings to open the underlying Google Sheet in a new tab.

## 2. Tab 1: Market, Shifts, Headcount & Bulk Shift Reset
* Configure `Market_ID`, `Market_Name`, IANA **Timezone**, and *Require Battery Match*.
* Enable/disable **Shift 1, Shift 2, or Shift 3** individually, set each shift's 24h Window, **Target Positions**, and comma-separated **Shift Time Presets**.
* **🛑 End All Active Shifts:** Located at the bottom of Tab 1 (PIN-protected, requires typing `END ALL` to confirm). Cleanly checks in every active van, sets `Batteries In = Batteries Out`, marks checklists complete, returns all vans to `Warehouse (Ready)`, and logs the actor.

## 3. Tab 2: Health Thresholds, Alerts & Email Branding
* Configure default ticket weight and Green/Yellow health thresholds.
* Set **Service**, **Fleet Add/Retire**, **Accident**, and **Technician** alerts (Sick/NCNS, Samsara Violations, Restrictions, Deactivations) to `Off`, `Immediate`, `Digest`, or `Both`.
* **Email Branding & Deep Links:** Customize **Header Title**, **Logo Image URL**, **Dashboard Web App URL Override**, and **Intro / Footer Text**. Every email includes an **Open FleetTracking →** button and clickable links straight to the affected Vehicle's **Service** tab or Technician's **Employee 360** profile.

## 4. Tab 3: PM Intervals, Scheduled Reports & HQ Snapshot
Adjust ICE Oil Days/Miles, ICE vs. EV Tire Rotation Days, Cleaning Days, and Warning Lead Days. Configure **Daily** or **Weekly** scheduled emails for PM Due, Cleaning, Expiring Plates/Leases, Idle Rentals, and **Tech Attendance & Compliance** (with separate recipient lists). Toggle daily `_HQ_Snapshot` updates or click **📨 Send / Test Enabled Now**.

## 5. Tab 4: Dropdown Lists
Enter one item per line (duplicates auto-strip on save). Format Dispatchers as `Full Name | Title` (e.g., `Riley Chen | OS`). Manage Zones, Shift Focus, Issue Categories, Rental Agencies, Vehicle Types, Dispatch Roles, and Roster Roles without editing the sheet directly.
