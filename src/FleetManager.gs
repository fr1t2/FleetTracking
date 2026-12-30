function processCheckInVehicle(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    if (!data.rentalId && !data.cleanName) {
      throw new Error('No vehicle identifier provided.');
    }

    const actor = data.loggedBy || user;
    const vData = vSheet.getDataRange().getValues();
    let found = false;
    let foundVanName = data.cleanName || data.rentalId;
    let oldStatus = '';
    let oldDriver = '';

    for (let i = 1; i < vData.length; i++) {
      const rowRentalId = String(vData[i][1]).trim().toLowerCase();
      const rowCleanName = String(vData[i][0]).trim().toLowerCase();
      const targetRentalId = String(data.rentalId || '')
        .trim()
        .toLowerCase();
      const targetCleanName = String(data.cleanName || '')
        .trim()
        .toLowerCase();

      if ((targetRentalId && rowRentalId === targetRentalId) || (targetCleanName && rowCleanName === targetCleanName)) {
        foundVanName = String(vData[i][0] || data.rentalId).trim();
        oldStatus = String(vData[i][9] || 'Unknown').trim();
        oldDriver = String(vData[i][13] || '').trim();
        vSheet.getRange(i + 1, 10).setValue('Warehouse (Ready)');
        vSheet.getRange(i + 1, 13).clearContent();
        vSheet.getRange(i + 1, 14).clearContent();
        vSheet.getRange(i + 1, 16).clearContent();
        vSheet.getRange(i + 1, 34).clearContent();
        vSheet.getRange(i + 1, 17).setValue(actor);
        vSheet.getRange(i + 1, 18).setValue(now);
        found = true;
        break;
      }
    }

    if (!found) throw new Error(`Vehicle ${data.cleanName || data.rentalId} not found.`);

    let targetIncId = data.incidentId;
    const iSheet = ss.getSheetByName('Incidents_Service');

    if (iSheet) {
      const iData = iSheet.getDataRange().getValues();
      if (!targetIncId) {
        for (let j = iData.length - 1; j >= 1; j--) {
          if (String(iData[j][3]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase() && !iData[j][9]) {
            targetIncId = String(iData[j][0]).trim();
            break;
          }
        }
      }

      if (targetIncId) {
        for (let j = 1; j < iData.length; j++) {
          if (String(iData[j][0]).trim() === targetIncId) {
            iSheet.getRange(j + 1, 9).setValue(data.resolutionNotes || 'Checked in via dashboard');
            iSheet.getRange(j + 1, 10).setValue(now);
            iSheet.getRange(j + 1, 11).setValue(user);
            break;
          }
        }
      }
    }

    const checkInChanges = [{ field: 'Status', old: oldStatus || 'Out of Service', new: 'Warehouse (Ready)' }];
    if (oldDriver && oldDriver !== '—') checkInChanges.push({ field: 'Driver', old: oldDriver, new: 'None' });
    logAudit('CHECK_IN', 'Vehicle', data.rentalId, `${foundVanName}: Status '${oldStatus}' -> 'Warehouse (Ready)'`, {
      actor: actor,
      targetName: `${foundVanName} (${data.rentalId})`,
      changes: checkInChanges
    });
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);
    return { success: true, message: 'Van is back in the Warehouse.' };
  } catch (err) {
    throw new Error('Check-in failed: ' + err.message);
  }
}

function logNewServiceNeed(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const iSheet = ss.getSheetByName('Incidents_Service');
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;
    const incidentId = 'INC-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    const issueSummary = data.statusImpact || '';
    const severity = data.severity || (data.isOos ? 'OOS' : 'Minor');
    const weight =
      data.impactWeight !== undefined && data.impactWeight !== '' && !isNaN(parseFloat(data.impactWeight))
        ? parseFloat(data.impactWeight)
        : 10;

    iSheet.appendRow([
      incidentId,
      now,
      data.cleanName || '',
      data.rentalId || '',
      data.category || '',
      data.description || '',
      data.isOos ? 'YES' : 'NO',
      issueSummary,
      '',
      '',
      '',
      actor,
      now,
      severity,
      weight,
      ''
    ]);

    if (data.isOos) {
      const vData = vSheet.getDataRange().getValues();
      for (let i = 1; i < vData.length; i++) {
        if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
          const row = i + 1;
          vSheet.getRange(row, 10).setValue('Out of Service');
          vSheet.getRange(row, 13).clearContent();
          vSheet.getRange(row, 14).clearContent();
          vSheet.getRange(row, 16).setValue(data.description || issueSummary);
          vSheet.getRange(row, 17).setValue(actor);
          vSheet.getRange(row, 18).setValue(now);
          break;
        }
      }
    }

    SpreadsheetApp.flush();
    const svcVanLabel = data.cleanName ? `${data.cleanName} (${data.rentalId})` : data.rentalId;
    const svcChanges = [
      { field: 'Category', old: '—', new: data.category || 'General' },
      { field: 'Severity', old: '—', new: severity },
      { field: 'Issue', old: '—', new: issueSummary || data.description || 'Service reported' }
    ];
    if (data.isOos) svcChanges.push({ field: 'Vehicle Status', old: 'Active', new: 'Out of Service' });
    logAudit(
      'SERVICE_LOGGED',
      'Incident',
      incidentId,
      `${svcVanLabel} | ${data.category}: ${issueSummary || data.description} (Weight: -${weight}, OOS: ${data.isOos ? 'Yes' : 'No'})`,
      {
        actor: actor,
        targetName: svcVanLabel,
        changes: svcChanges
      }
    );
    if (!data.suppressEmail && typeof notifyServiceEvent === 'function') {
      notifyServiceEvent(data, incidentId);
    }
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);
    return { success: true, incidentId: incidentId };
  } catch (err) {
    throw new Error('Log service failed: ' + err.message);
  }
}

