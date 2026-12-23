function processDispatchCheckout(data) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('System is busy processing another dispatch. Please try again.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const deploySheet = ss.getSheetByName('Deployments');
    const vehicleSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const deployId = 'DEP-' + Utilities.getUuid().substring(0, 6).toUpperCase();

    // 1. AUTO-RESOLVE CONFLICTS (Enforce single-van/single-driver rules)
    const dData = deploySheet.getDataRange().getValues();
    const vData = vehicleSheet.getDataRange().getValues();

    // CONFLICT CHECK: Block if another dispatcher already sent this van out
    const targetRental = String(data.rentalId).trim().toLowerCase();
    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === targetRental) {
        const liveStatus = String(vData[i][9] || '').trim();
        if (liveStatus === 'Dispatched') {
          const liveDriver = String(vData[i][13] || 'another driver').trim();
          throw new Error(
            `CONFLICT: ${data.cleanName} was just dispatched to ${liveDriver} by another user. Refreshing board.`
          );
        }
        if (liveStatus === 'Out of Service') {
          throw new Error(
            `CONFLICT: ${data.cleanName} was just marked Out of Service by another user. Refreshing board.`
          );
        }
        break;
      }
    }

    for (let j = 1; j < dData.length; j++) {
      if (String(dData[j][9]).trim() === 'Dispatched') {
        const depRental = String(dData[j][4]).trim().toLowerCase();
        const lead = String(dData[j][5]).trim().toLowerCase();

        const targetRental = String(data.rentalId).trim().toLowerCase();
        const targetLead = String(data.assignedTech).trim().toLowerCase();

        // If the primary tech is already out in a DIFFERENT van, resolve it
        if (lead === targetLead && depRental !== targetRental) {
          deploySheet.getRange(j + 1, 10).setValue('Completed');
          deploySheet.getRange(j + 1, 12).setValue(now);

          for (let k = 1; k < vData.length; k++) {
            if (String(vData[k][1]).trim().toLowerCase() === depRental) {
              vehicleSheet.getRange(k + 1, 10).setValue('Warehouse (Ready)');
              vehicleSheet.getRange(k + 1, 13).clearContent();
              vehicleSheet.getRange(k + 1, 14).clearContent();
              vehicleSheet.getRange(k + 1, 34).clearContent();
              break;
            }
          }
        }
      }
    }

    // 2. BUILD THE PAYLOAD ARRAY (29 Columns wide to reach AC)
    let fullGoals = data.goals || '';
    const tz = Session.getScriptTimeZone();
    const timeStampShort = Utilities.formatDate(now, tz, 'HH:mm');
    const dispLabel = data.dispatchedBy || user;
    const initParts = [];
    if (data.workZone) initParts.push(`Zone: ${data.workZone}${data.targetZone ? ' --> ' + data.targetZone : ''}`);
    if (data.goals) initParts.push(`Focus: ${data.goals}`);
    if (data.coDriver) initParts.push(`Co-Driver: ${data.coDriver}`);
    const initialLog = `[${timeStampShort} - ${dispLabel}] Start: ${initParts.join(' | ') || 'Dispatched'}`;

    const rowData = [];
    rowData[0] = deployId; // Col A (0): ID
    rowData[1] = now; // Col B (1): Date
    rowData[2] = data.shift || 'First Shift'; // Col C (2): Shift
    rowData[3] = data.cleanName; // Col D (3): Vehicle Name
    rowData[4] = data.rentalId; // Col E (4): Rental ID
    rowData[5] = data.assignedTech; // Col F (5): Primary Tech
    rowData[6] = data.workZone; // Col G (6): Zone
    rowData[7] = fullGoals; // Col H (7): Goals
    rowData[8] =
      data.batteryTarget !== '' && data.batteryTarget !== undefined && data.batteryTarget !== null
        ? data.batteryTarget
        : 0; // Col I (8): Battery Out
    rowData[9] = 'Dispatched'; // Col J (9): Status
    rowData[10] = now; // Col K (10): Time Out
    rowData[11] = ''; // Col L (11): Time In
    rowData[12] = user; // Col M (12): Logged By
    rowData[13] = now; // Col N (13): Timestamp
    rowData[14] = data.coDriver || ''; // Col O (14): Co-Driver
    rowData[15] = data.isTraining ? 'Yes' : 'No'; // Col P (15): Is Training
    rowData[16] =
      String(data.eKey || '')
        .trim()
        .toLowerCase() === 'yes'
        ? 'Yes'
        : 'No'; // Col Q (16): E-Key (Yes/No)
    rowData[17] = ''; // Col R (17): (Unused)
    rowData[18] = ''; // Col S (18): (Unused)
    rowData[19] = data.dispatchNotes || ''; // Col T (19): Dispatch Notes
    rowData[20] = ''; // Col U (20): (Unused)
    rowData[21] = data.tgtDM || ''; // Col V (21): Damaged
    rowData[22] = data.tgtER || ''; // Col W (22): Error
    rowData[23] = data.tgtIB || ''; // Col X (23): IOT Battery
    rowData[24] = data.tgtID || ''; // Col Y (24): Idle
    rowData[25] = data.tgtLB || ''; // Col Z (25): Low Battery
    rowData[26] = data.tgtOF || ''; // Col AA (26): Offline
    rowData[27] = data.tgtRT || ''; // Col AB (27): Retrieval
    rowData[28] = data.tgtTK || ''; // Col AC (28): Ticket
    rowData[29] = data.role || 'Technician'; // Col AD (29): Role (Technician / Rover)

    rowData[30] = dispLabel; // Col AE (30): Dispatched By
    rowData[31] = initialLog; // Col AF (31): Shift Change Log
    rowData[32] = ''; // Col AG (32): End Shift Checklist
    rowData[33] = data.targetZone || ''; // Col AH (33): Target Zone (Rebalance)
    rowData[34] = data.customStart || ''; // Col AI (34): Custom Shift Start Override
    rowData[35] = data.customEnd || ''; // Col AJ (35): Custom Shift End Override

    for (let i = 0; i < 36; i++) {
      if (rowData[i] === undefined) rowData[i] = '';
    }
    deploySheet.appendRow(rowData);

    // 3. UPDATE TARGET VEHICLE
    let foundTarget = false;
    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
        const row = i + 1;
        vehicleSheet.getRange(row, 10).setValue('Dispatched');
        vehicleSheet.getRange(row, 13).setValue(data.workZone);
        vehicleSheet.getRange(row, 34).setValue(data.targetZone || '');
        const fullTech = data.coDriver ? `${data.assignedTech} & ${data.coDriver}` : data.assignedTech;
        vehicleSheet.getRange(row, 14).setValue(fullTech);
        vehicleSheet.getRange(row, 17).setValue(user);
        vehicleSheet.getRange(row, 18).setValue(now);
        foundTarget = true;
        break;
      }
    }

    // 4. REMOVE DISPATCHED TECH(S) FROM BULLPEN
    const tSheet = ss.getSheetByName('Tech_Profiles');
    if (tSheet) {
      const dispatchedNames = [data.assignedTech, data.coDriver]
        .map((n) =>
          String(n || '')
            .trim()
            .toLowerCase()
        )
        .filter(Boolean);
      const tData = tSheet.getDataRange().getValues();
      for (let t = 1; t < tData.length; t++) {
        if (dispatchedNames.includes(String(tData[t][0]).trim().toLowerCase())) {
          tSheet.getRange(t + 1, 19).clearContent();
        }
      }
    }

    if (!foundTarget) {
      return { success: false, message: `Could not find Vehicle ${data.cleanName} in the sheet to update its status.` };
    }

    SpreadsheetApp.flush();
    logAudit(
      'DISPATCH',
      'Deployment',
      deployId,
      `By: ${dispLabel} | Tech: ${data.assignedTech} | Van: ${data.rentalId}`
    );
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);
    return { success: true, message: 'Van Dispatched successfully.' };
  } catch (err) {
    throw new Error(err.message || err.toString());
  } finally {
    lock.releaseLock();
  }
}

