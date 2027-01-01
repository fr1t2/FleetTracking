/**
 * @fileoverview Automatic Multi-Market Sheet Schema & Config Migration Engine
 *
 * ============================================================================
 * HOW TO ADD A NEW SCHEMA MIGRATION (WHEN SHIPPING A NEW FEATURE VIA CLASP)
 * ============================================================================
 * 1. Bump `CURRENT_SCHEMA_VERSION` below by +1 (e.g., 2 -> 3).
 * 2. Scroll to the bottom of `ensureSchemaUpToDate_()` and add a new stanza:
 *
 *      if (lockedCurrent < 3) {
 *        ensureTab_(ss, 'Tab_Name', ['Col1', 'Col2']);
 *        ensureColumnHeader_(ss, 'Vehicles', 33, 'New Column');
 *        ensureConfigKey_(ss, 'New_Key', 'Default');
 *        ensureConfigListColumn_(ss, 14, 'New List', ['Option A', 'Option B']);
 *      }
 *
 * 3. NEVER edit or delete old `if (lockedCurrent < N)` stanzas — older markets
 *    or newly copied templates rely on running them sequentially to catch up.
 * 4. Keep every stanza idempotent (safe to re-run without wiping existing data).
 * 5. Push to `dev` to test on Staging first, then merge to `main` to roll out
 *    to all Production markets automatically on their next page load.
 * ============================================================================
 */

const CURRENT_SCHEMA_VERSION = 15;

/**
 * Called automatically at the start of getDashboardState() in WebApp.gs.
 * Fast-exits in <5ms once the market sheet is already on CURRENT_SCHEMA_VERSION.
 */
