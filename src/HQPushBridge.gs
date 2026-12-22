/**
 * @fileoverview VEO Dispatch â€” Non-Blocking Instant Push Bridge to VEO Command HQ
 *
 * When `HQ_Master_Sheet_ID` is set in `_Config`, pushes vehicle status changes
 * (OOS, Ticket Closed, Dispatched, Check-In, Specs Edit, Retire/Unretire) straight
 * to Master HQ's `Cache_Fleet` and `Cache_Live_Ops` tabs and bumps `HQ_State_Version`.
 *
 * 100% autonomous: wrapped in try/catch and fast-exits if `HQ_Master_Sheet_ID` is blank.
 */

function readLocalConfigKey_(ss, key) {
  const cSheet = ss.getSheetByName('_Config');
  if (!cSheet || cSheet.getLastRow() < 2) return '';
  const rows = cSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === key) {
      return String(rows[i][1] !== undefined && rows[i][1] !== null ? rows[i][1] : '').trim();
    }
  }
  return '';
}

function fmtPushDate_(val, tz) {
  if (!val) return '';
  if (val instanceof Date) return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  return String(val).trim();
}

function bumpMasterHQVersion_(hqSs) {
  const cfg = hqSs.getSheetByName('_HQ_Config');
  if (!cfg) return;
  const ver = String(Date.now());
  const rows = cfg.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === 'HQ_State_Version') {
      cfg.getRange(i + 1, 2).setValue(ver);
      return;
    }
  }
  cfg.appendRow(['HQ_State_Version', ver]);
}

/**
 * Pushes a single vehicle's live status, health, and active dispatch row to Master HQ.
 * Never throws; safe to call after any FleetManager / DispatchManager mutation.
 */