function endShift(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('System is busy processing another dispatch. Please try again.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dSheet = ss.getSheetByName('Deployments');
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';

    const dRows = dSheet.getDataRange().getValues();
    let foundDep = false;
    for (let i = 1; i < dRows.length; i++) {
      if (String(dRows[i][0]).trim() === String(payload.deploymentId).trim()) {
        if (String(dRows[i][9]).trim() !== 'Dispatched') {
          throw new Error('CONFLICT: This shift was already ended by another dispatcher. Refreshing board.');
        }
        dSheet.getRange(i + 1, 10).setValue('Completed');
        dSheet.getRange(i + 1, 12).setValue(now);
        if (payload.batteriesIn !== undefined) dSheet.getRange(i + 1, 18).setValue(payload.batteriesIn);
        if (payload.eKeyReturned !== undefined) dSheet.getRange(i + 1, 19).setValue(payload.eKeyReturned);
        if (payload.checkInNotes !== undefined) dSheet.getRange(i + 1, 21).setValue(payload.checkInNotes);
        if (payload.endShiftChecklist !== undefined) dSheet.getRange(i + 1, 33).setValue(payload.endShiftChecklist);
        foundDep = true;
        break;
      }
    }
    if (!foundDep) throw new Error('Deployment record not found.');

    const vRows = vSheet.getDataRange().getValues();
    for (let j = 1; j < vRows.length; j++) {
      if (String(vRows[j][1]).trim().toLowerCase() === String(payload.rentalId).trim().toLowerCase()) {
        const row = j + 1;
        vSheet.getRange(row, 10).setValue('Warehouse (Ready)');
        vSheet.getRange(row, 13).clearContent();
        vSheet.getRange(row, 14).clearContent();
        vSheet.getRange(row, 34).clearContent();
        vSheet.getRange(row, 17).setValue(user);
        vSheet.getRange(row, 18).setValue(now);
        break;
      }
    }

    SpreadsheetApp.flush();
    logAudit(
      'END_SHIFT',
      'Deployment',
      payload.deploymentId,
      `By: ${payload.endedBy || user} | Returned: ${payload.rentalId} | BattIn: ${payload.batteriesIn || '0'} | ${payload.endShiftChecklist || ''}`
    );
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, payload.rentalId);
    return { success: true };
  } catch (err) {
    throw new Error(err.message || 'End shift failed.');
  } finally {
    lock.releaseLock();
  }
}