function closeServiceIssue(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const iSheet = ss.getSheetByName('Incidents_Service');
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';

    const iData = iSheet.getDataRange().getValues();
    const actor = data.loggedBy || user;
    let issueDesc = 'Unknown Issue';
    let vanLabel = data.rentalId || '';

    for (let i = 1; i < iData.length; i++) {
      if (String(iData[i][0]).trim() === data.incidentId) {
        issueDesc = String(iData[i][7] || iData[i][5] || 'Service Ticket').trim();
        const vName = String(iData[i][2] || '').trim();
        if (vName) vanLabel = `${vName} (${data.rentalId})`;
        iSheet.getRange(i + 1, 9).setValue(data.resolutionNotes);
        iSheet.getRange(i + 1, 10).setValue(now);
        iSheet.getRange(i + 1, 11).setValue(actor);
        break;
      }
    }

    let hasOtherOos = false;
    for (let i = 1; i < iData.length; i++) {
      const rowRentalId = String(iData[i][3]).trim().toLowerCase();
      const dateResolved = String(iData[i][9]).trim();
      const incId = String(iData[i][0]).trim();
      const isOosTriggered = String(iData[i][6]).trim().toUpperCase() === 'YES';
      const severity = String(iData[i][13]).trim().toUpperCase();

      if (
        rowRentalId === String(data.rentalId).trim().toLowerCase() &&
        dateResolved === '' &&
        incId !== String(data.incidentId).trim()
      ) {
        if (isOosTriggered || severity === 'OOS') {
          hasOtherOos = true;
          break;
        }
      }
    }

    const vData = vSheet.getDataRange().getValues();
    let statusChanged = false;
    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
        const row = i + 1;
        if (!hasOtherOos) {
          const currentStatus = String(vData[i][9]).trim().toLowerCase();
          if (currentStatus === 'out of service') {
            vSheet.getRange(row, 10).setValue('Warehouse (Ready)');
            statusChanged = true;
          }
          vSheet.getRange(row, 16).clearContent();
        }
        vSheet.getRange(row, 17).setValue(user);
        vSheet.getRange(row, 18).setValue(now);
        break;
      }
    }

    let auditDetails = `Issue Resolved: ${issueDesc} | Notes: ${data.resolutionNotes}`;
    if (statusChanged) {
      auditDetails += ` | Van returned to Warehouse (Ready)`;
    } else if (hasOtherOos) {
      auditDetails += ` | Van remains OOS (other issues pending)`;
    }

    const resChanges = [
      { field: 'Ticket', old: 'Open', new: 'Resolved' },
      { field: 'Resolution', old: '—', new: data.resolutionNotes || 'Closed' }
    ];
    if (statusChanged) resChanges.push({ field: 'Vehicle Status', old: 'Out of Service', new: 'Warehouse (Ready)' });

    if (data.resetUtilBaseline && data.rentalId) {
      const todayIso = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      const vRowsNow = vSheet.getDataRange().getValues();
      for (let k = 1; k < vRowsNow.length; k++) {
        if (String(vRowsNow[k][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
          const prevBase =
            vRowsNow[k][32] instanceof Date
              ? Utilities.formatDate(vRowsNow[k][32], Session.getScriptTimeZone(), 'yyyy-MM-dd')
              : String(vRowsNow[k][32] || '').trim() || 'None';
          vSheet.getRange(k + 1, 33).setValue(todayIso);
          resChanges.push({ field: 'Util Baseline Date', old: prevBase, new: todayIso });
          break;
        }
      }
    }

    logAudit('SERVICE_RESOLVED', 'Incident', data.incidentId, `${vanLabel} — ${auditDetails}`, {
      actor: actor,
      targetName: vanLabel,
      changes: resChanges
    });
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);
    return { success: true };
  } catch (err) {
    throw new Error('Close ticket failed: ' + err.message);
  }
}

function processAddVehicle(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;

    const targetRental = String(data.rentalId || '')
      .trim()
      .toLowerCase();
    const targetVin = String(data.vin || '')
      .trim()
      .toLowerCase();
    const existingRows = vSheet.getDataRange().getValues();
    for (let i = 1; i < existingRows.length; i++) {
      const rId = String(existingRows[i][1] || '')
        .trim()
        .toLowerCase();
      const rVin = String(existingRows[i][4] || '')
        .trim()
        .toLowerCase();
      const rName = String(existingRows[i][0] || existingRows[i][1] || '').trim();
      const rStatus = String(existingRows[i][9] || '').trim();
      if ((targetRental && rId === targetRental) || (targetVin && rVin === targetVin)) {
        const hint =
          rStatus === 'Decommissioned'
            ? ' Use "Verify & Bring Back to Service" to reactivate it and keep its maintenance history.'
            : '';
        throw new Error(`Vehicle already exists as ${rName} (${existingRows[i][1]}) [${rStatus}].${hint}`);
      }
    }

    const rowData = [
      data.vanName || '',
      data.rentalId || '',
      data.owner || '',
      data.makeModel || '',
      data.vin || '',
      data.plate || '',
      data.plateExp || '',
      data.samsaraSerial || '',
      data.samsaraLink || '',
      'Warehouse (Ready)',
      now,
      '',
      '',
      '',
      now,
      data.notes || '',
      actor,
      now,
      '',
      data.coast || 'No',
      data.type || '',
      data.lastOil || '',
      data.lastOilMiles || '',
      data.lastTires || '',
      '',
      data.powertrain || 'ICE',
      data.ownershipType || 'Rental',
      data.contractEndDate || '',
      data.odometer || '',
      data.lastTireRotation || '',
      data.lastCleanedDate || '',
      ''
    ];

    while (rowData.length < 32) rowData.push('');
    vSheet.appendRow(rowData);

    logAudit(
      'ADD_VEHICLE',
      'Vehicle',
      data.rentalId,
      `Added ${data.vanName} (${data.rentalId}) | ${data.makeModel || ''} | ${data.powertrain || 'ICE'} | ${data.ownershipType || 'Rental'}`,
      {
        actor: actor,
        targetName: `${data.vanName} (${data.rentalId})`,
        changes: [
          { field: 'Status', old: 'New', new: 'Warehouse (Ready)' },
          { field: 'Powertrain', old: '—', new: data.powertrain || 'ICE' },
          { field: 'Ownership', old: '—', new: data.ownershipType || 'Rental' },
          { field: 'Plate', old: '—', new: data.plate || '—' }
        ]
      }
    );
    if (typeof notifyFleetEvent === 'function') notifyFleetEvent('ADDED', data);
    return { success: true };
  } catch (err) {
    throw new Error('Add vehicle failed: ' + err.message);
  }
}

function logRoutineMaintenance(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Vehicles');
    const vData = sheet.getDataRange().getValues();
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;
    const tz = Session.getScriptTimeZone();
    let rowIndex = -1;
    let oldRow = null;
    let currentOdo = 0;

    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
        rowIndex = i + 1;
        oldRow = vData[i];
        currentOdo = parseFloat(vData[i][28]) || 0;
        break;
      }
    }

    if (rowIndex === -1) throw new Error(`Vehicle ${data.rentalId} not found.`);

    const fmtPrev = (v) =>
      v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v || '').trim() || 'None';
    const vanName = String(oldRow[0] || data.rentalId).trim();
    const maintChanges = [];

    const maybeUpdateOdo = (rawMiles) => {
      const num = parseFloat(rawMiles);
      if (!isNaN(num) && num > 0 && num >= currentOdo) {
        sheet.getRange(rowIndex, 29).setValue(num);
        if (num !== currentOdo) {
          maintChanges.push({ field: 'Odometer', old: currentOdo ? String(currentOdo) : 'None', new: String(num) });
        }
      }
    };

    let auditDetail = `${vanName} — Logged [${String(data.type || '').toUpperCase()}] | Date: ${data.date}`;

    if (data.type === 'oil') {
      maintChanges.push({ field: 'Last Oil Date', old: fmtPrev(oldRow[21]), new: String(data.date) });
      if (data.miles)
        maintChanges.push({ field: 'Last Oil Miles', old: String(oldRow[22] || 'None'), new: String(data.miles) });
      sheet.getRange(rowIndex, 22).setValue(data.date);
      sheet.getRange(rowIndex, 23).setValue(data.miles || '');
      maybeUpdateOdo(data.miles);
      if (data.miles) auditDetail += ` | Miles: ${data.miles}`;
    } else if (data.type === 'tires') {
      maintChanges.push({ field: 'Last Tires Date', old: fmtPrev(oldRow[23]), new: String(data.date) });
      sheet.getRange(rowIndex, 24).setValue(data.date);
      maybeUpdateOdo(data.miles);
    } else if (data.type === 'tire_rotation') {
      maintChanges.push({ field: 'Last Tire Rotation', old: fmtPrev(oldRow[29]), new: String(data.date) });
      sheet.getRange(rowIndex, 30).setValue(data.date);
      maybeUpdateOdo(data.miles);
      if (data.miles) auditDetail += ` | Miles: ${data.miles}`;
    } else if (data.type === 'cleaning') {
      const cleaner = String(data.cleanedBy || actor).trim();
      maintChanges.push({ field: 'Last Cleaned', old: fmtPrev(oldRow[30]), new: String(data.date) });
      maintChanges.push({ field: 'Cleaned By', old: String(oldRow[31] || 'None'), new: cleaner });
      sheet.getRange(rowIndex, 31).setValue(data.date);
      sheet.getRange(rowIndex, 32).setValue(cleaner);
      auditDetail += ` | Cleaned By: ${cleaner}${data.notes ? ' | Notes: ' + data.notes : ''}`;
    } else {
      throw new Error('Unsupported maintenance type: ' + data.type);
    }

    sheet.getRange(rowIndex, 17).setValue(actor);
    sheet.getRange(rowIndex, 18).setValue(now);

    SpreadsheetApp.flush();
    logAudit('MAINTENANCE', 'Vehicle', data.rentalId, auditDetail, {
      actor: actor,
      targetName: `${vanName} (${data.rentalId})`,
      changes: maintChanges
    });
    return { success: true };
  } catch (err) {
    throw new Error('Failed to log maintenance: ' + err.message);
  }
}

