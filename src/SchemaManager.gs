/**
 * @fileoverview Automatic Multi-Market Sheet Schema & Config Migration Engine
 *
 * ============================================================================
 * HOW TO ADD A NEW SCHEMA MIGRATION (WHEN SHIPPING A NEW FEATURE VIA CLASP)
 * ============================================================================
 * 1. Bump `CURRENT_SCHEMA_VERSION` below by +1 (e.g., 1 -> 2).
 * 2. Scroll to the bottom of `ensureSchemaUpToDate_()` and add a new stanza:
 *
 *      if (current < 2) {
 *        // Use the built-in helpers at the bottom of this file:
 *        //   ensureTab_(ss, 'Tab_Name', ['Col1', 'Col2']);
 *        //   ensureColumnHeader_(ss, 'Vehicles', 26, 'New Column');
 *        //   ensureConfigKey_(ss, 'Enable_Coast_Fuel', 'TRUE');
 *        //   ensureConfigListColumn_(ss, 14, 'New List', ['Option A', 'Option B']);
 *      }
 *
 * 3. NEVER edit or delete old `if (current < N)` stanzas — older markets or
 *    newly copied templates rely on running them sequentially to catch up.
 * 4. Keep every stanza idempotent (safe to re-run without wiping existing data).
 * 5. Push to `dev` to test on Staging first, then merge to `main` to roll out
 *    to all Production markets automatically on their next page load.
 * ============================================================================
 */

const CURRENT_SCHEMA_VERSION = 1;

/**
 * Called automatically at the start of getDashboardState() in WebApp.gs.
 * Fast-exits in <5ms once the market sheet is already on CURRENT_SCHEMA_VERSION.
 */
function ensureSchemaUpToDate_() {
  const props = PropertiesService.getScriptProperties();
  const current = parseInt(props.getProperty('SCHEMA_VERSION') || '0', 10);
  if (current >= CURRENT_SCHEMA_VERSION) return;

  // Prevent race conditions if two dispatchers load the app at the same second
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;

  try {
    // Re-check inside the lock in case another request just finished migrating
    const lockedCurrent = parseInt(props.getProperty('SCHEMA_VERSION') || '0', 10);
    if (lockedCurrent >= CURRENT_SCHEMA_VERSION) return;

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = Session.getScriptTimeZone();

    // ------------------------------------------------------------------------
    // STANZA v1: Enterprise Baseline (Phases 1–6)
    // Ensures all required tabs, extended columns, and _Config defaults exist.
    // ------------------------------------------------------------------------
    if (lockedCurrent < 1) {
      // 1. Ensure supporting log tabs exist
      ensureTab_(ss, 'Attendance_Log', [
        'Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By'
      ]);

      ensureTab_(ss, 'Restriction_Log', [
        'Restriction ID', 'Tech Name', 'Status',
        'Date Restricted', 'Reason', 'Restricted By',
        'Date Lifted', 'Lift Note', 'Lifted By'
      ]);

      ensureTab_(ss, 'Accidents_Log', [
        'Accident ID', 'Date Reported', 'Vehicle Name', 'Rental ID', 'Driver',
        'Report Filed', 'Report Number', 'Damage Location', 'Description',
        'Service Ticket ID', 'Logged By', 'Created Timestamp'
      ]);

      // 2. Ensure extended columns exist on core tabs
      ensureColumnHeader_(ss, 'Vehicles', 25, 'Lifecycle / Retired Notes');

      ensureColumnHeader_(ss, 'Deployments', 30, 'Role');
      ensureColumnHeader_(ss, 'Deployments', 31, 'Dispatched By');
      ensureColumnHeader_(ss, 'Deployments', 32, 'Shift Change Log');
      ensureColumnHeader_(ss, 'Deployments', 33, 'End Shift Checklist');

      ensureColumnHeader_(ss, 'Incidents_Service', 14, 'Severity');
      ensureColumnHeader_(ss, 'Incidents_Service', 15, 'Impact Weight');
      ensureColumnHeader_(ss, 'Incidents_Service', 16, 'Progress Notes');

      // 3. Ensure _Config Col M (Roles) exists with defaults
      ensureConfigListColumn_(ss, 13, 'Roles', ['Technician', 'Rover', 'Mechanic', 'Trainer']);

      // 4. Ensure core Enterprise _Config keys exist (never overwrites existing values)
      ensureConfigKey_(ss, 'Market_ID', 'MKT-01');
      ensureConfigKey_(ss, 'Market_Name', 'VEO Dispatch');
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
    // TEMPLATE FOR YOUR NEXT MIGRATION (Uncomment & bump CURRENT_SCHEMA_VERSION to 2)
    // ------------------------------------------------------------------------
    /*
    if (lockedCurrent < 2) {
      // Example A: Add a new feature toggle in _Config Col A/B
      ensureConfigKey_(ss, 'Enable_Coast_Fuel', 'TRUE');
      ensureConfigKey_(ss, 'Enable_EVGo', 'TRUE');

      // Example B: Add a new column header to an existing sheet
      ensureColumnHeader_(ss, 'Vehicles', 26, 'Odometer');

      // Example C: Add a new dropdown list column in _Config (Col N = 14)
      ensureConfigListColumn_(ss, 14, 'Vendor Shops', ['Penske', 'Enterprise', 'Local Tire']);

      // Example D: Create a brand-new log tab
      ensureTab_(ss, 'Inspection_Log', ['Inspection ID', 'Date', 'Rental ID', 'Passed', 'Notes']);
    }
    */

    SpreadsheetApp.flush();
    props.setProperty('SCHEMA_VERSION', String(CURRENT_SCHEMA_VERSION));

    if (typeof logAudit === 'function') {
      logAudit('SCHEMA_MIGRATION', 'System', 'Schema', `Upgraded schema v${lockedCurrent} -> v${CURRENT_SCHEMA_VERSION}`);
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

/**
 * Creates a sheet tab with bold headers if it does not already exist.
 */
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

/**
 * Ensures a column header exists at a specific 1-based column index.
 * Expands the sheet grid if needed; never overwrites an existing header.
 */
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

/**
 * Adds a Key/Value pair to _Config (Cols A & B) ONLY if the key is missing.
 * Preserves any existing market-specific value.
 */
function ensureConfigKey_(ss, key, defaultValue) {
  const cSheet = ss.getSheetByName('_Config');
  if (!cSheet) return;

  const lastRow = Math.max(cSheet.getLastRow(), 1);
  const colA = cSheet.getRange(1, 1, lastRow, 1).getValues();
  let insertRow = lastRow + 1;

  for (let i = 1; i < colA.length; i++) {
    const existingKey = String(colA[i][0] || '').trim();
    if (existingKey === key) return; // Already exists — do not touch
    if (!existingKey && insertRow === lastRow + 1) {
      insertRow = i + 1; // Reuse first blank slot in Col A
    }
  }

  cSheet.getRange(insertRow, 1, 1, 2).setValues([[key, defaultValue]]);
}

/**
 * Ensures a dropdown list column exists in _Config and seeds default items
 * ONLY if the column currently has no values below row 1.
 */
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
  const existing = cSheet.getRange(2, colIndex, lastRow - 1, 1).getValues()
    .map(r => String(r[0] || '').trim())
    .filter(Boolean);

  if (existing.length === 0) {
    cSheet.getRange(2, colIndex, defaultItems.length, 1)
      .setValues(defaultItems.map(item => [item]));
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    CURRENT_SCHEMA_VERSION, ensureSchemaUpToDate_, resetSchemaVersion,
    ensureTab_, ensureColumnHeader_, ensureConfigKey_, ensureConfigListColumn_
  };
}