function updateDeploymentRecord(data) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('System is busy processing another dispatch. Please try again.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const deploySheet = ss.getSheetByName('Deployments');
    const vehicleSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const tz = Session.getScriptTimeZone();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = data.updatedBy || user;

    // 1. UPDATE DEPLOYMENT LOG (Primary Driver is locked — never overwritten here)
    const dData = deploySheet.getDataRange().getValues();
    let dRow = -1;
    let primaryTech = '';
    const deltas = [];

    for (let i = 1; i < dData.length; i++) {
      if (String(dData[i][0]).trim() === String(data.id).trim()) {
        if (String(dData[i][9]).trim() !== 'Dispatched') {
          throw new Error('CONFLICT: This shift was already ended by another dispatcher. Refreshing board.');
        }

        dRow = i + 1;
        const oldRow = dData[i];
        while (oldRow.length < 36) oldRow.push('');

        primaryTech = String(oldRow[5] || '').trim();
        const oldZone = String(oldRow[6] || '').trim();
        const oldGoals = String(oldRow[7] || '').trim();
        const oldBatt = String(oldRow[8] || '').trim();
        const oldCo = String(oldRow[14] || '').trim();
        const oldRole = String(oldRow[29] || 'Technician').trim();
        const oldTargetZone = String(oldRow[33] || '').trim();
        const oldCustomStart =
          oldRow[34] instanceof Date ? Utilities.formatDate(oldRow[34], tz, 'HH:mm') : String(oldRow[34] || '').trim();
        const oldCustomEnd =
          oldRow[35] instanceof Date ? Utilities.formatDate(oldRow[35], tz, 'HH:mm') : String(oldRow[35] || '').trim();

        if (data.shift !== undefined) deploySheet.getRange(dRow, 3).setValue(data.shift);
        if (data.workZone !== undefined) deploySheet.getRange(dRow, 7).setValue(data.workZone);
        if (data.goals !== undefined) deploySheet.getRange(dRow, 8).setValue(data.goals);
        if (data.batteryTarget !== undefined) deploySheet.getRange(dRow, 9).setValue(data.batteryTarget);
        if (data.coDriver !== undefined) deploySheet.getRange(dRow, 15).setValue(data.coDriver);
        if (data.isTraining !== undefined) deploySheet.getRange(dRow, 16).setValue(data.isTraining ? 'Yes' : 'No');
        if (data.eKey !== undefined)
          deploySheet.getRange(dRow, 17).setValue(
            String(data.eKey || '')
              .trim()
              .toLowerCase() === 'yes'
              ? 'Yes'
              : 'No'
          );
        if (data.dispatchNotes !== undefined) deploySheet.getRange(dRow, 20).setValue(data.dispatchNotes);

        // Shift Baseline (Cols V–AC)
        if (data.tgtDM !== undefined) deploySheet.getRange(dRow, 22).setValue(data.tgtDM);
        if (data.tgtER !== undefined) deploySheet.getRange(dRow, 23).setValue(data.tgtER);
        if (data.tgtIB !== undefined) deploySheet.getRange(dRow, 24).setValue(data.tgtIB);
        if (data.tgtID !== undefined) deploySheet.getRange(dRow, 25).setValue(data.tgtID);
        if (data.tgtLB !== undefined) deploySheet.getRange(dRow, 26).setValue(data.tgtLB);
        if (data.tgtOF !== undefined) deploySheet.getRange(dRow, 27).setValue(data.tgtOF);
        if (data.tgtRT !== undefined) deploySheet.getRange(dRow, 28).setValue(data.tgtRT);
        if (data.tgtTK !== undefined) deploySheet.getRange(dRow, 29).setValue(data.tgtTK);
        if (data.role !== undefined) deploySheet.getRange(dRow, 30).setValue(data.role);
        if (data.targetZone !== undefined) deploySheet.getRange(dRow, 34).setValue(data.targetZone);
        if (data.customStart !== undefined) deploySheet.getRange(dRow, 35).setValue(data.customStart);
        if (data.customEnd !== undefined) deploySheet.getRange(dRow, 36).setValue(data.customEnd);

        // Build Shift Change Progression delta
        const newZone = String(data.workZone || '').trim();
        const newGoals = String(data.goals || '').trim();
        const newCo = String(data.coDriver || '').trim();
        const newRole = String(data.role || oldRole).trim();
        const newBatt = String(data.batteryTarget || '').trim();
        const newTargetZone = data.targetZone !== undefined ? String(data.targetZone || '').trim() : oldTargetZone;
        const newCustomStart = data.customStart !== undefined ? String(data.customStart || '').trim() : oldCustomStart;
        const newCustomEnd = data.customEnd !== undefined ? String(data.customEnd || '').trim() : oldCustomEnd;

        if (newZone !== oldZone) deltas.push(`Zone: ${oldZone || 'None'} → ${newZone || 'None'}`);
        if (newGoals !== oldGoals) deltas.push(`Focus: ${oldGoals || 'None'} → ${newGoals || 'None'}`);
        if (newCo !== oldCo) deltas.push(`Co-Driver: ${oldCo || 'None'} → ${newCo || 'None'}`);
        if (newRole !== oldRole) deltas.push(`Role: ${oldRole} → ${newRole}`);
        if (newBatt !== oldBatt) deltas.push(`Batt Out: ${oldBatt || '0'} → ${newBatt || '0'}`);
        if (newTargetZone !== oldTargetZone)
          deltas.push(`Target Zone: ${oldTargetZone || 'None'} → ${newTargetZone || 'None'}`);
        if (newCustomStart !== oldCustomStart || newCustomEnd !== oldCustomEnd) {
          deltas.push(
            `Shift Override: ${oldCustomStart || '—'}–${oldCustomEnd || '—'} → ${newCustomStart || '—'}–${newCustomEnd || '—'}`
          );
        }

        if (deltas.length > 0) {
          const timeStampShort = Utilities.formatDate(now, tz, 'HH:mm');
          const entry = `[${timeStampShort} - ${actor}] ${deltas.join(' | ')}`;
          const prevLog = String(oldRow[31] || '').trim();
          deploySheet.getRange(dRow, 32).setValue(prevLog ? prevLog + '\n' + entry : entry); // Col AF
        }

        deploySheet.getRange(dRow, 13).setValue(user);
        deploySheet.getRange(dRow, 14).setValue(now);
        break;
      }
    }
    if (dRow === -1) throw new Error('Deployment record not found.');

    // 2. UPDATE ACTIVE VEHICLE
    const vData = vehicleSheet.getDataRange().getValues();
    for (let i = 1; i < vData.length; i++) {
      if (String(vData[i][1]).trim().toLowerCase() === String(data.rentalId).trim().toLowerCase()) {
        const row = i + 1;
        if (data.workZone !== undefined) vehicleSheet.getRange(row, 13).setValue(data.workZone);
        if (data.targetZone !== undefined) vehicleSheet.getRange(row, 34).setValue(data.targetZone);
        const fullTech = data.coDriver ? `${primaryTech} & ${data.coDriver}` : primaryTech;
        vehicleSheet.getRange(row, 14).setValue(fullTech);
        vehicleSheet.getRange(row, 17).setValue(user);
        vehicleSheet.getRange(row, 18).setValue(now);
        break;
      }
    }

    // 3. REMOVE NEW CO-DRIVER FROM BULLPEN IF STAGED
    if (data.coDriver) {
      const tSheet = ss.getSheetByName('Tech_Profiles');
      if (tSheet) {
        const targetCo = String(data.coDriver).trim().toLowerCase();
        const tData = tSheet.getDataRange().getValues();
        for (let t = 1; t < tData.length; t++) {
          if (String(tData[t][0]).trim().toLowerCase() === targetCo) {
            tSheet.getRange(t + 1, 19).clearContent();
            break;
          }
        }
      }
    }

    SpreadsheetApp.flush();
    logAudit('EDIT_SHIFT', 'Deployment', data.id, `By: ${actor} | ${deltas.join(' ; ') || 'Notes/Baseline updated'}`);
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);
    return { success: true };
  } catch (err) {
    throw new Error('Update failed: ' + err.toString());
  } finally {
    lock.releaseLock();
  }
}