function decommissionVehicle(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;

    const vData = vSheet.getDataRange().getValues();
    let found = false;
    let vanName = data.rentalId;
    let oldStatus = '';
    let missingStr = 'None';

    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
        const row = i + 1;
        vanName = String(vData[i][0] || data.rentalId).trim();
        oldStatus = String(vData[i][9] || 'Active').trim();
        vSheet.getRange(row, 10).setValue('Decommissioned');
        vSheet.getRange(row, 13).clearContent();
        vSheet.getRange(row, 14).clearContent();
        vSheet.getRange(row, 34).clearContent();

        const tz = Session.getScriptTimeZone();
        const dateStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
        const missingItems = [];
        if (!data.samRemoved) missingItems.push('Samsara Removed');
        if (!data.assetsRemoved) missingItems.push('Assets Removed');
        if (!data.opsNotified) missingItems.push('Fleet Ops Notified');
        if (!data.clean) missingItems.push('Cleaned');
        missingStr = missingItems.length > 0 ? missingItems.join(', ') : 'None';
        const decomNotes = `RETIRED (${dateStr}) - Reason: ${data.reason} | Samsara Removed: ${data.samRemoved ? 'Yes' : 'No'} | Assets Removed: ${data.assetsRemoved ? 'Yes' : 'No'} | Ops Notified: ${data.opsNotified ? 'Yes' : 'No'} | Cleaned: ${data.clean ? 'Yes' : 'No'} | Missing Checklist: ${missingStr}`;

        const existingNotes = vSheet.getRange(row, 25).getValue();
        vSheet.getRange(row, 25).setValue((existingNotes ? existingNotes + '\n' : '') + decomNotes);

        vSheet.getRange(row, 17).setValue(actor);
        vSheet.getRange(row, 18).setValue(now);
        found = true;
        break;
      }
    }

    if (!found) throw new Error(`Vehicle ${data.rentalId} not found in Vehicles sheet.`);
    SpreadsheetApp.flush();
    logAudit(
      'RETIRE_VEHICLE',
      'Vehicle',
      data.rentalId,
      `${vanName} retired (${oldStatus} -> Decommissioned) | Reason: ${data.reason}`,
      {
        actor: actor,
        targetName: `${vanName} (${data.rentalId})`,
        changes: [
          { field: 'Status', old: oldStatus, new: 'Decommissioned' },
          { field: 'Reason', old: '—', new: data.reason || '' },
          { field: 'Unchecked Items', old: '—', new: missingStr }
        ]
      }
    );
    if (typeof notifyFleetEvent === 'function') notifyFleetEvent('RETIRED', data);

    return { success: true };
  } catch (err) {
    throw new Error('Decommission failed: ' + err.message);
  }
}

/**
 * Reads `HQ_Locked_Fields` JSON array from `_Config` (written remotely by VEO Command HQ).
 */
