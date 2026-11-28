/**
 * @fileoverview Web App Router & Dashboard State Compiler
 */

function doGet(e) {
  return HtmlService.createTemplateFromFile('Dashboard_App')
    .evaluate()
    .setTitle('VEO Dispatch')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}


function getDashboardState() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    
    // schema update check
    if (typeof ensureSchemaUpToDate_ === 'function') ensureSchemaUpToDate_();

    const tz = Session.getScriptTimeZone();
    const vSheet = ss.getSheetByName('Vehicles');
    const tSheet = ss.getSheetByName('Tech_Profiles');
    const iSheet = ss.getSheetByName('Incidents_Service');
    const dSheet = ss.getSheetByName('Deployments');
    const cSheet = ss.getSheetByName('_Config');
    
    const zones = [];
    const issueCategories = [];
    const rentalAgencies = [];
    const vehicleTypes = [];
    const dispatchFocusOptions = [];
    const shiftOptions = [];
    const vehicleStatusOptions = [];
    const dispatchers = [];
    const roleOptions = [];
    const configMap = {};

    if (cSheet && cSheet.getLastRow() > 1) {
      const cData = cSheet.getDataRange().getValues();
      const headers = cData[0].map(h => String(h || '').trim().toLowerCase());

      const findCol = (patterns, fallbackIdx) => {
        const idx = headers.findIndex(h => patterns.some(p => h.includes(p)));
        return idx > -1 ? idx : fallbackIdx;
      };

      const colShift  = findCol(['shift option'], 3);                    // Col D
      const colZone   = findCol(['zone'], 4);                            // Col E
      const colIssue  = findCol(['oos reason', 'issue cat'], 5);         // Col F
      const colVStat  = findCol(['vehicle status'], 6);                  // Col G
      const colFocus  = findCol(['dispatch focus', 'shift focus'], 7);   // Col H
      const colAgency = findCol(['rental agenc', 'owner', 'agency'], 8); // Col I
      const colVType  = findCol(['vehicle type'], 10);                   // Col K
      const colDisp   = findCol(['dispatcher', 'manager'], 11);          // Col L
      const colRole   = findCol(['role'], 12);                           // Col M

      const pushUnique = (arr, val) => {
        const clean = String(val || '').trim();
        if (clean && !arr.some(x => x.toLowerCase() === clean.toLowerCase())) {
          arr.push(clean);
        }
      };

      let normalZones = [];
      let ozGroups = [];

      for (let i = 1; i < cData.length; i++) {
        const row = cData[i];
        const cfgKey = String(row[0] || '').trim();
        if (cfgKey) configMap[cfgKey] = row[1];

        if (colShift  < row.length) pushUnique(shiftOptions, row[colShift]);
        if (colIssue  < row.length) pushUnique(issueCategories, row[colIssue]);
        if (colVStat  < row.length) pushUnique(vehicleStatusOptions, row[colVStat]);
        if (colFocus  < row.length) pushUnique(dispatchFocusOptions, row[colFocus]);
        if (colAgency < row.length) pushUnique(rentalAgencies, row[colAgency]);
        if (colVType  < row.length) pushUnique(vehicleTypes, row[colVType]);
        if (colRole   < row.length) pushUnique(roleOptions, row[colRole]);
        if (colDisp < row.length) {
          const rawDisp = String(row[colDisp] || '').trim();
          if (rawDisp) {
            const parts = rawDisp.split('|').map(p => p.trim());
            const dName = parts[0] || '';
            const dTitle = parts[1] || '';
            if (dName && !dispatchers.some(d => d.name.toLowerCase() === dName.toLowerCase())) {
              dispatchers.push({
                name: dName,
                title: dTitle,
                label: dTitle ? `${dName} (${dTitle})` : dName
              });
            }
          }
        }
        if (colZone < row.length) {
          const z = String(row[colZone] || '').trim();
          if (z && z.toLowerCase() !== 'all zones') {
            if (/\bOZ\b/i.test(z) || z.toUpperCase().includes('OZ GROUP')) {
              pushUnique(ozGroups, z);
            } else {
              pushUnique(normalZones, z);
            }
          }
        }
      }

      const natSort = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
      normalZones.sort(natSort);
      ozGroups.sort(natSort);
      zones.push('All Zones', ...normalZones, ...ozGroups);
    }

    const cfgStr = (k, def = '') => {
      const v = configMap[k];
      return (v !== undefined && v !== null && String(v).trim() !== '') ? String(v).trim() : def;
    };

    const cfgTime = (k, def) => {
      const v = configMap[k];
      if (v instanceof Date) return Utilities.formatDate(v, tz, 'HH:mm');
      const s = String(v !== undefined && v !== null ? v : '').trim();
      return s || def;
    };

    const cfgNum = (k, def) => {
      const n = parseFloat(configMap[k]);
      return isNaN(n) ? def : n;
    };

    const rawBattMatch = cfgStr('Require_Battery_Match', 'false').toLowerCase();

    // Check if active user has Sheet edit authorization (works on Google Workspace)
    let canEditSettings = false;
    let activeUserEmail = '';
    try {
      activeUserEmail = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
      if (activeUserEmail) {
        const ownerEmail = String(ss.getOwner()?.getEmail() || '').trim().toLowerCase();
        const editorEmails = (ss.getEditors() || []).map(u => String(u.getEmail() || '').trim().toLowerCase());
        canEditSettings = (activeUserEmail === ownerEmail) || editorEmails.includes(activeUserEmail);
      }
    } catch (e) {
      canEditSettings = false;
    }

    const config = {
      marketId: cfgStr('Market_ID', 'MKT-01'),
      marketName: cfgStr('Market_Name', 'VEO Dispatch'),
      timezone: cfgStr('Timezone', tz),
      requireBatteryMatch: rawBattMatch === 'true' || rawBattMatch === 'yes',
      shifts: [
        { name: cfgStr('Shift_1_Name', 'First Shift'),  start: cfgTime('Shift_1_Start', '05:00'), end: cfgTime('Shift_1_End', '13:30') },
        { name: cfgStr('Shift_2_Name', 'Second Shift'), start: cfgTime('Shift_2_Start', '13:30'), end: cfgTime('Shift_2_End', '22:00') },
        { name: cfgStr('Shift_3_Name', 'Third Shift'),  start: cfgTime('Shift_3_Start', '22:00'), end: cfgTime('Shift_3_End', '05:00') }
      ],
      health: {
        defaultWeight: cfgNum('Health_Default_Weight', 10),
        greenMin: cfgNum('Health_Green_Min', 80),
        yellowMin: cfgNum('Health_Yellow_Min', 60)
      },
      notifications: {
        serviceMode: cfgStr('Notify_Service_Mode', 'Off'),
        serviceEmails: cfgStr('Notify_Service_Emails', ''),
        fleetMode: cfgStr('Notify_Fleet_Mode', 'Off'),
        fleetEmails: cfgStr('Notify_Fleet_Emails', ''),
        accidentMode: cfgStr('Notify_Accident_Mode', 'Off'),
        accidentEmails: cfgStr('Notify_Accident_Emails', ''),
        digestHour: cfgNum('Notify_Digest_Hour', 7)
      },
      hasAdminPin: cfgStr('Settings_Admin_PIN', '') !== '',
      canEditSettings: canEditSettings
    };

    // 2. Fetch Vehicles
    const vehicles = [];
    if (vSheet && vSheet.getLastRow() > 1) {
      const vData = vSheet.getDataRange().getValues();
      const vLinkRichText = vSheet.getRange(1, 9, vData.length, 1).getRichTextValues();
      const vLinkFormulas = vSheet.getRange(1, 9, vData.length, 1).getFormulas();

      for (let i = 1; i < vData.length; i++) {
        const r = vData[i];
        while (r.length < 25) r.push(''); 
        if (!r[0] && !r[1]) continue;

        let rawLink = '';
        const rt = vLinkRichText[i][0];
        if (rt) {
          rawLink = rt.getLinkUrl() || '';
          if (!rawLink) {
            const linkedRun = rt.getRuns().find(run => run.getLinkUrl());
            if (linkedRun) rawLink = linkedRun.getLinkUrl();
          }
        }
        if (!rawLink && vLinkFormulas[i][0]) {
          const match = vLinkFormulas[i][0].match(/HYPERLINK\(\s*"([^"]+)"/i);
          if (match) rawLink = match[1];
        }
        if (!rawLink) {
          rawLink = String(r[8] || '').trim();
        }
        if (!rawLink) {
          rawLink = 'https://cloud.samsara.com/';
        } else if (!/^https?:\/\//i.test(rawLink)) {
          rawLink = 'https://' + rawLink;
        }
        
        vehicles.push({
          cleanName: String(r[0] || '').trim(),
          rentalId: String(r[1] || '').trim(),
          agency: String(r[2] || ''),
          makeModel: String(r[3] || ''),
          vin: String(r[4] || ''),
          plate: String(r[5] || ''),
          plateExpDate: (r[6] instanceof Date) ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd') : String(r[6] || '—'),
          samsaraSerial: String(r[7] || '').trim(),
          samsaraLink: rawLink,
          status: String(r[9] || 'Warehouse (Ready)').trim(),
          pickupDate: (r[10] instanceof Date) ? Utilities.formatDate(r[10], tz, 'yyyy-MM-dd') : String(r[10] || '—'),
          serviceNum: String(r[11] || ''),
          zone: String(r[12] || '—'),
          driver: String(r[13] || '—'),
          lastService: (r[14] instanceof Date) ? Utilities.formatDate(r[14], tz, 'yyyy-MM-dd') : '—',
          notes: String(r[15] || ''),
          addons: String(r[18] || ''),
          coast: String(r[19] || 'No'),
          type: String(r[20] || 'Cargo Van').trim(),
          lastOil: (r[21] instanceof Date) ? Utilities.formatDate(r[21], tz, 'yyyy-MM-dd') : String(r[21] || 'N/A'),
          lastOilMiles: String(r[22] || 'N/A'),
          lastTires: (r[23] instanceof Date) ? Utilities.formatDate(r[23], tz, 'yyyy-MM-dd') : String(r[23] || 'N/A'),
          retiredNotes: String(r[24] || '').trim(),
          safeToDrive: 'false'
        });
      }
    }

    // 3. Fetch Today's Attendance Log (Auto-resets tomorrow)
    const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const todayAttendanceMap = {};
    const aSheet = ss.getSheetByName('Attendance_Log');
    if (aSheet && aSheet.getLastRow() > 1) {
      const aData = aSheet.getDataRange().getValues();
      for (let i = 1; i < aData.length; i++) {
        const r = aData[i];
        if (!r[0] || !r[2]) continue;
        const rDate = (r[0] instanceof Date) ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd') : String(r[0]).split(' ')[0];
        if (rDate === todayStr) {
          const tName = String(r[2]).trim().toLowerCase();
          const st = String(r[4] || '').trim();
          if (st === 'Reverted / Present') {
            delete todayAttendanceMap[tName];
          } else {
            todayAttendanceMap[tName] = {
              status: st,
              shift: String(r[3] || '').trim(),
              notes: String(r[5] || '').trim()
            };
          }
        }
      }
    }

    // 3b. Fetch Tech Profiles (19 Columns for JSON Staging)
    const techs = [];
    if (tSheet && tSheet.getLastRow() > 1) {
      const tRows = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, 19).getValues();
      tRows.forEach(r => {
        if (!r[0]) return;
        
        let rawStart = r[3];
        let rawEnd = r[4];
        if (rawStart instanceof Date) rawStart = Utilities.formatDate(rawStart, tz, 'HH:mm');
        if (rawEnd instanceof Date) rawEnd = Utilities.formatDate(rawEnd, tz, 'HH:mm');

        const nameClean = String(r[0]).trim();
        const attToday = todayAttendanceMap[nameClean.toLowerCase()] || null;

        let stagedInfo = null;
        let rawStaged = String(r[18] || '').trim();
        if (rawStaged) {
            if (rawStaged.startsWith('{')) {
                try {
                    stagedInfo = JSON.parse(rawStaged);
                    // Sync with today's attendance if they were marked absent outside the bullpen
                    if (attToday && stagedInfo.status === 'Active') {
                        stagedInfo.status = attToday.status;
                    }
                } catch(e) {
                    stagedInfo = { status: attToday ? attToday.status : 'Active', shift: '', zone: '' }; 
                }
            } else {
                stagedInfo = { status: attToday ? attToday.status : 'Active', shift: '', zone: '' };
            }
        }

        techs.push({
          name: nameClean,
          phone: String(r[1] || '').trim(),
          shift: String(r[2] || '').trim(),
          start: String(rawStart || '').trim(),
          end: String(rawEnd || '').trim(),
          workDays: String(r[5] || '').trim(),
          passedTest: (String(r[6] || '').trim().toLowerCase() === 'yes'),
          goFast: (String(r[7] || '').trim().toLowerCase() === 'yes'),
          restricted: (String(r[8] || '').trim().toLowerCase() === 'yes'),
          status: String(r[9] || 'Available').trim(),
          notes: String(r[10] || '').trim(),
          hrStatus: String(r[11] || 'Active').trim(),
          coastEnrolled: (String(r[12] || '').trim().toLowerCase() === 'yes'),
          evgo: (String(r[13] || '').trim().toLowerCase() === 'yes'),
          trainer: (String(r[14] || '').trim().toLowerCase() === 'yes'),
          samsaraViolation: (String(r[15] || '').trim().toLowerCase() === 'yes'),
          flagged: String(r[16] || '').trim(),
          needsTraining: (String(r[17] || '').trim().toLowerCase() === 'yes'),
          stagedInfo: stagedInfo,
          todayAttendance: attToday
        });
      });
    }

    // 4. Fetch Deployments
    const deployments = [];
    if (dSheet && dSheet.getLastRow() > 1) {
      const dData = dSheet.getDataRange().getValues();
      const startRow = Math.max(1, dData.length - 200); 
      

      for (let i = startRow; i < dData.length; i++) {
        const r = dData[i];
        while (r.length < 33) r.push(''); 
        if (!r[0]) continue;
        
        let depDate = (r[1] instanceof Date) ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1] || '').split(' ')[0];
        let timeOut = (r[10] instanceof Date) ? Utilities.formatDate(r[10], tz, 'hh:mm a') : String(r[10] || '—');
        let timeIn = (r[11] instanceof Date) ? Utilities.formatDate(r[11], tz, 'hh:mm a') : String(r[11] || '');
        
        deployments.push({
          id: String(r[0] || ''), 
          date: depDate, 
          shift: String(r[2] || '').trim(), 
          vehicle: String(r[3] || ''), 
          rentalId: String(r[4] || ''), 
          tech: String(r[5] || ''), 
          zone: String(r[6] || ''), 
          goals: String(r[7] || ''),
          battery: String(r[8] || ''), 
          status: String(r[9] || 'Dispatched'), 
          departureTime: timeOut, 
          returnTime: timeIn,
          coDriver: String(r[14] || ''), 
          isTraining: String(r[15] || '') === 'Yes',
          eKey: String(r[16] || ''),
          dispatchNotes: String(r[19] || ''),
          targets: {
            dm: String(r[21] || '').trim(),
            er: String(r[22] || '').trim(),
            ib: String(r[23] || '').trim(),
            id: String(r[24] || '').trim(),
            lb: String(r[25] || '').trim(),
            of: String(r[26] || '').trim(),
            rt: String(r[27] || '').trim(),
            tk: String(r[28] || '').trim()
          },
          role: String(r[29] || 'Technician').trim(),
          dispatchedBy: String(r[30] || '').trim(),
          changeLog: String(r[31] || '').trim(),
          endShiftChecklist: String(r[32] || '').trim()
        });
      }
    }

    // 5. Fetch Incidents
    const incidents = [];
    if (iSheet && iSheet.getLastRow() > 1) {
      const iData = iSheet.getDataRange().getValues();
        for (let i = 1; i < iData.length; i++) {
        const r = iData[i];
        while (r.length < 16) r.push('');
        if (!r[0]) continue;
        
        const rawWeight = parseFloat(r[14]);
        incidents.push({
          id: String(r[0] || ''), 
          dateReported: (r[1] instanceof Date) ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]),
          vehicle: String(r[2] || ''), 
          rentalId: String(r[3] || ''), 
          category: String(r[4] || ''), 
          issue: String(r[5] || ''),
          desc: String(r[5] || ''), 
          impact: String(r[7] || ''), 
          resolution: String(r[8] || ''), 
          dateResolved: (r[9] instanceof Date) ? Utilities.formatDate(r[9], tz, 'yyyy-MM-dd') : String(r[9]),
          severity: String(r[13] || 'Minor'),
          impactWeight: isNaN(rawWeight) ? config.health.defaultWeight : rawWeight,
          progressNotes: String(r[15] || '').trim()
        });
      }
    }
    

  // 6. Fetch Restriction History
    const restrictions = [];
    const rSheet = ss.getSheetByName('Restriction_Log');
    if (rSheet && rSheet.getLastRow() > 1) {
      const rData = rSheet.getDataRange().getValues();
      for (let i = 1; i < rData.length; i++) {
        const r = rData[i];
        while (r.length < 9) r.push('');
        if (!r[0]) continue;

        restrictions.push({
          id: String(r[0] || '').trim(),
          techName: String(r[1] || '').trim(),
          status: String(r[2] || 'Active').trim(),
          dateRestricted: (r[3] instanceof Date) ? Utilities.formatDate(r[3], tz, 'yyyy-MM-dd hh:mm a') : String(r[3] || ''),
          reason: String(r[4] || '').trim(),
          restrictedBy: String(r[5] || '').trim(),
          dateLifted: (r[6] instanceof Date) ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd hh:mm a') : String(r[6] || ''),
          liftNote: String(r[7] || '').trim(),
          liftedBy: String(r[8] || '').trim()
        });
      }
    }


  // 7. Fetch Accidents Log
    const accidents = [];
    const accSheet = ss.getSheetByName('Accidents_Log');
    if (accSheet && accSheet.getLastRow() > 1) {
      const accData = accSheet.getDataRange().getValues();
      for (let i = 1; i < accData.length; i++) {
        const r = accData[i];
        while (r.length < 12) r.push('');
        if (!r[0]) continue;

        accidents.push({
          id: String(r[0] || '').trim(),
          dateReported: (r[1] instanceof Date) ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1] || ''),
          vehicle: String(r[2] || '').trim(),
          rentalId: String(r[3] || '').trim(),
          driver: String(r[4] || '').trim(),
          reportFiled: String(r[5] || 'No').trim(),
          reportNumber: String(r[6] || '').trim(),
          damageLocation: String(r[7] || '').trim(),
          description: String(r[8] || '').trim(),
          serviceTicketId: String(r[9] || '').trim(),
          loggedBy: String(r[10] || '').trim()
        });
      }
    }

    vehicles.forEach(v => {
      if (v.status === 'Out of Service') {
        v.safeToDrive = 'false';
      } else {
        const openInc = incidents.find(i => i.rentalId === v.rentalId && !i.dateResolved);
        if (openInc && openInc.severity !== 'OOS') v.safeToDrive = 'true';
      }
    });

    if (typeof ensureDailyDigestTrigger_ === 'function') ensureDailyDigestTrigger_();
    
    return JSON.stringify({ 
        stateVersion: getStateVersion(),
        vehicles, techs, incidents, accidents, deployments, zones, 
        issueCategories, rentalAgencies, vehicleTypes,
        dispatchFocusOptions, shiftOptions, vehicleStatusOptions,
        roleOptions, dispatchers, config, restrictions 
    });
  } catch (err) {
    throw new Error("Backend Crash: " + err.message);
  }
}

