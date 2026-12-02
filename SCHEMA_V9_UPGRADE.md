# FleetTracking Schema v9 — HQ Field Lock Enforcement Patch

This patch adds lightweight, autonomous enforcement for `HQ_Locked_Fields` pushed remotely by **VEO Command HQ**. If HQ is offline or disconnected, local markets continue operating normally using whatever lock policy is stored in `_Config`.

## Apply in 3 Steps (Windows PowerShell)

1. Extract `veo-dispatch-schema-v9-hq-locks-patch.zip` into the root of your **`FleetTracking`** repository.
2. Run the idempotent patcher once (it updates `SchemaManager.gs`, `WebApp.gs`, `FleetManager.gs`, `JS_Fleet_Roster.html`, `cspell.json`, and `.eslintrc.json` in place without overwriting your other Schema v8 code):
   ```powershell
   node scripts/apply_schema_v9_locks.js
   ```
3. Format, run the full quality gate (ESLint, CSpell, Prettier, Jest), and push to `dev` (Staging):
   ```powershell
   npm run format
   npm run check
   git add src/ tests/ scripts/ cspell.json .eslintrc.json SCHEMA_V9_UPGRADE.md
   git commit -m "Schema v9: Enforce VEO Command HQ field lockouts (HQ_Locked_Fields)"
   git push origin dev
   ```
4. _(Optional)_ After verifying on Staging (push a lock policy from **VEO Command HQ -> Field Locks & Audit**, then open **Edit Vehicle Specs** on the Staging market sheet to confirm the `HQ Locked` badges and disabled inputs), merge `dev` into `main` to roll out Schema `v9` across all Production markets.