function getHqLockedFields_(ss) {
  const cSheet = ss.getSheetByName('_Config');
  if (!cSheet || cSheet.getLastRow() < 2) return [];
  const rows = cSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === 'HQ_Locked_Fields') {
      try {
        const parsed = JSON.parse(String(rows[i][1] || '[]'));
        return Array.isArray(parsed) ? parsed.map((x) => String(x || '').trim()).filter(Boolean) : [];
      } catch (e) {
        return [];
      }
    }
  }
  return [];
}
function updateVehicleDetails(formData) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Vehicles');
    const lockedFields = getHqLockedFields_(ss);
    if (lockedFields.length > 0 && formData && typeof formData === 'object') {
      const fieldKeyMap = {
        vanName: 'vanName',
        agency: 'owner',
        makeModel: 'makeModel',
        vin: 'vin',
        licensePlate: 'licensePlate',
        plateExpDate: 'plateExpDate',
        powertrain: 'powertrain',
        ownershipType: 'ownershipType',
        contractEndDate: 'contractEndDate',
        odometer: 'odometer'
      };
      lockedFields.forEach((lockKey) => {
        const formKey = fieldKeyMap[lockKey];
        if (formKey && formData[formKey] !== undefined) {
          delete formData[formKey];
        }
      });
    }
    const data = sheet.getDataRange().getValues();
    let rowIndex = -1;
    let oldData = null;

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim().toLowerCase() === String(formData.rentalId).trim().toLowerCase()) {
        rowIndex = i + 1;
        oldData = data[i];
        break;
      }
    }

    if (rowIndex === -1) {
      throw new Error(`Vehicle ${formData.rentalId} not found.`);
    }

    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const tz = Session.getScriptTimeZone();

    const actor = formData.loggedBy || user;
    let changes = [];
    let structuredChanges = [];
    const checkChange = (newVal, oldVal, label) => {
      if (newVal === undefined) return;
      let cleanNew = newVal !== null ? String(newVal).trim() : '';
      let cleanOld = oldVal !== undefined && oldVal !== null ? String(oldVal).trim() : '';
      if (cleanNew !== cleanOld) {
        const oldDisp = cleanOld || 'empty';
        const newDisp = cleanNew || 'empty';
        changes.push(`${label}: '${oldDisp}' -> '${newDisp}'`);
        structuredChanges.push({ field: label, old: oldDisp, new: newDisp });
      }
    };

    checkChange(formData.vanName, oldData[0], 'Name');
    checkChange(formData.owner, oldData[2], 'Owner');
    checkChange(formData.makeModel, oldData[3], 'Model');
    checkChange(formData.vin, oldData[4], 'VIN');
    checkChange(formData.licensePlate, oldData[5], 'Plate');

    let oldExp =
      oldData[6] instanceof Date ? Utilities.formatDate(oldData[6], tz, 'yyyy-MM-dd') : String(oldData[6] || '').trim();
    checkChange(formData.plateExpDate, oldExp, 'Plate Exp');

    checkChange(formData.samsaraSerial, oldData[7], 'Samsara');
    checkChange(formData.samsaraLink, oldData[8], 'Sam Link');
    checkChange(formData.addons, oldData[15], 'Notes');
    checkChange(formData.coast, oldData[19], 'Coast');
    checkChange(formData.type, oldData[20], 'Type');
    checkChange(formData.powertrain, oldData[25], 'Powertrain');
    checkChange(formData.ownershipType, oldData[26], 'Ownership');
    let oldContractEnd =
      oldData[27] instanceof Date
        ? Utilities.formatDate(oldData[27], tz, 'yyyy-MM-dd')
        : String(oldData[27] || '').trim();
    checkChange(formData.contractEndDate, oldContractEnd, 'Contract End');
    checkChange(formData.odometer, oldData[28], 'Odometer');
    let oldUtilBase =
      oldData[32] instanceof Date
        ? Utilities.formatDate(oldData[32], tz, 'yyyy-MM-dd')
        : String(oldData[32] || '').trim();
    checkChange(formData.utilBaselineDate, oldUtilBase, 'Util Baseline Date');

    if (formData.vanName !== undefined) sheet.getRange(rowIndex, 1).setValue(formData.vanName);
    if (formData.owner !== undefined) sheet.getRange(rowIndex, 3).setValue(formData.owner);
    if (formData.makeModel !== undefined) sheet.getRange(rowIndex, 4).setValue(formData.makeModel);
    if (formData.vin !== undefined) sheet.getRange(rowIndex, 5).setValue(formData.vin);
    if (formData.licensePlate !== undefined) sheet.getRange(rowIndex, 6).setValue(formData.licensePlate);
    if (formData.plateExpDate !== undefined) sheet.getRange(rowIndex, 7).setValue(formData.plateExpDate);
    if (formData.samsaraSerial !== undefined) sheet.getRange(rowIndex, 8).setValue(formData.samsaraSerial);
    if (formData.samsaraLink !== undefined) sheet.getRange(rowIndex, 9).setValue(formData.samsaraLink);
    if (formData.addons !== undefined) sheet.getRange(rowIndex, 16).setValue(formData.addons);

    sheet.getRange(rowIndex, 17).setValue(actor);
    sheet.getRange(rowIndex, 18).setValue(now);

    if (formData.coast !== undefined) sheet.getRange(rowIndex, 20).setValue(formData.coast);
    if (formData.type !== undefined) sheet.getRange(rowIndex, 21).setValue(formData.type);
    if (formData.powertrain !== undefined) sheet.getRange(rowIndex, 26).setValue(formData.powertrain);
    if (formData.ownershipType !== undefined) sheet.getRange(rowIndex, 27).setValue(formData.ownershipType);
    if (formData.contractEndDate !== undefined) sheet.getRange(rowIndex, 28).setValue(formData.contractEndDate);
    if (formData.odometer !== undefined) sheet.getRange(rowIndex, 29).setValue(formData.odometer);
    if (formData.utilBaselineDate !== undefined) sheet.getRange(rowIndex, 33).setValue(formData.utilBaselineDate);

    const targetVanName = String(formData.vanName || oldData[0] || formData.rentalId).trim();
    const detailString =
      changes.length > 0 ? `${targetVanName} — ${changes.join(' | ')}` : `${targetVanName} — No fields changed`;
    logAudit('EDIT_VEHICLE', 'Vehicle', formData.rentalId, detailString, {
      actor: actor,
      targetName: `${targetVanName} (${formData.rentalId})`,
      changes: structuredChanges
    });

    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, formData.rentalId);
    return { success: true, message: `Vehicle ${formData.rentalId} updated successfully.` };
  } catch (err) {
    throw new Error('Failed to update vehicle details: ' + err.message);
  }
}

function unretireVehicle(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;

    const vData = vSheet.getDataRange().getValues();
    let found = false;

    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
        const row = i + 1;

        vSheet.getRange(row, 10).setValue('Warehouse (Ready)');

        if (data.vanName !== undefined) vSheet.getRange(row, 1).setValue(data.vanName);
        if (data.owner !== undefined) vSheet.getRange(row, 3).setValue(data.owner);
        if (data.makeModel !== undefined) vSheet.getRange(row, 4).setValue(data.makeModel);
        if (data.vin !== undefined) vSheet.getRange(row, 5).setValue(data.vin);
        if (data.licensePlate !== undefined) vSheet.getRange(row, 6).setValue(data.licensePlate);
        if (data.plateExpDate !== undefined) vSheet.getRange(row, 7).setValue(data.plateExpDate);
        if (data.samsaraSerial !== undefined) vSheet.getRange(row, 8).setValue(data.samsaraSerial);
        if (data.samsaraLink !== undefined) vSheet.getRange(row, 9).setValue(data.samsaraLink);
        if (data.serviceNum !== undefined) vSheet.getRange(row, 12).setValue(data.serviceNum);
        if (data.addons !== undefined) vSheet.getRange(row, 16).setValue(data.addons);
        if (data.coast !== undefined) vSheet.getRange(row, 20).setValue(data.coast);
        if (data.type !== undefined) vSheet.getRange(row, 21).setValue(data.type);
        if (data.lastOil !== undefined) vSheet.getRange(row, 22).setValue(data.lastOil);
        if (data.lastOilMiles !== undefined) vSheet.getRange(row, 23).setValue(data.lastOilMiles);
        if (data.lastTires !== undefined) vSheet.getRange(row, 24).setValue(data.lastTires);
        if (data.powertrain !== undefined) vSheet.getRange(row, 26).setValue(data.powertrain);
        if (data.ownershipType !== undefined) vSheet.getRange(row, 27).setValue(data.ownershipType);
        if (data.contractEndDate !== undefined) vSheet.getRange(row, 28).setValue(data.contractEndDate);
        if (data.odometer !== undefined) vSheet.getRange(row, 29).setValue(data.odometer);

        const tz = Session.getScriptTimeZone();
        const dateStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
        const unretireLog = `UN-RETIRED (${dateStr}) - Reason: ${data.reason} | Samsara Active: ${data.samInstalled ? 'Yes' : 'No'} | Assets Ready: ${data.assetsReady ? 'Yes' : 'No'} | Inspected: ${data.safetyPassed ? 'Yes' : 'No'} | Cleaned: ${data.clean ? 'Yes' : 'No'}`;

        const existingNotes = vSheet.getRange(row, 25).getValue();
        vSheet.getRange(row, 25).setValue((existingNotes ? existingNotes + '\n' : '') + unretireLog);

        vSheet.getRange(row, 17).setValue(actor);
        vSheet.getRange(row, 18).setValue(now);
        found = true;
        break;
      }
    }

    if (!found) throw new Error(`Vehicle ${data.rentalId} not found in Vehicles sheet.`);
    SpreadsheetApp.flush();
    const reactivatedName = data.vanName || data.rentalId;
    logAudit(
      'UNRETIRE_VEHICLE',
      'Vehicle',
      data.rentalId,
      `${reactivatedName} returned to service | Reason: ${data.reason}`,
      {
        actor: actor,
        targetName: `${reactivatedName} (${data.rentalId})`,
        changes: [
          { field: 'Status', old: 'Decommissioned', new: 'Warehouse (Ready)' },
          { field: 'Reason', old: '—', new: data.reason || '' }
        ]
      }
    );
    if (typeof notifyFleetEvent === 'function') notifyFleetEvent('REACTIVATED', data);
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);
    return { success: true };
  } catch (err) {
    throw new Error('Un-retire failed: ' + err.message);
  }
}

