# FleetTracking Schema v10 — Instant Real-Time Push to VEO Command HQ

Adds `src/HQPushBridge.gs` so marking a van **Out of Service**, **closing a service ticket**, **dispatching**, or **ending a shift** pushes directly to Master HQ within seconds—while remaining 100% non-blocking if HQ is ever offline.

## Apply in 3 Steps (Windows PowerShell)

1. Extract `veo-dispatch-hq-realtime-push-patch.zip` into your **`FleetTracking`** root folder.
2. Run the idempotent patcher:
   ```powershell
   node scripts/apply_hq_realtime_push.js
   ```
3. Format, run the full quality gate, and push to `dev` (Staging):
   ```powershell
   npm run format
   npm run check
   git add src/ tests/ scripts/ cspell.json .eslintrc.json HQ_REALTIME_PUSH_GUIDE.md
   git commit -m "Schema v10: Non-blocking instant vehicle status push to VEO Command HQ"
   git push origin dev
   ```
4. **Activate in VEO Command HQ (2 Clicks):**
   Open **VEO Command HQ -> Market Directory & Links** and click:
   - **Enable 5m Auto-Sync** (installs the 5-minute fallback background trigger).
   - **Link Instant Push** (writes Master HQ's Sheet ID into every connected market's `_Config` tab automatically).
     _Note:_ Make sure the Google account running each local market's Web App has **Editor** access to the Master HQ Google Sheet so it can write instant status updates.
