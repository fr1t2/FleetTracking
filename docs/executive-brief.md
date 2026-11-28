# Executive Brief — ROI & Company-Wide HQ Expansion Plan

## 1. Executive Value Proposition

VEO Dispatch replaces fragmented spreadsheets, whiteboard rosters, Slack/SMS handoffs, and disconnected maintenance trackers with a single, **$0/month incremental license** operational platform built directly on Google Workspace.

| Operational Pillar | Before VEO Dispatch | With VEO Dispatch (Schema `v3`) | Business Impact |
| :--- | :--- | :--- | :--- |
| **Shift Launch & Dispatch** | Manual roster checks, verbal zone handoffs, unlogged moves | Visual Staging Bullpen, Solo/Double-Up math, Shift Baseline & Progression log | Cuts shift-launch admin time by **15–25 min/shift** across 3 daily shifts |
| **Fleet Utilization & Rentals** | No visibility into idle rentals or vehicle usage windows | **Fleet Command View** + `7/30/60/90d` Utilization Report + automatic **Idle Rental (`< 30%`)** flags | Eliminates "ghost burn" by flagging underutilized rentals for immediate return |
| **EV vs. ICE Maintenance** | Generic trackers, missed tire rotations, surprise OOS vans | Powertrain-aware PM (hides oil on EVs, tighter EV tire rotation), live **Health %**, **MTTR by Agency** | Cuts downtime, prevents preventable wear, gives hard vendor leverage |
| **Safety & Risk Governance** | Informal driver holds, scattered accident notes | Enforced Driving Restrictions ledger, `Accidents_Log`, 2-step Safety Check-In | Reduces repeat incidents and builds defensible HR/safety audit trails |
| **Multi-Market Visibility** | Manual weekly city spreadsheets | Automated daily **`_HQ_Snapshot`** (`Contract v1.0`) across every market | Turnkey foundation for national **VEO Command HQ** executive BI |

---

## 2. Illustrative Annual ROI Model

Assumptions for a typical single market (**25 vehicles**, **3 shifts/day**, **365 days/year**):

| Value Driver | Conservative Basis | Annual Value (1 Market) | Annual Value (10 Markets) |
| :--- | :--- | :---: | :---: |
| **Dispatcher & Supervisor Time Saved** | 30 min/day saved across 3 shifts @ $28/hr loaded | $5,110 | $51,100 |
| **Commercial SaaS License Avoidance** | Replaces ~$35/van/mo dispatch + fleet tool (25 vans) | $10,500 | $105,000 |
| **Avoided Battery, Tool & Asset Loss** | 2 fewer lost batteries/tool kits/mo @ $150 avg | $3,600 | $36,000 |
| **Reduced Lease Return, Idle Rental & OOS Penalties** | Idle rental radar + 4-step retire check + faster MTTR | $4,800 | $48,000 |
| **Total Estimated Annual Value** | | **$24,010 / yr** | **$240,100 / yr** |

*(Excludes high-severity upside: preventing even one major preventable accident via Driving Restrictions or Samsara coaching enforcement saves $10,000–$50,000+ in deductible, downtime, and liability costs.)*

---

## 3. Multi-Market HQ Rollup Architecture (Ready Today)

Every market already publishes a standardized daily **`_HQ_Snapshot`** tab powered by `AnalyticsManager.gs → getMarketFleetMetrics()` (`Contract v1.0`):

* **Spoke Isolation:** Each city runs on its own fast Google Sheet with autonomous local settings (`Market_ID`, `Timezone`, Shift Windows, Zones, PM Intervals, Scheduled Alerts).
* **Centralized Code & Quality Governance:** One GitHub repo (`fr1t2/FleetTracking`) deploys to all markets simultaneously via GitHub Actions + `clasp`, protected by ESLint, CSpell, Prettier, and Jest coverage gates, with automatic `SchemaManager.gs` upgrades.
* **Next Step — VEO Command HQ Hub:** When ready to launch the company-wide fleet portal, a lightweight HQ aggregator simply reads Row 2 of `_HQ_Snapshot` from each market Sheet ID in a central `Market_Registry` to power:
  1. National **Fleet Health %**, **Utilization %**, and **OOS** leaderboard across all cities
  2. Cross-market **Rental Agency MTTR** comparison (Enterprise vs. Penske nationally)
  3. **EV vs. ICE** fleet mix, PM compliance, and downtime benchmarks
  4. National **Idle Rental** and **Expiring Lease/Plate** radar
