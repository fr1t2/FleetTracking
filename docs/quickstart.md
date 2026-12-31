# 🎓 Quick Start & Beginner FAQs

Plain-language, step-by-step guides for the most common daily tasks.

---

## FAQ: How Do I Sign In? (Sheet-Based Access Control)

Access to FleetTracking is controlled by who is shared on your market's Google Sheet.

1. **Same-Company Account:** If your Google account is in the same Workspace domain and is shared on the Sheet, the dashboard opens automatically.
2. **Personal Gmail / External Account:** You will see a **🔒 Sign In Required** screen.
   * Type the email address that is shared on the Google Sheet.
   * Click **Send 6-Digit Verification Code**.
   * Open your email, copy the 6-digit code, and click **Verify & Open Dashboard**.
3. **Need Access?** Ask a market administrator to share the underlying Google Sheet with your exact email address, then refresh the page.

---

## FAQ: How Do I Start My Shift? (First-Time Setup)

1. Look at the top bar and pick your name in the **👤 On Desk** dropdown (the app needs to know who is dispatching before it lets you make changes).
2. Check the date and shift pill in the top-left (e.g., `First Shift`) to confirm you are on the right market clock.
3. Click **🚀 Staging** in the top-right to see your vans on top and your available drivers (the Bullpen) on the bottom.
4. Click **📥 Import Shift** to pull in everyone scheduled to work today.

---

## FAQ: How Do I Dispatch a Driver to a Van?

1. Find a green **Warehouse (Ready)** van and click it (or drag a driver from the Bullpen onto the green van card).
2. Pick the **Primary Driver** (and a **Co-Driver** if they are doubling up).
3. Confirm the **Shift**, **Role**, and whether they took an **E-Key** (`Yes` or `No`). If they are working partial hours, enter a **Shift Start / End Override**.
4. Click **Zone(s)** and type in the search box to filter zones quickly.
   * If you check **Rebalance** in Primary Shift Focus, a second **Rebalance Target Drop-off Zone(s)** box appears so you can set both origin and destination.
5. Enter **Battery Out** and click **🚀 Dispatch Van**. The card turns **Blue**.

---

## FAQ: What Do the Van Card Colors Mean?

* **🟢 Green (`Warehouse (Ready)`):** Parked at the warehouse and ready to be dispatched.
* **🔵 Blue (`Dispatched`):** Out on the road with more than 1 hour left in the shift.
* **🟡 Yellow (`Incoming`):** Due back within **16 to 60 minutes**.
* **🔴 Red Border (`Late`):** Within **15 minutes** of shift end—or already past their scheduled end time.
* **🔴 Solid Red (`Out of Service`):** Grounded for maintenance and cannot be dispatched until the OOS ticket is closed.

---

## FAQ: How Do I End a Shift (or Fix a Mistake)?

* **Normal Check-In:** Click the dispatched van → **🛑 End Shift** → enter **Batteries In**, confirm E-Key returned, check **🧰 Tools** and **🧹 Clean**, and confirm the safety popup.
* **Fix a Mid-Shift Change:** Click the van → **✏️ Edit Shift** to update zones, focus, co-driver, or shift start/end override.
* **Sent by Mistake?** Click the van → **✏️ Edit Shift** → **🗑️ Delete Shift**. This removes the mistaken shift and saves a backup in **📜 Log** (you can paste that backup into **♻️ Recover Shift** if you ever need it back).

---

## FAQ: How Do I End All Active Shifts at Once?

1. Pick your name in **👤 On Desk** in the top bar.
2. Open **⚙️ Settings** (enter the Admin PIN if prompted).
3. Scroll to the bottom of the **🏢 Market & Shifts** tab and click **🛑 End All Active Shifts**.
4. Type `END ALL` to confirm. Every active van returns to **Warehouse (Ready)**, `Batteries In` matches `Batteries Out` (net 0), checklists mark complete, and your name is logged.

---

## FAQ: How Do I Add a New Vehicle?