function ensureSchemaUpToDate_() {
  const props = PropertiesService.getScriptProperties();
  const current = parseInt(props.getProperty('SCHEMA_VERSION') || '0', 10);
  if (current >= CURRENT_SCHEMA_VERSION) return;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;

  try {
    const lockedCurrent = parseInt(props.getProperty('SCHEMA_VERSION') || '0', 10);
    if (lockedCurrent >= CURRENT_SCHEMA_VERSION) return;

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = Session.getScriptTimeZone();

    // ------------------------------------------------------------------------
    // STANZA v1: Enterprise Baseline (Phases 1–6)
    // ------------------------------------------------------------------------
    if (lockedCurrent < 1) {
      ensureTab_(ss, 'Attendance_Log', ['Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By']);

      ensureTab_(ss, 'Restriction_Log', [
        'Restriction ID',
        'Tech Name',
        'Status',
        'Date Restricted',
        'Reason',
        'Restricted By',
        'Date Lifted',
        'Lift Note',
        'Lifted By'
      ]);

      ensureTab_(ss, 'Accidents_Log', [
        'Accident ID',
        'Date Reported',
        'Vehicle Name',
        'Rental ID',
        'Driver',
        'Report Filed',
        'Report Number',
        'Damage Location',
        'Description',
        'Service Ticket ID',
        'Logged By',
        'Created Timestamp'
      ]);

      ensureColumnHeader_(ss, 'Vehicles', 25, 'Lifecycle / Retired Notes');

      ensureColumnHeader_(ss, 'Deployments', 30, 'Role');
      ensureColumnHeader_(ss, 'Deployments', 31, 'Dispatched By');
      ensureColumnHeader_(ss, 'Deployments', 32, 'Shift Change Log');
      ensureColumnHeader_(ss, 'Deployments', 33, 'End Shift Checklist');

      ensureColumnHeader_(ss, 'Incidents_Service', 14, 'Severity');
      ensureColumnHeader_(ss, 'Incidents_Service', 15, 'Impact Weight');
      ensureColumnHeader_(ss, 'Incidents_Service', 16, 'Progress Notes');

      ensureConfigListColumn_(ss, 13, 'Roles', ['Technician', 'Rover', 'Mechanic']);

      ensureConfigKey_(ss, 'Market_ID', 'MKT-01');
      ensureConfigKey_(ss, 'Market_Name', 'FleetTracking');
      ensureConfigKey_(ss, 'App_Brand_Name', 'FleetTracking');
      ensureConfigKey_(ss, 'App_Accent_Color', '#00b8cc');
      ensureConfigKey_(ss, 'Timezone', tz);
      ensureConfigKey_(ss, 'Require_Battery_Match', 'FALSE');

      ensureConfigKey_(ss, 'Shift_1_Name', 'First Shift');
      ensureConfigKey_(ss, 'Shift_1_Start', '05:00');
      ensureConfigKey_(ss, 'Shift_1_End', '13:30');
      ensureConfigKey_(ss, 'Shift_2_Name', 'Second Shift');
      ensureConfigKey_(ss, 'Shift_2_Start', '13:30');
      ensureConfigKey_(ss, 'Shift_2_End', '22:00');
      ensureConfigKey_(ss, 'Shift_3_Name', 'Third Shift');
      ensureConfigKey_(ss, 'Shift_3_Start', '22:00');
      ensureConfigKey_(ss, 'Shift_3_End', '05:00');

      ensureConfigKey_(ss, 'Health_Default_Weight', '10');
      ensureConfigKey_(ss, 'Health_Green_Min', '80');
      ensureConfigKey_(ss, 'Health_Yellow_Min', '60');

      ensureConfigKey_(ss, 'Notify_Service_Mode', 'Off');
      ensureConfigKey_(ss, 'Notify_Service_Emails', '');
      ensureConfigKey_(ss, 'Notify_Fleet_Mode', 'Off');
      ensureConfigKey_(ss, 'Notify_Fleet_Emails', '');
      ensureConfigKey_(ss, 'Notify_Accident_Mode', 'Off');
      ensureConfigKey_(ss, 'Notify_Accident_Emails', '');
      ensureConfigKey_(ss, 'Notify_Digest_Hour', '7');
    }

    // ------------------------------------------------------------------------
    // STANZA v2: Powertrain, Ownership, Odometer & Preventive Maintenance (PM)
    // Prepares multi-market HQ rollups and EV vs. ICE maintenance schedules.
    // ------------------------------------------------------------------------
    if (lockedCurrent < 2) {
      // 1. Extended Asset & PM columns on Vehicles (Cols Z–AF / 26–32)
      ensureColumnHeader_(ss, 'Vehicles', 26, 'Powertrain'); // ICE | EV | Hybrid
      ensureColumnHeader_(ss, 'Vehicles', 27, 'Ownership Type'); // Owned | Leased | Rental
      ensureColumnHeader_(ss, 'Vehicles', 28, 'Contract End Date'); // YYYY-MM-DD
      ensureColumnHeader_(ss, 'Vehicles', 29, 'Odometer'); // Current mileage
      ensureColumnHeader_(ss, 'Vehicles', 30, 'Last Tire Rotation'); // YYYY-MM-DD
      ensureColumnHeader_(ss, 'Vehicles', 31, 'Last Cleaned Date'); // YYYY-MM-DD
      ensureColumnHeader_(ss, 'Vehicles', 32, 'Last Cleaned By'); // Dispatcher / Tech

      // 2. Market-configurable PM interval defaults in _Config
      ensureConfigKey_(ss, 'PM_Oil_Days', '90');
      ensureConfigKey_(ss, 'PM_Oil_Miles', '5000');
      ensureConfigKey_(ss, 'PM_TireRot_ICE_Days', '90');
      ensureConfigKey_(ss, 'PM_TireRot_EV_Days', '60');
      ensureConfigKey_(ss, 'PM_Clean_Days', '14');
      ensureConfigKey_(ss, 'PM_Warn_Lead_Days', '7');
    }

    // ------------------------------------------------------------------------
    // STANZA v3: Scheduled Fleet Notification Rules & Daily HQ Rollup Snapshot
    // ------------------------------------------------------------------------
    if (lockedCurrent < 3) {
      ensureConfigKey_(ss, 'Sched_PM_Cadence', 'Off');
      ensureConfigKey_(ss, 'Sched_PM_Day', 'Monday');
      ensureConfigKey_(ss, 'Sched_PM_Emails', '');

      ensureConfigKey_(ss, 'Sched_Clean_Cadence', 'Off');
      ensureConfigKey_(ss, 'Sched_Clean_Day', 'Monday');
      ensureConfigKey_(ss, 'Sched_Clean_Emails', '');

      ensureConfigKey_(ss, 'Sched_Expiry_Cadence', 'Off');
      ensureConfigKey_(ss, 'Sched_Expiry_Day', 'Monday');
      ensureConfigKey_(ss, 'Sched_Expiry_Emails', '');

      ensureConfigKey_(ss, 'Sched_Idle_Cadence', 'Off');
      ensureConfigKey_(ss, 'Sched_Idle_Day', 'Monday');
      ensureConfigKey_(ss, 'Sched_Idle_Emails', '');

      ensureConfigKey_(ss, 'HQ_Auto_Snapshot', 'TRUE');
    }

    // ------------------------------------------------------------------------
    // STANZA v4: Employee Schedule, Employment Type & Shift Headcount Targets
    // ------------------------------------------------------------------------
    if (lockedCurrent < 4) {
      ensureColumnHeader_(ss, 'Tech_Profiles', 20, 'Employment Type'); // Full-Time | Part-Time
      ensureConfigKey_(ss, 'Shift_1_Positions', '20');
      ensureConfigKey_(ss, 'Shift_2_Positions', '20');
      ensureConfigKey_(ss, 'Shift_3_Positions', '15');
    }

    // ------------------------------------------------------------------------
    // STANZA v5: Configurable Active Shifts (1-3) & Per-Shift Time Presets
    // ------------------------------------------------------------------------
    if (lockedCurrent < 5) {
      ensureConfigKey_(ss, 'Shift_1_Enabled', 'TRUE');
      ensureConfigKey_(
        ss,
        'Shift_1_Presets',
        '05:00-13:00, 05:30-13:30, 06:00-14:00, 06:30-14:30, 07:00-15:00, 06:00-16:00'
      );
      ensureConfigKey_(ss, 'Shift_2_Enabled', 'TRUE');
      ensureConfigKey_(ss, 'Shift_2_Presets', '13:00-21:00, 13:30-21:30, 14:00-22:00, 14:30-22:30, 15:00-23:00');
      ensureConfigKey_(ss, 'Shift_3_Enabled', 'TRUE');
      ensureConfigKey_(ss, 'Shift_3_Presets', '21:00-05:00, 21:30-05:30, 22:00-06:00, 22:30-06:30, 23:00-07:00');
    }

    // ------------------------------------------------------------------------
    // STANZA v6: Structured Audit_Log Columns (Actor, Target Name, Changes JSON)
    // ------------------------------------------------------------------------
    if (lockedCurrent < 6) {
      ensureTab_(ss, 'Audit_Log', [
        'Log ID',
        'Timestamp',
        'User Email',
        'Action Type',
        'Target Entity',
        'Record ID',
        'Details / Change Delta',
        'Actor',
        'Target Name',
        'Changes JSON'
      ]);
      ensureColumnHeader_(ss, 'Audit_Log', 8, 'Actor');
      ensureColumnHeader_(ss, 'Audit_Log', 9, 'Target Name');
      ensureColumnHeader_(ss, 'Audit_Log', 10, 'Changes JSON');
    }

    // ------------------------------------------------------------------------
    // STANZA v7: Configurable Utilization Modes & Per-Vehicle/Market Baselines
    // ------------------------------------------------------------------------
    if (lockedCurrent < 7) {
      ensureColumnHeader_(ss, 'Vehicles', 33, 'Util Baseline Date'); // Col AG (33)
      ensureConfigKey_(ss, 'Util_Mode', 'daily'); // daily | shift_slots | hours
      ensureConfigKey_(ss, 'Util_Target_Shifts_Per_Day', 'auto'); // auto (= active shifts) or 1..3
      ensureConfigKey_(ss, 'Util_Target_Hours_Per_Day', '16'); // Used when Util_Mode = hours
      ensureConfigKey_(ss, 'Util_Idle_Threshold_Pct', '30'); // Rental idle warning cutoff %
      ensureConfigKey_(ss, 'Util_Baseline_Date', ''); // Optional market-wide YYYY-MM-DD floor
    }

    // ------------------------------------------------------------------------
    // STANZA v8: Roster Roles (Support Group), Samsara_Log & Tech_Notes_Log
    // ------------------------------------------------------------------------
    if (lockedCurrent < 8) {
      ensureColumnHeader_(ss, 'Tech_Profiles', 21, 'Roster Role'); // Col U (21): Tech | OS | Pitmaster | OM | Lead
      ensureConfigListColumn_(ss, 14, 'Roster Roles', ['Tech', 'OS', 'Pitmaster', 'OM', 'Lead']);

      ensureTab_(ss, 'Samsara_Log', [
        'Violation ID',
        'Tech Name',
        'Status',
        'Date Logged',
        'Violation Note',
        'Logged By',
        'Date Resolved',
        'Resolution Note',
        'Resolved By'
      ]);

      ensureTab_(ss, 'Tech_Notes_Log', ['Note ID', 'Timestamp', 'Tech Name', 'Note', 'Logged By']);
    }

    // ------------------------------------------------------------------------
    // STANZA v9: Command HQ Remote Field Lockout Policy
    // ------------------------------------------------------------------------
    if (lockedCurrent < 9) {
      ensureConfigKey_(ss, 'HQ_Locked_Fields', '[]');
    }

    // ------------------------------------------------------------------------
    // STANZA v10: Command HQ Real-Time Push Bridge (Optional Master ID)
    // ------------------------------------------------------------------------
    if (lockedCurrent < 10) {
      ensureConfigKey_(ss, 'HQ_Master_Sheet_ID', '');
    }

    // ------------------------------------------------------------------------
    // STANZA v11: Admin PIN Default & Configurable Shift Late Buffer Minutes
    // ------------------------------------------------------------------------
    if (lockedCurrent < 11) {
      ensureConfigKey_(ss, 'Settings_Admin_PIN', '');
      ensureConfigKey_(ss, 'Shift_Late_Buffer_Mins', '0');
    }

    // ------------------------------------------------------------------------
    // STANZA v12: Rebalance Target Drop-Off Zone (Deployments & Vehicles Col AH)
    // ------------------------------------------------------------------------
    if (lockedCurrent < 12) {
      ensureColumnHeader_(ss, 'Deployments', 34, 'Target Zone'); // Col AH (34)
      ensureColumnHeader_(ss, 'Vehicles', 34, 'Target Zone'); // Col AH (34)
    }

    // ------------------------------------------------------------------------
    // STANZA v13: Per-Shift Custom Start / End Overrides on Deployments
    // ------------------------------------------------------------------------
    if (lockedCurrent < 13) {
      ensureColumnHeader_(ss, 'Deployments', 35, 'Custom Start'); // Col AI (35)
      ensureColumnHeader_(ss, 'Deployments', 36, 'Custom End'); // Col AJ (36)
    }

    // ------------------------------------------------------------------------
    // STANZA v14: Email Branding, Deep Links & Technician Compliance Alerts
    // ------------------------------------------------------------------------
    if (lockedCurrent < 14) {
      ensureConfigKey_(ss, 'Notify_Dashboard_Url', '');
      ensureConfigKey_(ss, 'Notify_Email_Header_Title', '');
      ensureConfigKey_(ss, 'Notify_Email_Logo_Url', '');
      ensureConfigKey_(ss, 'Notify_Email_Intro_Text', '');
      ensureConfigKey_(ss, 'Notify_Email_Footer_Text', '');
      ensureConfigKey_(ss, 'Notify_Tech_Mode', 'Off');
      ensureConfigKey_(ss, 'Notify_Tech_Emails', '');
      ensureConfigKey_(ss, 'Sched_Tech_Cadence', 'Off');
      ensureConfigKey_(ss, 'Sched_Tech_Day', 'Monday');
      ensureConfigKey_(ss, 'Sched_Tech_Emails', '');
    }

    // ------------------------------------------------------------------------
    // STANZA v15: 2FA Bypass Allowlist (Direct Sign-In without Email OTP)
    // ------------------------------------------------------------------------
    if (lockedCurrent < 15) {
      ensureConfigKey_(ss, 'Auth_Skip_2FA_Emails', '');
    }

    SpreadsheetApp.flush();
    props.setProperty('SCHEMA_VERSION', String(CURRENT_SCHEMA_VERSION));

    if (typeof logAudit === 'function') {
      logAudit(
        'SCHEMA_MIGRATION',
        'System',
        'Schema',
        `Upgraded schema v${lockedCurrent} -> v${CURRENT_SCHEMA_VERSION}`
      );
    }
  } catch (err) {
    console.error('Schema migration failed: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Optional Utility: Run manually from the Apps Script editor if you ever want
 * to force a market sheet to re-verify all schema stanzas from v0.
 */
function resetSchemaVersion() {
  PropertiesService.getScriptProperties().deleteProperty('SCHEMA_VERSION');
  ensureSchemaUpToDate_();
}

// ============================================================================
// REUSABLE MIGRATION HELPERS (Safe / Idempotent)
// ============================================================================

function ensureTab_(ss, tabName, headers) {
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    }
  }
  return sheet;
}

function ensureColumnHeader_(ss, tabName, colIndex, headerText) {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet) return;
  if (sheet.getMaxColumns() < colIndex) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), colIndex - sheet.getMaxColumns());
  }
  const cell = sheet.getRange(1, colIndex);
  if (!String(cell.getValue() || '').trim()) {
    cell.setValue(headerText).setFontWeight('bold');
  }
}