function pushVehicleStatusToHQ_(ss, rentalId) {
  try {
    if (!ss || !rentalId) return false;
    const hqSheetId = readLocalConfigKey_(ss, 'HQ_Master_Sheet_ID');
    if (!hqSheetId) return false;

    const marketId = readLocalConfigKey_(ss, 'Market_ID') || 'MKT-01';
    const marketName = readLocalConfigKey_(ss, 'Market_Name') || marketId;
    const tz = readLocalConfigKey_(ss, 'Timezone') || Session.getScriptTimeZone();
    const targetRental = String(rentalId).trim();
    const targetLower = targetRental.toLowerCase();

    const vSheet = ss.getSheetByName('Vehicles');
    if (!vSheet || vSheet.getLastRow() < 2) return false;
    const vRows = vSheet.getDataRange().getValues();
    let vRow = null;
    for (let i = 1; i < vRows.length; i++) {
      if (
        String(vRows[i][1] || '')
          .trim()
          .toLowerCase() === targetLower
      ) {
        vRow = vRows[i];
        break;
      }
    }
    if (!vRow) return false;

    // Count open tickets & calculate health score for this vehicle
    const defaultWeight = Number(readLocalConfigKey_(ss, 'Health_Default_Weight') || 10);
    let openTickets = 0;
    let penalty = 0;
    const iSheet = ss.getSheetByName('Incidents_Service');
    if (iSheet && iSheet.getLastRow() >= 2) {
      const iRows = iSheet.getDataRange().getValues();
      for (let i = 1; i < iRows.length; i++) {
        const rId = String(iRows[i][3] || '')
          .trim()
          .toLowerCase();
        const resolved = String(iRows[i][9] || '').trim();
        if (rId === targetLower && !resolved) {
          openTickets += 1;
          const isOos =
            String(iRows[i][6] || '')
              .trim()
              .toUpperCase() === 'YES' ||
            String(iRows[i][13] || '')
              .trim()
              .toUpperCase() === 'OOS';
          const w = Number(iRows[i][14] || defaultWeight);
          penalty += isOos ? Math.max(w, 40) : w;
        }
      }
    }
    const statusStr = String(vRow[9] || 'Warehouse (Ready)').trim();
    const healthScore =
      statusStr === 'Out of Service' ? Math.min(50, Math.max(0, 100 - penalty)) : Math.max(0, 100 - penalty);
    const nowIso = new Date().toISOString();

    const hqFleetRow = [
      marketId,
      marketName,
      String(vRow[0] || '').trim(),
      targetRental,
      String(vRow[2] || '').trim(),
      String(vRow[3] || '').trim(),
      String(vRow[4] || '').trim(),
      String(vRow[5] || '').trim(),
      fmtPushDate_(vRow[6], tz),
      statusStr,
      String(vRow[13] || '').trim(),
      String(vRow[12] || '').trim(),
      String(vRow[25] || 'ICE').trim(),
      String(vRow[26] || 'Rental').trim(),
      fmtPushDate_(vRow[27], tz),
      String(vRow[28] || '').trim(),
      fmtPushDate_(vRow[21], tz),
      fmtPushDate_(vRow[29], tz),
      fmtPushDate_(vRow[30], tz),
      fmtPushDate_(vRow[32], tz),
      openTickets,
      healthScore,
      nowIso
    ];

    const hqSs = SpreadsheetApp.openById(hqSheetId);

    // 1. Upsert Cache_Fleet row
    const cacheFleet = hqSs.getSheetByName('Cache_Fleet');
    if (cacheFleet) {
      const cfRows = cacheFleet.getDataRange().getValues();
      let foundIdx = -1;
      for (let i = 1; i < cfRows.length; i++) {
        if (
          String(cfRows[i][0] || '')
            .trim()
            .toLowerCase() === marketId.toLowerCase() &&
          String(cfRows[i][3] || '')
            .trim()
            .toLowerCase() === targetLower
        ) {
          foundIdx = i + 1;
          break;
        }
      }
      if (foundIdx > 0) {
        cacheFleet.getRange(foundIdx, 1, 1, hqFleetRow.length).setValues([hqFleetRow]);
      } else {
        cacheFleet.appendRow(hqFleetRow);
      }
    }

    // 2. Sync Cache_Live_Ops row for this vehicle
    const cacheLive = hqSs.getSheetByName('Cache_Live_Ops');
    if (cacheLive) {
      let activeDep = null;
      if (statusStr === 'Dispatched') {
        const dSheet = ss.getSheetByName('Deployments');
        if (dSheet && dSheet.getLastRow() >= 2) {
          const dRows = dSheet.getDataRange().getValues();
          for (let i = dRows.length - 1; i >= 1; i--) {
            if (
              String(dRows[i][4] || '')
                .trim()
                .toLowerCase() === targetLower &&
              String(dRows[i][9] || '').trim() === 'Dispatched'
            ) {
              activeDep = dRows[i];
              break;
            }
          }
        }
      }

      const clRows = cacheLive.getDataRange().getValues();
      const kept = [clRows[0] || []];
      for (let i = 1; i < clRows.length; i++) {
        const sameMkt =
          String(clRows[i][0] || '')
            .trim()
            .toLowerCase() === marketId.toLowerCase();
        const sameVan =
          String(clRows[i][5] || '')
            .trim()
            .toLowerCase() === targetLower;
        if (!(sameMkt && sameVan) && clRows[i][0]) {
          kept.push(clRows[i]);
        }
      }
      if (activeDep) {
        const timeOutStr =
          activeDep[10] instanceof Date
            ? Utilities.formatDate(activeDep[10], tz, 'yyyy-MM-dd HH:mm')
            : String(activeDep[10] || '').trim();
        kept.push([
          marketId,
          marketName,
          String(activeDep[0] || '').trim(),
          String(activeDep[2] || '').trim(),
          String(activeDep[3] || vRow[0] || '').trim(),
          targetRental,
          String(activeDep[5] || '').trim(),
          String(activeDep[14] || '').trim(),
          String(activeDep[6] || '').trim(),
          String(activeDep[7] || '').trim(),
          String(activeDep[29] || 'Technician').trim(),
          Number(activeDep[8] || 0),
          timeOutStr,
          String(activeDep[30] || '').trim()
        ]);
      }
      const totalRows = Math.max(clRows.length, kept.length);
      if (totalRows > 1 && cacheLive.getLastRow() >= 2) {
        cacheLive.getRange(2, 1, cacheLive.getLastRow() - 1, 14).clearContent();
      }
      if (kept.length > 1) {
        cacheLive.getRange(2, 1, kept.length - 1, 14).setValues(kept.slice(1));
      }
    }

    bumpMasterHQVersion_(hqSs);
    SpreadsheetApp.flush();
    return true;
  } catch (err) {
    console.warn('HQ real-time push skipped: ' + err.message);
    return false;
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    readLocalConfigKey_,
    bumpMasterHQVersion_,
    pushVehicleStatusToHQ_
  };
}