1. Click **🚐 Fleet** in the top bar.
2. Click **➕ Add New Van**.
3. Fill in the **Van Name** (e.g., `Van #11`), official **Van ID** (e.g., `P91032846`), **License Plate**, and **VIN**.
4. Choose the **Powertrain** (`ICE`, `EV`, or `Hybrid`) and **Ownership Type** (`Rental`, `Leased`, or `Owned`).
5. Click **Save**. Your new van appears on the main board as green **Warehouse (Ready)**.

> **Tip:** If the van was in the fleet before and retired, the system will warn you and help you reactivate it so its old service and accident history stays attached.

---

## FAQ: How Do I Decommission (Retire) or Bring Back a Vehicle?

* **To Retire a Van:**
  1. Open the van card → **Specs** or **Service** tab → click **🛑 Retire Vehicle** (or use **🚐 Fleet → ⚙️ Manage**).
  2. Check off any completed items (**Samsara Removed**, **Assets Removed**, **Fleet Ops Notified**, **Cleaned**), type a **Reason**, and click **Retire Vehicle**.
  3. If you leave any checklist boxes unchecked, you will see a confirmation reminder and the system will note what was skipped in the logs.
* **To Bring a Van Back:**
  1. Go to **🚐 Fleet** → check **Show Retired**.
  2. Click the van → **🔄 Verify & Bring Back to Service**, confirm its details, and save.

---

## FAQ: How Do I Onboard a New Tech?

1. Click **👥 Roster** in the top bar.
2. Click **➕ Add New Tech** (or click **➕ Fill** on an open position row).
3. Enter their **Full Name**, **Phone**, and **Roster Role** (leave as `Tech` for drivers).
4. Pick their **Shift** and **Schedule Times**, click the **Sun–Sat** buttons for their working days, and check off any certifications (Drive Test, Coast, EVGo).
5. Click **Save**. They are now ready to be staged and dispatched.

---

## FAQ: How Do I Offboard (Deactivate) a Tech?

1. Click **👥 Roster** in the top bar and find the employee.
2. Click their name to open their profile (or click **🚫 Deactivate** on their row).
3. Confirm the reason (e.g., Resigned, Terminated, Transferred).

> **Why deactivate instead of deleting?** Deactivating removes them from Staging and Driver Search immediately while safely keeping all of their past shifts, accidents, and compliance records for future audits.

---

## FAQ: How Do I Log Sick / NCNS Call-Offs, Restrictions, or Samsara Violations?

* **Sick / NCNS (Today Only):** In **🚀 Staging**, click a staged tech in the Bullpen and choose **🤢 Sick** or **🚨 NCNS**.
* **Driving Restriction (Co-Driver Only):** Open **👥 Roster** → click the tech (or use their row action) → **🛑 Restrict** and enter the reason. They can only be dispatched as a Co-Driver until lifted.
* **Samsara Violation:** Open **👥 Roster** (or the Driver tab on an active van) → **🚨 Samsara** to log a violation or enter a coaching note to clear it.

---

## FAQ: How Do I Report a Vehicle Issue or Accident?

* **Vehicle Issue:** Open the van card → **Service** tab → **➕ Service**. Pick a Category, type a short summary, and check **Out of Service (OOS)** if the van is unsafe to drive. Click **Submit**.
* **Accident:** Click **🚨 Accident** on the Service tab (or in **🚐 Fleet**). Enter the driver, police report info, and damage details. Leave **Also create linked Service Ticket** checked if repairs are needed.

---

## FAQ: How Do I Export Reports (Oppenheimer & Service Audits)?

* **Oppenheimer Dispatch Export:** Click **📊 Reports → 📋 Active Dispatch**, then click **⬇️ Download CSV** or **📄 Copy CSV**. Both the nice name (`VAN`) and official ID (`VAN_ID`) are included, along with Rebalance routes (`-->`).
* **Service Audits:** In **📊 Reports**, click **🔧 Active Service** for all currently open tickets, or **📋 Service Audit** for the full cleaned history across every van. Use **📥 CSV** or **🖨️ PDF** to export.