function ensureConfigKey_(ss, key, defaultValue) {
  const cSheet = ss.getSheetByName('_Config');
  if (!cSheet) return;

  const lastRow = Math.max(cSheet.getLastRow(), 1);
  const colA = cSheet.getRange(1, 1, lastRow, 1).getValues();
  let insertRow = lastRow + 1;

  for (let i = 1; i < colA.length; i++) {
    const existingKey = String(colA[i][0] || '').trim();
    if (existingKey === key) return;
    if (!existingKey && insertRow === lastRow + 1) {
      insertRow = i + 1;
    }
  }

  cSheet.getRange(insertRow, 1, 1, 2).setValues([[key, defaultValue]]);
}

function ensureConfigListColumn_(ss, colIndex, headerText, defaultItems) {
  const cSheet = ss.getSheetByName('_Config');
  if (!cSheet) return;

  if (cSheet.getMaxColumns() < colIndex) {
    cSheet.insertColumnsAfter(cSheet.getMaxColumns(), colIndex - cSheet.getMaxColumns());
  }

  const headCell = cSheet.getRange(1, colIndex);
  if (!String(headCell.getValue() || '').trim()) {
    headCell.setValue(headerText).setFontWeight('bold');
  }

  if (!defaultItems || defaultItems.length === 0) return;

  const lastRow = Math.max(cSheet.getLastRow(), 2);
  const existing = cSheet
    .getRange(2, colIndex, lastRow - 1, 1)
    .getValues()
    .map((r) => String(r[0] || '').trim())
    .filter(Boolean);

  if (existing.length === 0) {
    cSheet.getRange(2, colIndex, defaultItems.length, 1).setValues(defaultItems.map((item) => [item]));
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    CURRENT_SCHEMA_VERSION,
    ensureSchemaUpToDate_,
    resetSchemaVersion,
    ensureTab_,
    ensureColumnHeader_,
    ensureConfigKey_,
    ensureConfigListColumn_
  };
}