function queryShiftHistory(filters) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dSheet = ss.getSheetByName('Deployments');
    const aSheet = ss.getSheetByName('Attendance_Log');
    const tz = Session.getScriptTimeZone();

    const mode = (filters && filters.mode) || 'day';
    const targetDate = (filters && filters.date) || '';
    const targetShift = (filters && filters.shift) || 'All';
    const targetDriver = String((filters && filters.driverName) || '')
      .trim()
      .toLowerCase();
    const daysBack = parseInt((filters && filters.daysBack) || '0', 10);

    let cutoffDateStr = '';
    if (daysBack > 0) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - daysBack);
      cutoffDateStr = Utilities.formatDate(cutoff, tz, 'yyyy-MM-dd');
    }

    const results = [];

    // 1. Read Dispatched Shifts from Deployments
    if (dSheet && dSheet.getLastRow() > 1) {
      const data = dSheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        const r = data[i];
        if (!r[0]) continue;
        while (r.length < 34) r.push('');

        const rDate =
          r[1] instanceof Date
            ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd')
            : String(r[1] || '')
                .split(' ')[0]
                .trim();
        const rShift = String(r[2] || '').trim();
        const tech = String(r[5] || '').trim();
        const coDriver = String(r[14] || '').trim();

        if (mode === 'day') {
          if (targetDate && rDate !== targetDate) continue;
          if (targetShift !== 'All' && rShift.toLowerCase() !== targetShift.toLowerCase()) continue;
        } else if (mode === 'driver') {
          if (!targetDriver) continue;
          const matchPrimary = tech.toLowerCase() === targetDriver;
          const matchCo = coDriver.toLowerCase() === targetDriver;
          if (!matchPrimary && !matchCo) continue;
          if (cutoffDateStr && rDate < cutoffDateStr) continue;
        }

        const tOut = r[10] instanceof Date ? Utilities.formatDate(r[10], tz, 'hh:mm a') : String(r[10] || '—');
        const tIn = r[11] instanceof Date ? Utilities.formatDate(r[11], tz, 'hh:mm a') : String(r[11] || '');

        const tgtPairs = [
          ['DM', r[21]],
          ['ER', r[22]],
          ['IB', r[23]],
          ['ID', r[24]],
          ['LB', r[25]],
          ['OF', r[26]],
          ['RT', r[27]],
          ['TK', r[28]]
        ]
          .filter((p) => String(p[1] || '').trim() !== '' && String(p[1]) !== '0')
          .map((p) => `${p[0]}:${p[1]}`);

        results.push({
          recordType: 'dispatch',
          id: String(r[0] || ''),
          date: rDate,
          shift: rShift || 'Unassigned',
          vehicle: String(r[3] || '').trim(),
          rentalId: String(r[4] || '').trim(),
          tech: tech,
          coDriver: coDriver,
          role: String(r[29] || 'Technician').trim(),
          isTraining: String(r[15] || '').trim() === 'Yes',
          zone: String(r[6] || '').trim(),
          targetZone: String(r[33] || '').trim(),
          goals: String(r[7] || '').trim(),
          batteryOut: String(r[8] || '').trim(),
          batteryIn: String(r[17] || '').trim(),
          status: String(r[9] || '').trim(),
          timeOut: tOut,
          timeIn: tIn || 'Active',
          eKey: String(r[16] || '').trim(),
          instructions: String(r[19] || '').trim(),
          checkInNotes: String(r[20] || '').trim(),
          targets: tgtPairs.join(' '),
          dispatchedBy: String(r[30] || '').trim(),
          changeLog: String(r[31] || '').trim(),
          endShiftChecklist: String(r[32] || '').trim()
        });
      }
    }

    // 2. Read Call-Offs / Absences from Attendance_Log (resolve latest state per date + tech)
    if (aSheet && aSheet.getLastRow() > 1) {
      const aData = aSheet.getDataRange().getValues();
      const absenceMap = {};

      for (let i = 1; i < aData.length; i++) {
        const r = aData[i];
        if (!r[0] || !r[2]) continue;

        const rDate =
          r[0] instanceof Date
            ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd')
            : String(r[0] || '')
                .split(' ')[0]
                .trim();
        const techName = String(r[2] || '').trim();
        const rShift = String(r[3] || '').trim();
        const status = String(r[4] || '').trim();
        const notes = String(r[5] || '').trim();
        const key = `${rDate}||${techName.toLowerCase()}`;

        if (status.toLowerCase().includes('reverted')) {
          delete absenceMap[key];
        } else {
          absenceMap[key] = {
            recordType: 'absence',
            id: 'ABS-' + i,
            date: rDate,
            shift: rShift || 'Unassigned',
            vehicle: '',
            rentalId: '',
            tech: techName,
            coDriver: '',
            role: 'Call-Off',
            isTraining: false,
            zone: '',
            goals: status,
            batteryOut: '',
            batteryIn: '',
            status: status,
            timeOut: '—',
            timeIn: '—',
            eKey: '',
            instructions: notes,
            checkInNotes: '',
            targets: ''
          };
        }
      }

      Object.values(absenceMap).forEach((abs) => {
        if (mode === 'day') {
          if (targetDate && abs.date !== targetDate) return;
          if (targetShift !== 'All' && abs.shift.toLowerCase() !== targetShift.toLowerCase()) return;
        } else if (mode === 'driver') {
          if (!targetDriver || abs.tech.toLowerCase() !== targetDriver) return;
          if (cutoffDateStr && abs.date < cutoffDateStr) return;
        }
        results.push(abs);
      });
    }

    // Sort newest first in driver history; dispatches before absences in day view
    if (mode === 'driver') {
      results.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    } else {
      results.sort((a, b) => {
        const typeA = a.recordType === 'absence' ? 1 : 0;
        const typeB = b.recordType === 'absence' ? 1 : 0;
        if (typeA !== typeB) return typeA - typeB;
        return (a.tech || '').localeCompare(b.tech || '', undefined, { sensitivity: 'base' });
      });
    }

    return results;
  } catch (err) {
    throw new Error('Failed to load shift history: ' + err.message);
  }
}