function processEditTech(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Tech_Profiles');
    const tData = sheet.getDataRange().getValues();
    let row = -1;
    let oldData = null;

    for (let i = 1; i < tData.length; i++) {
      if (String(tData[i][0]).trim().toLowerCase() === String(data.origName).trim().toLowerCase()) {
        row = i + 1;
        oldData = tData[i];
        break;
      }
    }

    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;
    const driverName = String(data.name || data.origName || '').trim() || 'Unnamed Tech';
    const isNewTech = row === -1;
    let changes = [];
    let structuredChanges = [];

    if (isNewTech) {
      row = sheet.getLastRow() + 1;
      changes.push(
        `Created profile for ${driverName} (${data.shift || 'First Shift'}, ${data.employmentType || 'Full-Time'})`
      );
      structuredChanges.push(
        { field: 'Driver', old: 'New Hire', new: driverName },
        { field: 'Shift', old: '—', new: data.shift || 'First Shift' },
        { field: 'Employment Type', old: '—', new: data.employmentType || 'Full-Time' }
      );
      if (data.start || data.end) {
        structuredChanges.push({ field: 'Shift Times', old: '—', new: `${data.start || '?'} - ${data.end || '?'}` });
      }
      if (data.workDays) {
        structuredChanges.push({ field: 'Work Days', old: '—', new: data.workDays });
      }
    } else {
      const checkChange = (newVal, oldVal, label) => {
        let cleanNew = newVal !== undefined && newVal !== null ? String(newVal).trim() : '';
        let cleanOld = oldVal !== undefined && oldVal !== null ? String(oldVal).trim() : '';
        if (cleanNew !== cleanOld) {
          const oldDisp = cleanOld || 'empty';
          const newDisp = cleanNew || 'empty';
          changes.push(`${label}: '${oldDisp}' -> '${newDisp}'`);
          structuredChanges.push({ field: label, old: oldDisp, new: newDisp });
        }
      };

      checkChange(driverName, oldData[0], 'Name');
      checkChange(data.phone, oldData[1], 'Phone');
      checkChange(data.shift, oldData[2], 'Shift');

      let oldStart =
        oldData[3] instanceof Date
          ? Utilities.formatDate(oldData[3], Session.getScriptTimeZone(), 'HH:mm')
          : String(oldData[3] || '')
              .replace(/'/g, '')
              .trim();
      checkChange(data.start, oldStart, 'Start Time');

      let oldEnd =
        oldData[4] instanceof Date
          ? Utilities.formatDate(oldData[4], Session.getScriptTimeZone(), 'HH:mm')
          : String(oldData[4] || '')
              .replace(/'/g, '')
              .trim();
      checkChange(data.end, oldEnd, 'End Time');

      checkChange(data.workDays, oldData[5], 'Work Days');
      checkChange(data.passedTest ? 'Yes' : 'No', oldData[6] || 'No', 'Drive Test');
      checkChange(data.goFast ? 'Yes' : 'No', oldData[7] || 'No', 'Go-Fast');
      checkChange(data.restricted ? 'Yes' : 'No', oldData[8] || 'No', 'Restricted');
      checkChange(data.status, oldData[9], 'Status');
      checkChange(data.notes, oldData[10], 'Admin Notes');
      checkChange(data.hrStatus, oldData[11], 'HR Status');
      checkChange(data.coast ? 'Yes' : 'No', oldData[12] || 'No', 'Coast Card');
      checkChange(data.evgo ? 'Yes' : 'No', oldData[13] || 'No', 'EVGo');
      checkChange(data.trainer ? 'Yes' : 'No', oldData[14] || 'No', 'Trainer');
      checkChange(data.samsaraViolation ? 'Yes' : 'No', oldData[15] || 'No', 'Samsara Violation');
      checkChange(data.flagged, oldData[16], 'Flagged Issue');
      checkChange(data.needsTraining ? 'Yes' : 'No', oldData[17] || 'No', 'Needs Training');
      checkChange(data.employmentType || 'Full-Time', oldData[19] || 'Full-Time', 'Employment Type');
      checkChange(data.rosterRole || 'Tech', oldData[20] || 'Tech', 'Roster Role');
    }

    sheet.getRange(row, 1).setValue(data.name);
    sheet.getRange(row, 2).setValue(data.phone);
    sheet.getRange(row, 3).setValue(data.shift);
    sheet.getRange(row, 4).setValue(data.start ? "'" + data.start : '');
    sheet.getRange(row, 5).setValue(data.end ? "'" + data.end : '');
    sheet.getRange(row, 6).setValue(data.workDays);
    sheet.getRange(row, 7).setValue(data.passedTest ? 'Yes' : 'No');
    sheet.getRange(row, 8).setValue(data.goFast ? 'Yes' : 'No');
    sheet.getRange(row, 9).setValue(data.restricted ? 'Yes' : 'No');
    sheet.getRange(row, 10).setValue(data.status);
    sheet.getRange(row, 11).setValue(data.notes);
    sheet.getRange(row, 12).setValue(data.hrStatus);
    sheet.getRange(row, 13).setValue(data.coast ? 'Yes' : 'No');
    sheet.getRange(row, 14).setValue(data.evgo ? 'Yes' : 'No');
    sheet.getRange(row, 15).setValue(data.trainer ? 'Yes' : 'No');
    sheet.getRange(row, 16).setValue(data.samsaraViolation ? 'Yes' : 'No');
    sheet.getRange(row, 17).setValue(data.flagged);
    sheet.getRange(row, 18).setValue(data.needsTraining ? 'Yes' : 'No');
    sheet.getRange(row, 20).setValue(data.employmentType || 'Full-Time');
    sheet.getRange(row, 21).setValue(data.rosterRole || 'Tech');

    const detailString =
      changes.length > 0 ? `${driverName} — ${changes.join(' | ')}` : `${driverName} — No fields changed`;
    logAudit(isNewTech ? 'CREATE_TECH' : 'EDIT_TECH', 'Tech Profile', driverName, detailString, {
      actor: actor,
      targetName: driverName,
      changes: structuredChanges
    });

    return { success: true };
  } catch (err) {
    throw new Error('Tech update failed: ' + err.message);
  }
}

function saveStagedTechs(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Tech_Profiles');
    const tData = sheet.getDataRange().getValues();
    const shiftName = payload.shift || 'Upcoming Shift';

    for (let i = 1; i < tData.length; i++) {
      const name = String(tData[i][0]).trim();
      if (!name) continue;

      const raw = String(tData[i][18] || '').trim();
      let existing = null;
      if (raw && raw.startsWith('{')) {
        try {
          existing = JSON.parse(raw);
        } catch (e) {}
      }

      if (payload.techs.includes(name)) {
        const stageData = {
          shift: shiftName,
          status: existing && existing.status ? existing.status : 'Active',
          zone: existing && existing.zone ? existing.zone : ''
        };
        sheet.getRange(i + 1, 19).setValue(JSON.stringify(stageData));
      } else if (raw) {
        sheet.getRange(i + 1, 19).clearContent();
      }
    }

    logAudit('STAGE_SHIFT', 'Tech Profile', 'Multiple', `Staged ${payload.techs.length} techs for ${shiftName}`);
    return { success: true };
  } catch (err) {
    throw new Error('Failed to stage shift: ' + err.message);
  }
}

