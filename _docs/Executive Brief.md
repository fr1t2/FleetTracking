# VEO Dispatch ROI & Company-Wide Expansion Plan

## 1. Executive Value Proposition

VEO Dispatch replaces fragmented spreadsheets, whiteboard rosters, Slack/SMS handoffs, and disconnected maintenance trackers with a single, zero-license-fee operational platform built directly on Google Workspace.

| **Operational Pillar**         | **Before VEO Dispatch**                                              | **With VEO Dispatch**                                                                        | **Business Impact**                                                                               |
| ------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Shift Launch & Dispatch**    | Manual roster checks, verbal zone handoffs, unlogged mid-shift moves | Visual Staging Bullpen, live Solo/Double-Up math, Shift Baseline & Shift Progression log     | Cuts shift-launch admin time by **15–25 min/shift** across 3 daily shifts                         |
| **Fleet Uptime & Maintenance** | Delayed issue reporting, untracked shop progress, surprise OOS vans  | Live **Fleet Health %**, weighted minor tickets, open progress notes, instant email alerts   | Faster repair turnaround; prevents minor issues from escalating into OOS downtime                 |
| **Safety & Risk Governance**   | Informal driver holds, scattered accident notes, verbal check-ins    | Enforced Driving Restrictions ledger, dedicated `Accidents_Log`, 2-step Safety Confirmation  | Reduces repeat incidents, accelerates insurance claims, creates defensible HR/safety audit trails |
| **Asset & Inventory Control**  | Unverified battery counts, missing tool bags, untracked e-keys       | Battery Out/In discrepancy enforcement, Tools/Clean checklist, mandatory 4-item Retire check | Direct reduction in lost batteries, tools, Samsara gateways, and lease return penalties           |
| **Software Spend**             | Commercial fleet/dispatch SaaS ($30–$60/vehicle/mo + per-seat fees)  | **$0/month incremental license cost** (runs on existing Google Workspace)                    | Eliminates **$15k–$30k+/year** per mid-size market in third-party SaaS fees                       |

## 2. Illustrative Annual ROI Model

Assumptions for a typical single market (**25 vehicles**, **3 shifts/day**, **365 days/year**):

|**Value Driver**|**Conservative Basis**|**Annual Value (1 Market)**|**Annual Value (10 Markets)**|
|---|---|---|---|
|**Dispatcher & Supervisor Time Saved**|30 min/day saved across 3 shifts @ $28/hr loaded|$5,110|$51,100|
|**Commercial SaaS License Avoidance**|Replaces ~$35/van/mo dispatch + fleet tool (25 vans)|$10,500|$105,000|
|**Avoided Battery, Tool & Asset Loss**|2 fewer lost batteries/tool kits/mo @ $150 avg|$3,600|$36,000|
|**Reduced Lease Return & OOS Penalties**|Enforced 4-step retire check + faster OOS turnaround|$4,800|$48,000|
|**Total Estimated Annual Value**||**$24,010 / yr**|**$240,100 / yr**|

_(Excludes high-severity upside: preventing even one major preventable accident via Driving Restrictions or Samsara coaching enforcement saves $10,000–$50,000+ in deductible, downtime, and liability costs.)_

## 3. Multi-Market Expansion Architecture

The system has already been architected with multi-market standardization in `_Config` (`Market_ID`, `Market_Name`, `Timezone`, Shift Windows, Health Thresholds, and Notification Rules):

- **Market-Level Isolation (Spoke Model):** Each market operates its own lightweight Google Sheet + Web App instance. Local markets experience fast load times, zero cross-market data collisions, and full autonomy over local zones, dispatchers, and shift windows via the **Enterprise Settings** page.
    
- **Corporate Rollup (Hub Model):** Because every market shares an identical tab and column schema (`Vehicles`, `Deployments`, `Incidents_Service`, `Accidents_Log`, `Tech_Profiles`, `Audit_Log`) stamped with `Market_ID`, a central **Master Executive Sheet** (or **BigQuery + Looker Studio** pipeline) can automatically aggregate all markets nightly or hourly for regional/national visibility:
    
    - Cross-market **Fleet Health %** and OOS leaderboard
        
    - National **Accident & Samsara Violation** trends
        
    - Fleet utilization (% vans dispatched per shift) and battery/zone throughput
        
    - Standardized **Audit Trail** across every OM, OS, and Lead
        

## 4. What Is Needed to Take It Fleet-Wide

To scale cleanly from a single pilot market to a company-wide standard, execute these **5 workstreams**:

1. **Google Workspace Governance & Deployment:**
    
    - Host the master template and all market instances under a dedicated company service account (e.g., `ops-systems@company.com`) so ownership never ties to an individual employee.
        
    - Deploy Web Apps with **Domain-only access** so Google Workspace automatically identifies Sheet Editors for the **Enterprise Settings** page without relying on shared PINs.
        
2. **Centralized Code Deployment (`clasp` / Apps Script Library):**
    
    - Move the backend `.gs` files into a versioned **Apps Script Library** (or manage deployments via Google's `clasp` CLI + GitHub repository). Pushing a bug fix or new feature then updates all markets simultaneously instead of copy-pasting code into each sheet.
        
3. **Standardized Market Onboarding Kit (30-Minute Spin-Up):**
    
    - Maintain one locked **Gold Master Template** sheet.
        
    - Onboarding a new city = _Make a Copy_ → open **⚙️ Enterprise Settings** → set `Market_ID`, `Market_Name`, `Timezone`, Shift Windows, Notification Emails, Zones, and Dispatchers → import `Vehicles` and `Tech_Profiles` → run `setupDailyDigestTrigger` once.
        
4. **Master Aggregator & Executive BI Dashboard:**
    
    - Build a lightweight Apps Script **Nightly Sync Job** that reads each market's Sheet ID from a central `Market_Registry` tab and appends daily KPIs (Fleet Health, Active Vans, OOS Count, Shifts Run, Accidents, Call-Offs) into a single **Looker Studio** executive dashboard.
        
5. **Phase 2+ Enterprise Integrations (Optional Future Roadmap):**
    
    - **Samsara API:** Auto-sync live odometer readings (triggering oil-change alerts automatically) and pull safety violation events directly into Tech Profiles.
        
    - **Slack / Google Chat Webhooks:** Mirror immediate OOS and Accident alerts into regional ops channels alongside email.
        
    - **HRIS / Scheduling Sync:** One-click import of active rosters and scheduled shifts from payroll/HR platforms.