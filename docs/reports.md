# 📊 Reports & Audit Log

## 1. Active Dispatch (Oppenheimer Export)
Open **📊 Reports → 📋 Active Dispatch** to preview, **📄 Copy CSV**, **⬇️ Download CSV**, or copy **JSON** for live dispatched drivers—including `VAN`, `VAN_ID`, `DISPATCHED_BY`, Rebalance `-->` routes, `SHIFT_PROGRESSION`, and today's Sick/NCNS call-offs.

## 2. Day / Shift & Driver History Reports
* **📅 Day / Shift:** Displays all active shifts for your market side-by-side (automatically adapting to 1, 2, or 3 active shifts).
* **👤 Driver History:** Audits any active or inactive tech over 30 days, 90 days, or All Time. Export any tab with **📥 CSV** or **🖨️ PDF**.

## 3. Active Service & Full Service Audit Reports
* **🔧 Active Service:** Lists all currently open maintenance/OOS tickets across the fleet with aging, severity, and progress notes.
* **📋 Service Audit:** Provides a cleaned, exportable ledger of all service records (open and resolved) with **📥 CSV** and **🖨️ PDF** exports.

## 4. Fleet Utilization, Formulas & Post-Change Baselines
**📈 Utilization** supports 3 formulas: **Daily** (≥1 shift/day = 100%), **Shift Capacity** (shifts ÷ active shifts/day), and **Run-Time Hours**. Use **Custom Range** or set a **Market / Per-Vehicle Baseline Date** (or check *Reset Utilization Baseline* when closing an OOS ticket) so prior downtime does not drag down post-change numbers.

## 5. Downtime, MTTR by Agency & Repeat Issues
**🔧 Downtime & MTTR** tracks Fleet Health, open/closed tickets, OOS downtime days, average repair turnaround (**MTTR**) per van and **grouped by Rental Agency**, and flags chronic vehicles with **≥ 3 tickets in 90 days (🍋 REPEAT)**.

## 6. PM & Cleaning Compliance + Assets & Leases
* **🗓️ PM & Cleaning:** Shows powertrain-aware Oil (ICE only), Tire Rotation, and Cleaning compliance badges.
* **📋 Assets & Leases:** Full VIN/Plate/Contract ledger with red highlights for plates or leases expiring within **30 days**.

## 7. System Audit & Change Log + Shift Recovery (📜 Log)
Click **📜 Log** in the topbar (or **📊 Reports → 📜 Audit Log**) to review every change across Tech Profiles, Vehicles, Deployments, Incidents, Accidents, and Settings. Every edit displays the **On-Desk Actor**, **Target Name**, and **Before → After** diff chips.
* **♻️ Recover Shift:** Click **♻️ Recover Shift**, paste the `RECOVERY_JSON:{...}` payload from a `DELETE_SHIFT_PERMANENT` log entry, and submit to restore the shift and van status immediately.