function updateTechStageAction(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Tech_Profiles');
    const tData = sheet.getDataRange().getValues();
    let row = -1;
    let currentJson = null;

    for (let i = 1; i < tData.length; i++) {
      if (String(tData[i][0]).trim().toLowerCase() === String(payload.techName).trim().toLowerCase()) {
        row = i + 1;
        let raw = String(tData[i][18] || '').trim();
        if (raw && raw.startsWith('{')) {
          try {
            currentJson = JSON.parse(raw);
          } catch (e) {
            currentJson = { status: 'Active', shift: '', zone: '' };
          }
        }
        break;
      }
    }

    if (row === -1) throw new Error('Tech not found');

    if (payload.action === 'remove') {
      sheet.getRange(row, 19).clearContent();
    } else if (payload.action === 'zone') {
      currentJson = currentJson || { status: 'Active', shift: '', zone: '' };
      currentJson.zone = payload.zone || '';
      sheet.getRange(row, 19).setValue(JSON.stringify(currentJson));
    } else if (payload.action === 'absent') {
      if (currentJson) {
        currentJson.status = payload.status;
        sheet.getRange(row, 19).setValue(JSON.stringify(currentJson));
      }
      logTechAttendance({
        techName: payload.techName,
        shift: payload.shift || (currentJson && currentJson.shift) || String(tData[row - 1][2] || 'Daily Shift'),
        status: payload.status,
        notes: payload.notes || ''
      });
    } else if (payload.action === 'revert') {
      if (currentJson) {
        currentJson.status = 'Active';
        sheet.getRange(row, 19).setValue(JSON.stringify(currentJson));
      }
      logTechAttendance({
        techName: payload.techName,
        shift: payload.shift || (currentJson && currentJson.shift) || String(tData[row - 1][2] || 'Daily Shift'),
        status: 'Reverted / Present',
        notes: 'Call-off reverted'
      });
    }

    bumpStateVersion_();
    return { success: true };
  } catch (err) {
    throw new Error('Update action failed: ' + err.message);
  }
}

function logTechAttendance(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aSheet = ss.getSheetByName('Attendance_Log');

  if (!aSheet) {
    aSheet = ss.insertSheet('Attendance_Log');
    aSheet.appendRow(['Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By']);
    aSheet.getRange('A1:G1').setFontWeight('bold');
  }

  const now = new Date();
  const tz = Session.getScriptTimeZone();
  const dateStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const timeStr = Utilities.formatDate(now, tz, 'HH:mm:ss');
  const user = Session.getActiveUser().getEmail() || 'local-user';

  aSheet.appendRow([dateStr, timeStr, payload.techName, payload.shift, payload.status, payload.notes, user]);
  const stLow = String(payload.status || '')
    .trim()
    .toLowerCase();
  if (stLow && !stLow.includes('reverted') && stLow !== 'present' && typeof notifyTechEvent === 'function') {
    notifyTechEvent('ATTENDANCE', {
      techName: payload.techName,
      shift: payload.shift,
      status: payload.status,
      notes: payload.notes || '',
      loggedBy: payload.loggedBy || user
    });
  }
}

function clearStagedTechs() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Tech_Profiles');
    const tData = sheet.getDataRange().getValues();

    for (let i = 1; i < tData.length; i++) {
      const raw = String(tData[i][18]).trim();
      if (raw) {
        sheet.getRange(i + 1, 19).clearContent();
      }
    }

    logAudit('CLEAR_BULLPEN', 'Tech Profile', 'Multiple', 'Cleared all staged techs for new shift');
    return { success: true };
  } catch (err) {
    throw new Error('Failed to clear bullpen: ' + err.message);
  }
}

function processRestrictionAction(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tSheet = ss.getSheetByName('Tech_Profiles');
    let rSheet = ss.getSheetByName('Restriction_Log');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';

    if (!rSheet) {
      rSheet = ss.insertSheet('Restriction_Log');
      rSheet.appendRow([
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
      rSheet.getRange('A1:I1').setFontWeight('bold');
    }

    const tData = tSheet.getDataRange().getValues();
    let tRow = -1;
    const targetName = String(payload.techName || '')
      .trim()
      .toLowerCase();
    for (let i = 1; i < tData.length; i++) {
      if (String(tData[i][0]).trim().toLowerCase() === targetName) {
        tRow = i + 1;
        break;
      }
    }
    if (tRow === -1) throw new Error(`Tech "${payload.techName}" not found in Tech_Profiles.`);

    if (payload.action === 'restrict') {
      const rstId = 'RST-' + Utilities.getUuid().substring(0, 6).toUpperCase();
      rSheet.appendRow([rstId, payload.techName, 'Active', now, payload.reason || '', user, '', '', '']);
      tSheet.getRange(tRow, 9).setValue('Yes');
      const rstActor = payload.loggedBy || user;
      logAudit(
        'RESTRICT_TECH',
        'Tech Profile',
        payload.techName,
        `${payload.techName} restricted (${rstId}) | Reason: ${payload.reason}`,
        {
          actor: rstActor,
          targetName: payload.techName,
          changes: [
            { field: 'Driving Restriction', old: 'Unrestricted', new: 'Restricted (Co-Driver Only)' },
            { field: 'Reason', old: '—', new: payload.reason || '' }
          ]
        }
      );
      if (typeof notifyTechEvent === 'function') {
        notifyTechEvent('RESTRICTION', {
          techName: payload.techName,
          status: 'Restricted (Co-Driver Only)',
          reason: payload.reason || '',
          loggedBy: rstActor
        });
      }
      return { success: true, id: rstId };
    } else if (payload.action === 'lift') {
      const rData = rSheet.getDataRange().getValues();
      let liftedAny = false;
      for (let j = rData.length - 1; j >= 1; j--) {
        if (
          String(rData[j][1]).trim().toLowerCase() === targetName &&
          String(rData[j][2]).trim().toLowerCase() === 'active'
        ) {
          rSheet.getRange(j + 1, 3).setValue('Lifted');
          rSheet.getRange(j + 1, 7).setValue(now);
          rSheet.getRange(j + 1, 8).setValue(payload.liftNote || '');
          rSheet.getRange(j + 1, 9).setValue(user);
          liftedAny = true;
        }
      }
      if (!liftedAny) {
        const rstId = 'RST-' + Utilities.getUuid().substring(0, 6).toUpperCase();
        rSheet.appendRow([
          rstId,
          payload.techName,
          'Lifted',
          '',
          '(Legacy restriction prior to Restriction_Log)',
          '',
          now,
          payload.liftNote || '',
          user
        ]);
      }
      tSheet.getRange(tRow, 9).setValue('No');
      const liftActor = payload.loggedBy || user;
      logAudit(
        'LIFT_RESTRICTION',
        'Tech Profile',
        payload.techName,
        `${payload.techName} restriction lifted | Note: ${payload.liftNote}`,
        {
          actor: liftActor,
          targetName: payload.techName,
          changes: [
            { field: 'Driving Restriction', old: 'Restricted', new: 'Lifted (Unrestricted)' },
            { field: 'Resolution Note', old: '—', new: payload.liftNote || '' }
          ]
        }
      );
      return { success: true };
    }

    throw new Error('Invalid restriction action.');
  } catch (err) {
    throw new Error('Restriction update failed: ' + err.message);
  }
}

function appendServiceProgressNote(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const iSheet = ss.getSheetByName('Incidents_Service');
    if (!iSheet) throw new Error('Incidents_Service sheet not found.');

    const now = new Date();
    const tz = Session.getScriptTimeZone();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;
    const noteText = String(data.note || '').trim();
    if (!noteText) throw new Error('Note text cannot be empty.');

    const iData = iSheet.getDataRange().getValues();
    let found = false;
    for (let i = 1; i < iData.length; i++) {
      if (String(iData[i][0]).trim() === String(data.incidentId).trim()) {
        const row = i + 1;
        const stamp = Utilities.formatDate(now, tz, 'MM/dd HH:mm');
        const entry = `[${stamp} - ${actor}] ${noteText}`;
        const existing = String(iSheet.getRange(row, 16).getValue() || '').trim();
        iSheet.getRange(row, 16).setValue(existing ? existing + '\n' + entry : entry);
        found = true;
        break;
      }
    }

    if (!found) throw new Error('Service ticket not found.');
    SpreadsheetApp.flush();
    logAudit('SERVICE_NOTE', 'Incident', data.incidentId, `Progress note added: ${noteText}`, {
      actor: actor,
      targetName: data.incidentId,
      changes: [{ field: 'Progress Note', old: '—', new: noteText }]
    });
    return { success: true };
  } catch (err) {
    throw new Error('Add progress note failed: ' + err.message);
  }
}

