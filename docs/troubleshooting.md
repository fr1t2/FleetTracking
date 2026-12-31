# 🆘 What to Do When Things Break

Step-by-step recovery playbooks when something goes wrong during a shift.

---

## 1. I Dispatched the Wrong Driver or Wrong Van
* **Wrong Zone, Focus, Co-Driver, or End Time?** Click the blue/yellow van card → **✏️ Edit Shift**, fix the field, and click **Save Changes**.
* **Wrong Primary Driver or Wrong Van?** Click the van card → **✏️ Edit Shift** → **🗑️ Delete Shift** (bottom left). This cleanly removes the mistaken shift and returns the van to green **Warehouse (Ready)** so you can dispatch the right one.

## 2. I Deleted a Shift by Mistake — How Do I Get It Back?
Every time you use **🗑️ Delete Shift**, FleetTracking saves a full backup inside **📜 Log**.
1. Click **📜 Log** in the top bar.
2. Find the `DELETE_SHIFT_PERMANENT` row and copy the `RECOVERY_JSON:{...}` text.
3. Click **♻️ Recover Shift** at the top of the Log window, paste it in, and submit. The shift (and van status, if Ready) will be restored immediately.

## 3. A Van Won't Check In or Says "Battery Match Required"
If *Require Battery Match* is enabled in Settings and **Batteries In** does not equal **Batteries Out**, the system blocks check-in until you explain why.
* **Fix:** Enter the reason in the **Check-In Notes** box (e.g., *"1 battery left at shop"*) and submit again.
* To clear all active vans at once at the end of the day, an admin can use **⚙️ Settings → 🛑 End All Active Shifts**.

## 4. "CONFLICT" Error or Changes Not Showing Up
* **CONFLICT message:** Another dispatcher updated that same van seconds before you. Click OK—the board automatically refreshes so you can see their change.
* **Board looks stale?** Tabs auto-sync every 15 seconds, but if your computer slept or lost Wi-Fi, press **F5 / Refresh** in your browser to pull fresh data from Google Sheets.

## 5. Wrong Shift Name in Top-Left or Card Colors Look Off
* **Top-left shift pill:** Check **⚙️ Settings → Market & Shifts** to verify your market's IANA **Timezone** (e.g., `America/Denver`) and each shift's Start/End times.
* **Card stays Blue instead of Yellow/Red?** Open **✏️ Edit Shift** and verify the **Shift End Override** (or the tech's schedule in **👥 Roster**). Cards turn **Yellow** at 16–60 min left and **Red** at ≤ 15 min left.

## 6. Email Alerts or Daily Digests Aren't Arriving
1. Open **⚙️ Settings → Health & Alerts** and confirm the alert mode is not set to `Off`.
2. Check that recipient emails are valid and separated by commas (e.g., `a@example.com, b@example.com`).
3. Go to **🗓️ PM & Schedules** and click **📨 Send / Test Enabled Now** to verify mail delivery.

## 7. How to View or Manually Fix the Raw Google Sheet Data
If you ever need to inspect or manually repair a row in the underlying database, open **⚙️ Settings** and click **📊 Open Sheet Data** in the bottom-left corner.
* **Key tabs:** `Vehicles` (van roster), `Deployments` (shift history), `Tech_Profiles` (drivers), `Incidents_Service` (service tickets), `_Config` (settings), and `Audit_Log`.
* *Tip:* Always prefer editing through the app first so changes are logged automatically, and refresh the app after any manual sheet edit.

## 8. "Access Denied" or Missing 6-Digit Sign-In Code
* **Access Denied screen:** Your Google account is not shared on the market's Google Sheet. Ask an admin to share the Sheet with your exact email, then refresh.
* **6-digit code not arriving:** Check Spam/Junk for `Your FleetTracking Sign-In Code`, confirm you typed the exact email shared on the Sheet, and wait 60 seconds before requesting a new code (codes expire after 10 minutes).