function deleteDeploymentPermanent(data) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('System is busy processing another dispatch. Please try again.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const deploySheet = ss.getSheetByName('Deployments');
    const vehicleSheet = ss.getSheetByName('Vehicles');
    if (!deploySheet) throw new Error('Deployments sheet not found.');

    const now = new Date();
    const tz = Session.getScriptTimeZone();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = (data && data.deletedBy) || user;
    const targetId = String((data && data.id) || '').trim();
    if (!targetId) throw new Error('Deployment ID is required.');

    const dData = deploySheet.getDataRange().getValues();
    let dRow = -1;
    let snapshot = null;

    for (let i = 1; i < dData.length; i++) {
      if (String(dData[i][0] || '').trim() === targetId) {
        dRow = i + 1;
        const r = dData[i].slice();
        while (r.length < 36) r.push('');
        const fmtVal = (v, fmt) =>
          v instanceof Date ? Utilities.formatDate(v, tz, fmt) : String(v === undefined || v === null ? '' : v);
        snapshot = {
          id: String(r[0] || '').trim(),
          date: fmtVal(r[1], 'yyyy-MM-dd'),
          shift: String(r[2] || '').trim(),
          vehicle: String(r[3] || '').trim(),
          rentalId: String(r[4] || '').trim(),
          tech: String(r[5] || '').trim(),
          zone: String(r[6] || '').trim(),
          goals: String(r[7] || '').trim(),
          batteryOut: String(r[8] !== undefined && r[8] !== null ? r[8] : '').trim(),
          status: String(r[9] || '').trim(),
          timeOut: fmtVal(r[10], 'yyyy-MM-dd HH:mm:ss'),
          timeIn: fmtVal(r[11], 'yyyy-MM-dd HH:mm:ss'),
          loggedBy: String(r[12] || '').trim(),
          timestamp: fmtVal(r[13], 'yyyy-MM-dd HH:mm:ss'),
          coDriver: String(r[14] || '').trim(),
          isTraining: String(r[15] || '').trim(),
          eKey: String(r[16] || '').trim(),
          batteriesIn: String(r[17] !== undefined && r[17] !== null ? r[17] : '').trim(),
          eKeyReturned: String(r[18] || '').trim(),
          dispatchNotes: String(r[19] || '').trim(),
          checkInNotes: String(r[20] || '').trim(),
          tgtDM: String(r[21] || '').trim(),
          tgtER: String(r[22] || '').trim(),
          tgtIB: String(r[23] || '').trim(),
          tgtID: String(r[24] || '').trim(),
          tgtLB: String(r[25] || '').trim(),
          tgtOF: String(r[26] || '').trim(),
          tgtRT: String(r[27] || '').trim(),
          tgtTK: String(r[28] || '').trim(),
          role: String(r[29] || 'Technician').trim(),
          dispatchedBy: String(r[30] || '').trim(),
          changeLog: String(r[31] || '').trim(),
          endShiftChecklist: String(r[32] || '').trim(),
          targetZone: String(r[33] || '').trim(),
          customStart: r[34] instanceof Date ? Utilities.formatDate(r[34], tz, 'HH:mm') : String(r[34] || '').trim(),
          customEnd: r[35] instanceof Date ? Utilities.formatDate(r[35], tz, 'HH:mm') : String(r[35] || '').trim()
        };
        break;
      }
    }

    if (dRow === -1 || !snapshot) throw new Error('Deployment record not found.');

    deploySheet.deleteRow(dRow);

    const targetRentalLower = (snapshot.rentalId || String((data && data.rentalId) || '').trim()).toLowerCase();
    if (snapshot.status.toLowerCase() === 'dispatched' && vehicleSheet && targetRentalLower) {
      const vData = vehicleSheet.getDataRange().getValues();
      for (let j = 1; j < vData.length; j++) {
        if (
          String(vData[j][1] || '')
            .trim()
            .toLowerCase() === targetRentalLower
        ) {
          const row = j + 1;
          if (
            String(vData[j][9] || '')
              .trim()
              .toLowerCase() === 'dispatched'
          ) {
            vehicleSheet.getRange(row, 10).setValue('Warehouse (Ready)');
            vehicleSheet.getRange(row, 13).clearContent();
            vehicleSheet.getRange(row, 14).clearContent();
            vehicleSheet.getRange(row, 34).clearContent();
            vehicleSheet.getRange(row, 17).setValue(actor);
            vehicleSheet.getRange(row, 18).setValue(now);
          }
          break;
        }
      }
    }

    const recoveryJson = JSON.stringify(snapshot);
    SpreadsheetApp.flush();
    logAudit(
      'DELETE_SHIFT_PERMANENT',
      'Deployment',
      snapshot.id,
      `By: ${actor} | Tech: ${snapshot.tech} | Van: ${snapshot.vehicle} (${snapshot.rentalId}) | RECOVERY_JSON:${recoveryJson}`
    );
    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, snapshot.rentalId);
    return { success: true, deletedId: snapshot.id, recoveryJson };
  } catch (err) {
    throw new Error('Delete shift failed: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

function recoverDeletedShift(data) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('System is busy processing another dispatch. Please try again.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const deploySheet = ss.getSheetByName('Deployments');
    const vehicleSheet = ss.getSheetByName('Vehicles');
    if (!deploySheet) throw new Error('Deployments sheet not found.');

    const rawInput = String((data && data.recoveryPayload) || '').trim();
    if (!rawInput) throw new Error('Please paste the recovery JSON or Audit Log message.');

    let jsonStr = rawInput;
    const markerIdx = rawInput.indexOf('RECOVERY_JSON:');
    if (markerIdx > -1) {
      jsonStr = rawInput.slice(markerIdx + 'RECOVERY_JSON:'.length).trim();
    } else {
      const firstBrace = rawInput.indexOf('{');
      const lastBrace = rawInput.lastIndexOf('}');
      if (firstBrace > -1 && lastBrace > firstBrace) {
        jsonStr = rawInput.slice(firstBrace, lastBrace + 1);
      }
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (e) {
      throw new Error('Invalid recovery JSON format. Paste the full Audit Log details or JSON object.');
    }

    if (!parsed || !parsed.rentalId || !parsed.tech) {
      throw new Error('Recovery data is missing required rentalId or tech fields.');
    }

    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = (data && data.recoveredBy) || user;

    let depId = String(parsed.id || '').trim();
    const existingData = deploySheet.getDataRange().getValues();
    const idExists = depId && existingData.some((r, idx) => idx > 0 && String(r[0] || '').trim() === depId);
    if (!depId || idExists) {
      depId = 'DEP-' + Utilities.getUuid().substring(0, 6).toUpperCase();
    }

    const parseDateOrVal = (val, fallback) => {
      if (!val) return fallback;
      const d = new Date(val);
      return isNaN(d.getTime()) ? val : d;
    };

    const rowData = [
      depId,
      parseDateOrVal(parsed.date, now),
      parsed.shift || 'First Shift',
      parsed.vehicle || parsed.rentalId,
      parsed.rentalId,
      parsed.tech,
      parsed.zone || '',
      parsed.goals || '',
      parsed.batteryOut !== undefined && parsed.batteryOut !== '' ? parsed.batteryOut : 0,
      parsed.status || 'Dispatched',
      parseDateOrVal(parsed.timeOut, now),
      parsed.timeIn ? parseDateOrVal(parsed.timeIn, '') : '',
      parsed.loggedBy || actor,
      parseDateOrVal(parsed.timestamp, now),
      parsed.coDriver || '',
      parsed.isTraining || 'No',
      parsed.eKey || 'No',
      parsed.batteriesIn || '',
      parsed.eKeyReturned || '',
      parsed.dispatchNotes || '',
      parsed.checkInNotes || '',
      parsed.tgtDM || '',
      parsed.tgtER || '',
      parsed.tgtIB || '',
      parsed.tgtID || '',
      parsed.tgtLB || '',
      parsed.tgtOF || '',
      parsed.tgtRT || '',
      parsed.tgtTK || '',
      parsed.role || 'Technician',
      parsed.dispatchedBy || actor,
      parsed.changeLog || '',
      parsed.endShiftChecklist || '',
      parsed.targetZone || '',
      parsed.customStart || '',
      parsed.customEnd || ''
    ];
    deploySheet.appendRow(rowData);

    let vehicleRestored = false;
    if ((parsed.status || 'Dispatched') === 'Dispatched' && vehicleSheet) {
      const vData = vehicleSheet.getDataRange().getValues();
      for (let i = 1; i < vData.length; i++) {
        if (
          String(vData[i][1] || '')
            .trim()
            .toLowerCase() === String(parsed.rentalId).trim().toLowerCase()
        ) {
          if (String(vData[i][9] || '').trim() === 'Warehouse (Ready)') {
            const row = i + 1;
            const fullTech = parsed.coDriver ? `${parsed.tech} & ${parsed.coDriver}` : parsed.tech;
            vehicleSheet.getRange(row, 10).setValue('Dispatched');
            vehicleSheet.getRange(row, 13).setValue(parsed.zone || '');
            vehicleSheet.getRange(row, 14).setValue(fullTech);
            vehicleSheet.getRange(row, 34).setValue(parsed.targetZone || '');
            vehicleSheet.getRange(row, 17).setValue(actor);
            vehicleSheet.getRange(row, 18).setValue(now);
            vehicleRestored = true;
          }
          break;
        }
      }
    }

    SpreadsheetApp.flush();
    logAudit(
      'RECOVER_SHIFT',
      'Deployment',
      depId,
      `By: ${actor} | Tech: ${parsed.tech} | Van: ${parsed.rentalId} | Vehicle Restored: ${vehicleRestored ? 'Yes' : 'No'}`
    );
    if (vehicleRestored && typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, parsed.rentalId);
    return { success: true, deploymentId: depId, vehicleRestored };
  } catch (err) {
    throw new Error('Recover shift failed: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

function endAllActiveShifts(payload) {
  if (typeof checkSettingsAuth_ === 'function') {
    const auth = checkSettingsAuth_(payload && payload.adminPin);
    if (!auth.authorized) {
      throw new Error('Authorization failed. Valid Sheet Editor access or Admin PIN is required.');
    }
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('System is busy processing another dispatch. Please try again.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dSheet = ss.getSheetByName('Deployments');
    const vSheet = ss.getSheetByName('Vehicles');
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'local-user';
    const actor = (payload && payload.endedBy) || user;
    const noteText = `Ended via End All Active Shifts (System) by ${actor}`;

    let endedCount = 0;
    const affectedRentals = new Set();

    if (dSheet && dSheet.getLastRow() > 1) {
      const dRows = dSheet.getDataRange().getValues();
      for (let i = 1; i < dRows.length; i++) {
        if (
          String(dRows[i][9] || '')
            .trim()
            .toLowerCase() === 'dispatched'
        ) {
          const row = i + 1;
          const battOut = dRows[i][8] !== '' && dRows[i][8] !== undefined && dRows[i][8] !== null ? dRows[i][8] : 0;
          const eKeyOut =
            String(dRows[i][16] || '')
              .trim()
              .toLowerCase() === 'yes'
              ? 'Yes'
              : 'No';
          const rId = String(dRows[i][4] || '').trim();
          if (rId) affectedRentals.add(rId.toLowerCase());

          dSheet.getRange(row, 10).setValue('Completed');
          dSheet.getRange(row, 12).setValue(now);
          dSheet.getRange(row, 18).setValue(battOut);
          dSheet.getRange(row, 19).setValue(eKeyOut);
          dSheet.getRange(row, 21).setValue(noteText);
          dSheet.getRange(row, 33).setValue('Tools: Yes | Clean: Yes');
          endedCount++;
        }
      }
    }

    let vehiclesReset = 0;
    if (vSheet && vSheet.getLastRow() > 1) {
      const vRows = vSheet.getDataRange().getValues();
      for (let j = 1; j < vRows.length; j++) {
        const rId = String(vRows[j][1] || '').trim();
        const isDispatched =
          String(vRows[j][9] || '')
            .trim()
            .toLowerCase() === 'dispatched';
        if (isDispatched || (rId && affectedRentals.has(rId.toLowerCase()))) {
          const row = j + 1;
          if (isDispatched) {
            vSheet.getRange(row, 10).setValue('Warehouse (Ready)');
            vehiclesReset++;
          }
          vSheet.getRange(row, 13).clearContent();
          vSheet.getRange(row, 14).clearContent();
          vSheet.getRange(row, 34).clearContent();
          vSheet.getRange(row, 17).setValue(actor);
          vSheet.getRange(row, 18).setValue(now);
          if (rId && typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, rId);
        }
      }
    }

    SpreadsheetApp.flush();
    if (typeof logAudit === 'function') {
      logAudit(
        'END_ALL_SHIFTS',
        'Deployment',
        'Bulk',
        `By: ${actor} | Ended Shifts: ${endedCount} | Vehicles Reset: ${vehiclesReset}`
      );
    }
    return { success: true, endedCount, vehiclesReset };
  } catch (err) {
    throw new Error(err.message || 'End all shifts failed.');
  } finally {
    lock.releaseLock();
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    processDispatchCheckout,
    endShift,
    endAllActiveShifts,
    updateDeploymentRecord,
    queryShiftHistory,
    deleteDeploymentPermanent,
    recoverDeletedShift
  };
}