function logAccidentReport(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let accSheet = ss.getSheetByName('Accidents_Log');
    if (!accSheet) {
      accSheet = ss.insertSheet('Accidents_Log');
      accSheet.appendRow([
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
    }

    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;
    const accidentId = 'ACC-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    let linkedTicketId = '';
    if (data.createServiceTicket) {
      const svcRes = logNewServiceNeed({
        rentalId: data.rentalId,
        cleanName: data.cleanName,
        category: 'Accident',
        statusImpact: data.damageLocation || 'Accident Damage',
        description: `[${accidentId}] Driver: ${data.driver || 'Unknown'} | Report: ${data.reportFiled}${data.reportNumber ? ' #' + data.reportNumber : ''} | ${data.description || ''}`,
        isOos: !!data.isOos,
        severity: data.isOos ? 'OOS' : 'Minor',
        impactWeight: data.impactWeight !== undefined ? data.impactWeight : 20,
        suppressEmail: true,
        loggedBy: actor
      });
      if (svcRes && svcRes.incidentId) linkedTicketId = svcRes.incidentId;
    }

    accSheet.appendRow([
      accidentId,
      now,
      data.cleanName || '',
      data.rentalId || '',
      data.driver || '',
      data.reportFiled || 'No',
      data.reportNumber || '',
      data.damageLocation || '',
      data.description || '',
      linkedTicketId,
      actor,
      now
    ]);

    SpreadsheetApp.flush();
    const accVanLabel = data.cleanName ? `${data.cleanName} (${data.rentalId})` : data.rentalId;
    logAudit(
      'ACCIDENT_LOGGED',
      'Accident',
      accidentId,
      `${accVanLabel} | Driver: ${data.driver || 'Unknown'} | Damage: ${data.damageLocation || '—'} | Report: ${data.reportFiled} ${data.reportNumber || ''}`,
      {
        actor: actor,
        targetName: `${accVanLabel} — ${data.driver || 'Unknown'}`,
        changes: [
          { field: 'Driver', old: '—', new: data.driver || 'Unknown' },
          { field: 'Damage', old: '—', new: data.damageLocation || '—' },
          {
            field: 'Report Filed',
            old: '—',
            new: `${data.reportFiled || 'No'}${data.reportNumber ? ' #' + data.reportNumber : ''}`
          }
        ]
      }
    );
    if (typeof notifyAccidentEvent === 'function') {
      notifyAccidentEvent(data, accidentId, linkedTicketId);
    }
    return { success: true, accidentId: accidentId, serviceTicketId: linkedTicketId };
  } catch (err) {
    throw new Error('Accident report failed: ' + err.message);
  }
}

function deactivateTech(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Tech_Profiles');
    if (!sheet) throw new Error('Tech_Profiles sheet not found.');

    const tData = sheet.getDataRange().getValues();
    const now = new Date();
    const tz = Session.getScriptTimeZone();
    const dateStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = payload.loggedBy || user;

    const target = String(payload.techName || '')
      .trim()
      .toLowerCase();
    let row = -1;
    for (let i = 1; i < tData.length; i++) {
      if (String(tData[i][0]).trim().toLowerCase() === target) {
        row = i + 1;
        break;
      }
    }
    if (row === -1) throw new Error(`Tech "${payload.techName}" not found.`);

    sheet.getRange(row, 10).setValue('Inactive');
    sheet.getRange(row, 12).setValue(payload.hrStatus || 'Terminated');
    sheet.getRange(row, 19).clearContent();

    const existingNotes = String(sheet.getRange(row, 11).getValue() || '').trim();
    const noteEntry = `[DEACTIVATED ${dateStr} by ${actor}] ${payload.reason || 'Removed from roster'}`;
    sheet.getRange(row, 11).setValue(existingNotes ? existingNotes + ' | ' + noteEntry : noteEntry);

    SpreadsheetApp.flush();
    const prevStatus = String(tData[row - 1][9] || 'Available').trim();
    const prevHr = String(tData[row - 1][11] || 'Active').trim();
    logAudit(
      'DEACTIVATE_TECH',
      'Tech Profile',
      payload.techName,
      `${payload.techName} deactivated | Reason: ${payload.reason || 'N/A'}`,
      {
        actor: actor,
        targetName: payload.techName,
        changes: [
          { field: 'Status', old: prevStatus, new: 'Inactive' },
          { field: 'HR Status', old: prevHr, new: payload.hrStatus || 'Terminated' },
          { field: 'Reason', old: '—', new: payload.reason || 'Removed from roster' }
        ]
      }
    );
    if (typeof notifyTechEvent === 'function') {
      notifyTechEvent('DEACTIVATION', {
        techName: payload.techName,
        status: payload.hrStatus || 'Terminated',
        reason: payload.reason || 'Removed from roster',
        loggedBy: actor
      });
    }
    return { success: true };
  } catch (err) {
    throw new Error('Deactivate tech failed: ' + err.message);
  }
}

/**
 * Sets or clears a vehicle's Utilization Baseline Date (Vehicles Col AG / 33)
 * so post-adjustment utilization ignores prior downtime.
 *
 * @param {Object} data { rentalId, baselineDate: 'YYYY-MM-DD' | '', clear: boolean, loggedBy }
 */
