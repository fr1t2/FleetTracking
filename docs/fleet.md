# 🚐 Fleet & EV/ICE Maintenance

## 1. Full-Screen Fleet Command View
Click **🚐 Fleet** in the topbar to enter the full-screen **Fleet Command View**. Filter by Search, Time Window (`7/30/60/90d`), Status, Powertrain (`ICE` / `EV` / `Hybrid`), Ownership (`Rental` / `Leased` / `Owned`), and PM Status. Check **Show Retired** to inspect or reactivate retired units.

## 2. Adding a New Van (Duplicate & History Protection)
In **🚐 Fleet**, click **➕ Add New Van**. Enter **Van Name**, **Van ID** (immutable after creation), **License Plate**, **VIN**, **Powertrain**, **Ownership Type**, **Contract/Lease End**, **Odometer**, Samsara Serial/Link, and Coast enrollment.
* **Duplicate Guard:** Entering an existing or retired **Van ID** or **VIN** blocks duplicate creation and prompts you to **Verify & Bring Back to Service** so prior maintenance and accident records stay attached.
* **Specs Tab:** Every vehicle card's **Specs** (3rd) tab displays both **Van Name** and official **Vehicle ID** alongside VIN, Plate, Samsara, and Coast details.

## 3. Powertrain-Aware PM (EV vs. ICE) & Cleaning Logs
Open any van → **Service** tab → **Routine Maintenance**. **EVs** automatically hide Oil Change and use the tighter EV Tire Rotation interval (default `60d` vs. `90d` for ICE). Use 1-click buttons to log **🛢️ Oil**, **🔄 Tire Rotation**, **🛞 Tire Replacement**, and **🧼 Cleaning / Detail** (default `14d`).

## 4. Fleet Health Scoring
Every active (non-retired) vehicle starts at **100 pts**. Open minor tickets subtract their **Impact Weight** (default `10`, floored at `0`). Any **Out of Service (OOS)** van scores `0`. Market Fleet Health % is the average across active vans (Green ≥ 80%, Yellow 60–79%, Red < 60%, configurable in Settings).

## 5. Service Tickets, Progress Notes & Closing
Open a van's **Service** tab → **➕ Service** (or **🚐 Fleet → 🔧 Log Service**). Set Category, Weight, Issue, Description, and OOS status. While open, append timestamped shop/parts updates with **💬 Add Note**. Entering final resolution notes and clicking **✅ Close Ticket** returns the van to `Warehouse (Ready)` if no other OOS tickets remain.

## 6. Reporting Vehicle Accidents
Click **🚨 Accident** from Fleet View or a van's Service tab. Driver auto-fills if currently dispatched. Enter Police/Incident Report # (required if filed), Damage Location, and Details. Leave **Also create linked Service Ticket** checked if repair/OOS is needed—the system logs to `Accidents_Log` and sends one consolidated Accident email alert.

## 7. Retiring & Reactivating Vehicles
* **Retiring:** Enter a **Reason** and check off completed items (**Samsara Removed**, **Assets Removed**, **Fleet Ops Notified**, **Cleaned**). Leaving any checkbox unchecked triggers a confirmation reminder (not a hard block) and logs the missing items to the Lifecycle Log and Audit Log.
* **Reactivating:** Open **🚐 Fleet** → check **Show Retired** → select the van → **🔄 Verify & Bring Back to Service**, update specs, complete the re-entry checklist, and save.