/**
 * Bumps the global state version so other open tabs know to refresh.
 */
function bumpStateVersion_() {
  const ver = String(Date.now());
  try {
    CacheService.getScriptCache().put('VEO_STATE_VERSION', ver, 21600);
    PropertiesService.getScriptProperties().setProperty('VEO_STATE_VERSION', ver);
  } catch (e) {}
  return ver;
}

/**
 * Ultra-fast endpoint polled by open tabs every 15s (zero Sheet reads).
 */
function getStateVersion() {
  const cached = CacheService.getScriptCache().get('VEO_STATE_VERSION');
  if (cached) return cached;
  const prop = PropertiesService.getScriptProperties().getProperty('VEO_STATE_VERSION');
  return prop || bumpStateVersion_();
}

function logAudit(actionType, entity, recordId, details) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let auditSheet = ss.getSheetByName('Audit_Log');
    if (!auditSheet) {
      auditSheet = ss.insertSheet('Audit_Log');
      auditSheet.appendRow(['Log ID', 'Timestamp', 'User Email', 'Action Type', 'Target Entity', 'Record ID', 'Details / Change Delta']);
    }

    const logId = 'LOG-' + Utilities.getUuid().substring(0, 8).toUpperCase();
    const timestamp = new Date();
    const userEmail = Session.getActiveUser().getEmail() || 'local-user';
    const detailString = typeof details === 'object' ? JSON.stringify(details) : String(details);

    auditSheet.appendRow([
      logId, timestamp, userEmail, actionType, entity, recordId || 'N/A', detailString
    ]);
    bumpStateVersion_();
  } catch (err) {
    Logger.log('Audit logger failure: ' + err.toString());
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = { doGet, getDashboardState, bumpStateVersion_, getStateVersion, logAudit, include };
}