function resetVehicleUtilBaseline(data) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Vehicles');
    if (!sheet) throw new Error('Vehicles sheet not found.');
    const tz = Session.getScriptTimeZone();
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.loggedBy || user;

    const vData = sheet.getDataRange().getValues();
    let rowIndex = -1;
    let vanName = data.rentalId;
    let oldBase = 'None';

    for (let i = 1; i < vData.length; i++) {
      if (
        String(vData[i][1]).trim().toLowerCase() ===
        String(data.rentalId || '')
          .trim()
          .toLowerCase()
      ) {
        rowIndex = i + 1;
        vanName = String(vData[i][0] || data.rentalId).trim();
        const rawOld = vData[i][32];
        oldBase =
          rawOld instanceof Date
            ? Utilities.formatDate(rawOld, tz, 'yyyy-MM-dd')
            : String(rawOld || '').trim() || 'None';
        break;
      }
    }
    if (rowIndex === -1) throw new Error(`Vehicle ${data.rentalId} not found.`);

    const newBase = data.clear
      ? ''
      : String(data.baselineDate || '').trim() || Utilities.formatDate(now, tz, 'yyyy-MM-dd');

    sheet.getRange(rowIndex, 33).setValue(newBase);
    sheet.getRange(rowIndex, 17).setValue(actor);
    sheet.getRange(rowIndex, 18).setValue(now);
    SpreadsheetApp.flush();

    const dispNew = newBase || 'Cleared';
    logAudit(
      'UTIL_BASELINE',
      'Vehicle',
      data.rentalId,
      `${vanName} — Util Baseline Date: '${oldBase}' -> '${dispNew}'`,
      {
        actor: actor,
        targetName: `${vanName} (${data.rentalId})`,
        changes: [{ field: 'Util Baseline Date', old: oldBase, new: dispNew }]
      }
    );

    return { success: true, baselineDate: newBase };
  } catch (err) {
    throw new Error('Failed to update utilization baseline: ' + err.message);
  }
}

/**
 * Logs a new Samsara violation or resolves/coaches an active one in Samsara_Log,
 * keeping Tech_Profiles Col P (16) and Col Q (17) in sync with a full historical trail.
 *
 * @param {Object} payload { techName, action: 'log' | 'resolve', note, resolutionNote, loggedBy }
 */
function processSamsaraAction(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tSheet = ss.getSheetByName('Tech_Profiles');
    if (!tSheet) throw new Error('Tech_Profiles sheet not found.');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = payload.loggedBy || user;

    let samSheet = ss.getSheetByName('Samsara_Log');
    if (!samSheet) {
      samSheet = ss.insertSheet('Samsara_Log');
      samSheet.appendRow([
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
    }

    const tData = tSheet.getDataRange().getValues();
    let techRow = -1;
    for (let i = 1; i < tData.length; i++) {
      if (
        String(tData[i][0]).trim().toLowerCase() ===
        String(payload.techName || '')
          .trim()
          .toLowerCase()
      ) {
        techRow = i + 1;
        break;
      }
    }
    if (techRow === -1) throw new Error('Tech profile not found: ' + payload.techName);

    if (payload.action === 'log') {
      const vioNote = String(payload.note || '').trim();
      if (!vioNote) throw new Error('A violation note is required.');

      const vioId = 'SAM-' + Utilities.getUuid().substring(0, 6).toUpperCase();
      samSheet.appendRow([vioId, payload.techName, 'Active', now, vioNote, actor, '', '', '']);
      tSheet.getRange(techRow, 16).setValue('Yes');
      tSheet.getRange(techRow, 17).setValue(vioNote);
      SpreadsheetApp.flush();

      logAudit(
        'SAMSARA_VIOLATION',
        'Tech Profile',
        payload.techName,
        `${payload.techName} Samsara violation (${vioId}) | ${vioNote}`,
        {
          actor: actor,
          targetName: payload.techName,
          changes: [
            { field: 'Samsara Violation', old: 'Clear', new: 'Active' },
            { field: 'Violation Note', old: '—', new: vioNote }
          ]
        }
      );
      if (typeof notifyTechEvent === 'function') {
        notifyTechEvent('SAMSARA_VIOLATION', {
          techName: payload.techName,
          status: 'Active Violation',
          note: vioNote,
          loggedBy: actor
        });
      }
      return { success: true, id: vioId };
    } else if (payload.action === 'resolve') {
      const resNote = String(payload.resolutionNote || '').trim();
      if (!resNote) throw new Error('A resolution / coaching note is required to clear a Samsara violation.');

      const sData = samSheet.getDataRange().getValues();
      let updatedAny = false;
      for (let i = sData.length - 1; i >= 1; i--) {
        if (
          String(sData[i][1]).trim().toLowerCase() ===
            String(payload.techName || '')
              .trim()
              .toLowerCase() &&
          String(sData[i][2]).trim() === 'Active'
        ) {
          samSheet.getRange(i + 1, 3).setValue('Resolved');
          samSheet.getRange(i + 1, 7).setValue(now);
          samSheet.getRange(i + 1, 8).setValue(resNote);
          samSheet.getRange(i + 1, 9).setValue(actor);
          updatedAny = true;
        }
      }
      if (!updatedAny) {
        const legacyId = 'SAM-' + Utilities.getUuid().substring(0, 6).toUpperCase();
        const prevFlag = String(tData[techRow - 1][16] || 'Legacy Samsara Violation').trim();
        samSheet.appendRow([legacyId, payload.techName, 'Resolved', now, prevFlag, 'Legacy', now, resNote, actor]);
      }

      tSheet.getRange(techRow, 16).setValue('No');
      tSheet.getRange(techRow, 17).setValue('');
      SpreadsheetApp.flush();

      logAudit(
        'SAMSARA_RESOLVED',
        'Tech Profile',
        payload.techName,
        `${payload.techName} Samsara violation resolved | ${resNote}`,
        {
          actor: actor,
          targetName: payload.techName,
          changes: [
            { field: 'Samsara Violation', old: 'Active', new: 'Resolved' },
            { field: 'Resolution Note', old: '—', new: resNote }
          ]
        }
      );
      return { success: true };
    }

    throw new Error('Invalid Samsara action: ' + payload.action);
  } catch (err) {
    throw new Error('Samsara update failed: ' + err.message);
  }
}

/**
 * Appends a timestamped running note to Tech_Notes_Log for a technician.
 *
 * @param {Object} payload { techName, note, loggedBy }
 */
function addTechRunningNote(payload) {
  try {
    const techName = String(payload.techName || '').trim();
    const noteText = String(payload.note || '').trim();
    if (!techName) throw new Error('Tech name is required.');
    if (!noteText) throw new Error('Note text cannot be empty.');

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = payload.loggedBy || user;

    let nSheet = ss.getSheetByName('Tech_Notes_Log');
    if (!nSheet) {
      nSheet = ss.insertSheet('Tech_Notes_Log');
      nSheet.appendRow(['Note ID', 'Timestamp', 'Tech Name', 'Note', 'Logged By']);
    }

    const noteId = 'NOTE-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    nSheet.appendRow([noteId, now, techName, noteText, actor]);
    SpreadsheetApp.flush();

    logAudit('TECH_NOTE', 'Tech Profile', techName, `${techName} — Running note added: ${noteText}`, {
      actor: actor,
      targetName: techName,
      changes: [{ field: 'Running Note', old: '—', new: noteText }]
    });

    return { success: true, id: noteId };
  } catch (err) {
    throw new Error('Failed to save tech note: ' + err.message);
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    getHqLockedFields_,
    processCheckInVehicle,
    logNewServiceNeed,
    closeServiceIssue,
    processAddVehicle,
    logRoutineMaintenance,
    decommissionVehicle,
    updateVehicleDetails,
    unretireVehicle,
    processEditTech,
    saveStagedTechs,
    updateTechStageAction,
    logTechAttendance,
    clearStagedTechs,
    processRestrictionAction,
    appendServiceProgressNote,
    logAccidentReport,
    deactivateTech,
    resetVehicleUtilBaseline,
    processSamsaraAction,
    addTechRunningNote
  };
}
