/**
 * @fileoverview Fleet Analytics, Utilization, MTTR, PM Compliance & HQ Rollup Engine
 *
 * Provides standardized, versioned fleet metrics for:
 *  - Local Fleet Command View & 4 Runnable Fleet Reports
 *  - Multi-Market "VEO Command HQ" Rollups (via getMarketFleetMetrics / _HQ_Snapshot)
 */

const HQ_CONTRACT_VERSION = '1.0';

/**
 * Parses a Date object or YYYY-MM-DD / date string into a valid Date (or null).
 */
function parseAnalyticsDate_(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  if (!s || s === 'N/A' || s === 'â€”') return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (isoMatch) {
    return new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0));
  }
  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Computes PM status ('OK' | 'Due Soon' | 'Overdue' | 'Not Logged' | 'N/A')
 * and nextDueDate (YYYY-MM-DD) for a single maintenance item.
 */
function evaluatePmItem_(lastDateVal, intervalDays, warnLeadDays, nowMs, tz) {
  const lastDate = parseAnalyticsDate_(lastDateVal);
  if (!lastDate) {
    return { lastDate: 'N/A', nextDue: 'â€”', daysLeft: null, status: 'Not Logged' };
  }
  const dueMs = lastDate.getTime() + intervalDays * 86400000;
  const daysLeft = Math.ceil((dueMs - nowMs) / 86400000);
  const lastStr = Utilities.formatDate(lastDate, tz, 'yyyy-MM-dd');
  const nextStr = Utilities.formatDate(new Date(dueMs), tz, 'yyyy-MM-dd');

  let status = 'OK';
  if (daysLeft < 0) status = 'Overdue';
  else if (daysLeft <= warnLeadDays) status = 'Due Soon';

  return { lastDate: lastStr, nextDue: nextStr, daysLeft: daysLeft, status: status };
}

/**
 * Reads _Config market metadata, health weights, and PM interval defaults.
 */
function getAnalyticsConfig_(ss, tz) {
  const map = {};
  const cSheet = ss.getSheetByName('_Config');
  if (cSheet && cSheet.getLastRow() > 1) {
    const rows = cSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const k = String(rows[i][0] || '').trim();
      if (k) map[k] = rows[i][1];
    }
  }
  const str = (k, def) => {
    const v = map[k];
    return v !== undefined && v !== null && String(v).trim() !== '' ? String(v).trim() : def;
  };
  const num = (k, def) => {
    const n = parseFloat(map[k]);
    return isNaN(n) ? def : n;
  };
  const enabledShiftCount =
    [str('Shift_1_Enabled', 'TRUE'), str('Shift_2_Enabled', 'TRUE'), str('Shift_3_Enabled', 'TRUE')].filter(
      (v) => v.toLowerCase() !== 'false'
    ).length || 1;

  const rawTargetShifts = str('Util_Target_Shifts_Per_Day', 'auto').toLowerCase();
  const parsedTargetShifts = parseFloat(rawTargetShifts);
  const targetShiftsPerDay =
    rawTargetShifts === 'auto' || isNaN(parsedTargetShifts) || parsedTargetShifts <= 0
      ? enabledShiftCount
      : parsedTargetShifts;

  const rawMode = str('Util_Mode', 'daily').toLowerCase();
  const validModes = ['daily', 'shift_slots', 'hours'];
  const utilMode = validModes.includes(rawMode) ? rawMode : 'daily';

  const marketBaseD = parseAnalyticsDate_(map['Util_Baseline_Date']);
  const marketBaselineDate = marketBaseD ? Utilities.formatDate(marketBaseD, tz, 'yyyy-MM-dd') : '';

  return {
    marketId: str('Market_ID', 'MKT-01'),
    marketName: str('Market_Name', 'VEO Dispatch'),
    timezone: str('Timezone', tz),
    defaultWeight: num('Health_Default_Weight', 10),
    greenMin: num('Health_Green_Min', 80),
    yellowMin: num('Health_Yellow_Min', 60),
    utilization: {
      mode: utilMode,
      targetShiftsPerDay: targetShiftsPerDay,
      targetHoursPerDay: Math.max(1, num('Util_Target_Hours_Per_Day', 16)),
      idleThresholdPct: Math.max(0, Math.min(100, num('Util_Idle_Threshold_Pct', 30))),
      marketBaselineDate: marketBaselineDate
    },
    pm: {
      oilDays: num('PM_Oil_Days', 90),
      oilMiles: num('PM_Oil_Miles', 5000),
      tireRotIceDays: num('PM_TireRot_ICE_Days', 90),
      tireRotEvDays: num('PM_TireRot_EV_Days', 60),
      cleanDays: num('PM_Clean_Days', 14),
      warnLeadDays: num('PM_Warn_Lead_Days', 7)
    }
  };
}

/**
 * Resolves the analytics date window from options ({ windowDays, startDate, endDate }).
 */
function resolveAnalyticsWindow_(options, tz) {
  const opts = options || {};
  const now = new Date();
  let endD = parseAnalyticsDate_(opts.endDate) || now;
  let startD = parseAnalyticsDate_(opts.startDate);
  let windowDays = parseInt(opts.windowDays, 10);

  if (startD) {
    if (startD.getTime() > endD.getTime()) {
      const tmp = startD;
      startD = endD;
      endD = tmp;
    }
    windowDays = Math.max(1, Math.round((endD.getTime() - startD.getTime()) / 86400000) + 1);
  } else {
    windowDays = !isNaN(windowDays) && windowDays > 0 ? windowDays : 30;
    startD = new Date(endD.getTime() - (windowDays - 1) * 86400000);
  }

  return {
    windowDays: windowDays,
    startStr: Utilities.formatDate(startD, tz, 'yyyy-MM-dd'),
    endStr: Utilities.formatDate(endD, tz, 'yyyy-MM-dd'),
    startMs: startD.getTime(),
    endMs: endD.getTime()
  };
}

/**
 * Builds the standardized, versioned Fleet Metrics payload for a market.
 * Used by the local Fleet Command View, all 4 Fleet Reports, and VEO Command HQ rollups.
 *
 * @param {Object=} options { windowDays: 30, startDate: 'YYYY-MM-DD', endDate: 'YYYY-MM-DD', includeRetired: false }
 * @returns {Object} Versioned market fleet metrics contract
 */
function getMarketFleetMetrics(options) {
  try {
    const opts = options || {};
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = Session.getScriptTimeZone();
    const cfg = getAnalyticsConfig_(ss, tz);
    const win = resolveAnalyticsWindow_(opts, tz);
    const now = new Date();
    const nowMs = now.getTime();
    const ninetyDaysAgoMs = nowMs - 90 * 86400000;
    const includeRetired = !!opts.includeRetired;
    const validModes = ['daily', 'shift_slots', 'hours'];
    const reqMode = String(opts.utilMode || '')
      .trim()
      .toLowerCase();
    const utilMode = validModes.includes(reqMode) ? reqMode : cfg.utilization.mode;
    const respectBaselines = opts.respectBaselines !== false;
    const marketBaseStr = respectBaselines ? cfg.utilization.marketBaselineDate : '';

    // 1. Load Vehicles
    const vSheet = ss.getSheetByName('Vehicles');
    const vehiclesMap = {};
    const vehiclesList = [];

    if (vSheet && vSheet.getLastRow() > 1) {
      const vData = vSheet.getDataRange().getValues();
      for (let i = 1; i < vData.length; i++) {
        const r = vData[i];
        while (r.length < 33) r.push('');
        const rentalId = String(r[1] || '').trim();
        const cleanName = String(r[0] || '').trim();
        if (!rentalId && !cleanName) continue;

        const status = String(r[9] || 'Warehouse (Ready)').trim();
        const powertrain = String(r[25] || 'ICE').trim();
        const ownershipType = String(r[26] || 'Rental').trim();
        const plateExpD = parseAnalyticsDate_(r[6]);
        const contractEndD = parseAnalyticsDate_(r[27]);
        const plateDaysLeft = plateExpD ? Math.ceil((plateExpD.getTime() - nowMs) / 86400000) : null;
        const contractDaysLeft = contractEndD ? Math.ceil((contractEndD.getTime() - nowMs) / 86400000) : null;

        const isEv = powertrain.toUpperCase() === 'EV';
        const oilPm = isEv
          ? { lastDate: 'N/A', nextDue: 'N/A', daysLeft: null, status: 'N/A' }
          : evaluatePmItem_(r[21], cfg.pm.oilDays, cfg.pm.warnLeadDays, nowMs, tz);
        const rotInterval = isEv ? cfg.pm.tireRotEvDays : cfg.pm.tireRotIceDays;
        const tireRotPm = evaluatePmItem_(r[29], rotInterval, cfg.pm.warnLeadDays, nowMs, tz);
        const cleanPm = evaluatePmItem_(r[30], cfg.pm.cleanDays, cfg.pm.warnLeadDays, nowMs, tz);

        const pmStatuses = [oilPm.status, tireRotPm.status, cleanPm.status].filter((s) => s !== 'N/A');
        let overallPm = 'OK';
        if (pmStatuses.includes('Overdue')) overallPm = 'Overdue';
        else if (pmStatuses.includes('Due Soon')) overallPm = 'Due Soon';
        else if (pmStatuses.every((s) => s === 'Not Logged')) overallPm = 'Not Logged';

        const vObj = {
          rentalId: rentalId,
          cleanName: cleanName || rentalId,
          agency: String(r[2] || '').trim() || 'Unassigned',
          makeModel: String(r[3] || '').trim(),
          vin: String(r[4] || '').trim(),
          plate: String(r[5] || '').trim(),
          plateExpDate: plateExpD ? Utilities.formatDate(plateExpD, tz, 'yyyy-MM-dd') : 'â€”',
          plateDaysLeft: plateDaysLeft,
          plateExpiringSoon: plateDaysLeft !== null && plateDaysLeft <= 30,
          samsaraActive: String(r[7] || '').trim() !== '',
          coastEnrolled:
            String(r[19] || '')
              .trim()
              .toLowerCase() === 'yes',
          type: String(r[20] || 'Cargo Van').trim(),
          status: status,
          driver: String(r[13] || 'â€”').trim(),
          zone: String(r[12] || 'â€”').trim(),
          powertrain: powertrain,
          ownershipType: ownershipType,
          contractEndDate: contractEndD ? Utilities.formatDate(contractEndD, tz, 'yyyy-MM-dd') : 'â€”',
          contractDaysLeft: contractDaysLeft,
          contractExpiringSoon: contractDaysLeft !== null && contractDaysLeft <= 30,
          odometer: String(r[28] !== undefined && r[28] !== null ? r[28] : '').trim(),
          lastTires: parseAnalyticsDate_(r[23])
            ? Utilities.formatDate(parseAnalyticsDate_(r[23]), tz, 'yyyy-MM-dd')
            : 'N/A',
          lastCleanedBy: String(r[31] || '').trim(),
          pm: {
            oil: oilPm,
            tireRotation: tireRotPm,
            cleaning: cleanPm,
            overall: overallPm
          },
          // Utilization baseline & window clamping (Schema v7)
          utilBaselineDate: (() => {
            const vd = parseAnalyticsDate_(r[32]);
            return vd ? Utilities.formatDate(vd, tz, 'yyyy-MM-dd') : '';
          })(),
          effectiveStartStr: win.startStr,
          effectiveDays: win.windowDays,
          baselineApplied: false,

          // Populated from Deployments & Incidents below
          shiftsCount: 0,
          activeDaysSet: {},
          activeDays: 0,
          idleDays: win.windowDays,
          utilizationPct: 0,
          utilMode: utilMode,
          totalHoursOut: 0,
          batteriesMoved: 0,
          idleRentalFlag: false,
          openTickets: 0,
          closedTickets: 0,
          tickets90d: 0,
          lemonFlag: false,
          downtimeDays: 0,
          mttrDays: null,
          _mttrSamples: [],
          healthScore: status === 'Out of Service' ? 0 : 100
        };

        if (respectBaselines) {
          let effStart = win.startStr;
          if (marketBaseStr && marketBaseStr > effStart) effStart = marketBaseStr;
          if (vObj.utilBaselineDate && vObj.utilBaselineDate > effStart) effStart = vObj.utilBaselineDate;
          if (effStart > win.endStr) effStart = win.endStr;
          if (effStart > win.startStr) {
            vObj.effectiveStartStr = effStart;
            const effStartD = parseAnalyticsDate_(effStart);
            const winEndD = parseAnalyticsDate_(win.endStr);
            vObj.effectiveDays =
              effStartD && winEndD
                ? Math.max(1, Math.round((winEndD.getTime() - effStartD.getTime()) / 86400000) + 1)
                : win.windowDays;
            vObj.idleDays = vObj.effectiveDays;
            vObj.baselineApplied = true;
          }
        }

        if (rentalId) vehiclesMap[rentalId.toLowerCase()] = vObj;
        vehiclesList.push(vObj);
      }
    }

    // 2. Aggregate Deployments within Window
    const dSheet = ss.getSheetByName('Deployments');
    if (dSheet && dSheet.getLastRow() > 1) {
      const dData = dSheet.getDataRange().getValues();
      for (let i = 1; i < dData.length; i++) {
        const r = dData[i];
        if (!r[0]) continue;
        const rId = String(r[4] || '')
          .trim()
          .toLowerCase();
        const vObj = vehiclesMap[rId];
        if (!vObj) continue;

        const depDate = parseAnalyticsDate_(r[1]);
        if (!depDate) continue;
        const depStr = Utilities.formatDate(depDate, tz, 'yyyy-MM-dd');
        if (depStr < vObj.effectiveStartStr || depStr > win.endStr) continue;

        vObj.shiftsCount += 1;
        vObj.activeDaysSet[depStr] = true;

        const battOut = parseFloat(r[8]);
        if (!isNaN(battOut) && battOut > 0) vObj.batteriesMoved += battOut;

        // Calculate shift duration (default 8h if active or timestamps missing)
        const tOut = r[10] instanceof Date ? r[10] : null;
        const tIn = r[11] instanceof Date ? r[11] : null;
        if (tOut && tIn && tIn.getTime() >= tOut.getTime()) {
          vObj.totalHoursOut += (tIn.getTime() - tOut.getTime()) / 3600000;
        } else if (tOut) {
          const hrs = Math.min(12, Math.max(0.5, (nowMs - tOut.getTime()) / 3600000));
          vObj.totalHoursOut += hrs;
        } else {
          vObj.totalHoursOut += 8;
        }
      }
    }

    // 3. Aggregate Incidents, Health, Downtime & MTTR
    const agencyMttr = {};
    const iSheet = ss.getSheetByName('Incidents_Service');
    if (iSheet && iSheet.getLastRow() > 1) {
      const iData = iSheet.getDataRange().getValues();
      for (let i = 1; i < iData.length; i++) {
        const r = iData[i];
        if (!r[0]) continue;
        const rId = String(r[3] || '')
          .trim()
          .toLowerCase();
        const vObj = vehiclesMap[rId];
        if (!vObj) continue;

        const reportedD = parseAnalyticsDate_(r[1]);
        const resolvedD = parseAnalyticsDate_(r[9]);
        const isOosTicket =
          String(r[6] || '')
            .trim()
            .toUpperCase() === 'YES' ||
          String(r[13] || '')
            .trim()
            .toUpperCase() === 'OOS';
        const rawWeight = parseFloat(r[14]);
        const weight = isNaN(rawWeight) ? cfg.defaultWeight : rawWeight;

        if (!resolvedD) {
          vObj.openTickets += 1;
          if (vObj.status !== 'Out of Service') {
            vObj.healthScore = Math.max(0, vObj.healthScore - weight);
          }
        } else {
          vObj.closedTickets += 1;
        }

        if (reportedD && reportedD.getTime() >= ninetyDaysAgoMs) {
          vObj.tickets90d += 1;
        }

        // MTTR & Downtime (evaluated for tickets overlapping or reported in window / open)
        if (reportedD) {
          const repStr = Utilities.formatDate(reportedD, tz, 'yyyy-MM-dd');
          const resMs = resolvedD ? resolvedD.getTime() : nowMs;
          const durationDays = Math.max(0.1, (resMs - reportedD.getTime()) / 86400000);

          if (resolvedD && repStr >= win.startStr && repStr <= win.endStr) {
            vObj._mttrSamples.push(durationDays);
            if (!agencyMttr[vObj.agency]) agencyMttr[vObj.agency] = { totalDays: 0, count: 0 };
            agencyMttr[vObj.agency].totalDays += durationDays;
            agencyMttr[vObj.agency].count += 1;
          }

          if (isOosTicket && (!resolvedD || repStr >= win.startStr)) {
            vObj.downtimeDays += durationDays;
          }
        }
      }
    }

    // 4. Finalize Per-Vehicle Metrics & Rollup Summaries
    const byStatus = { Dispatched: 0, 'Warehouse (Ready)': 0, 'Out of Service': 0, Decommissioned: 0 };
    const byPowertrain = {};
    const byOwnership = {};
    let activeFleetCount = 0;
    let totalUtilPct = 0;
    let totalHealthScore = 0;
    let totalShifts = 0;
    let totalHoursOut = 0;
    let totalBatteries = 0;
    let totalDowntimeDays = 0;
    let allMttrDays = 0;
    let allMttrCount = 0;
    let pmTrackedVehicles = 0;
    let pmCompliantVehicles = 0;
    let pmOverdueCount = 0;
    let pmDueSoonCount = 0;
    let expiringDocsCount = 0;
    let idleRentalCount = 0;
    let lemonCount = 0;

    const normalizedVehicles = [];

    vehiclesList.forEach((v) => {
      const activeDays = Object.keys(v.activeDaysSet).length;
      const denomDays = Math.max(1, v.effectiveDays || win.windowDays);
      v.activeDays = activeDays;
      v.idleDays = Math.max(0, denomDays - activeDays);
      v.totalHoursOut = Math.round(v.totalHoursOut * 10) / 10;
      v.downtimeDays = Math.round(v.downtimeDays * 10) / 10;

      let rawUtilPct = 0;
      if (utilMode === 'shift_slots') {
        const capacityShifts = denomDays * cfg.utilization.targetShiftsPerDay;
        rawUtilPct = (v.shiftsCount / Math.max(1, capacityShifts)) * 100;
      } else if (utilMode === 'hours') {
        const capacityHours = denomDays * cfg.utilization.targetHoursPerDay;
        rawUtilPct = (v.totalHoursOut / Math.max(1, capacityHours)) * 100;
      } else {
        rawUtilPct = (activeDays / denomDays) * 100;
      }
      v.utilizationPct = Math.min(100, Math.round(rawUtilPct));
      v.lemonFlag = v.tickets90d >= 3;
      v.idleRentalFlag =
        v.status !== 'Decommissioned' &&
        v.ownershipType.toLowerCase() === 'rental' &&
        v.utilizationPct < cfg.utilization.idleThresholdPct;

      if (v._mttrSamples.length > 0) {
        const sum = v._mttrSamples.reduce((a, b) => a + b, 0);
        v.mttrDays = Math.round((sum / v._mttrSamples.length) * 10) / 10;
        allMttrDays += sum;
        allMttrCount += v._mttrSamples.length;
      }

      delete v.activeDaysSet;
      delete v._mttrSamples;

      byStatus[v.status] = (byStatus[v.status] || 0) + 1;

      if (v.status !== 'Decommissioned') {
        activeFleetCount += 1;
        totalUtilPct += v.utilizationPct;
        totalHealthScore += v.healthScore;
        totalShifts += v.shiftsCount;
        totalHoursOut += v.totalHoursOut;
        totalBatteries += v.batteriesMoved;
        totalDowntimeDays += v.downtimeDays;

        if (v.pm.overall !== 'Not Logged') {
          pmTrackedVehicles += 1;
          if (v.pm.overall === 'OK') pmCompliantVehicles += 1;
        }
        if (v.pm.overall === 'Overdue') pmOverdueCount += 1;
        if (v.pm.overall === 'Due Soon') pmDueSoonCount += 1;
        if (v.plateExpiringSoon || v.contractExpiringSoon) expiringDocsCount += 1;
        if (v.idleRentalFlag) idleRentalCount += 1;
        if (v.lemonFlag) lemonCount += 1;

        if (!byPowertrain[v.powertrain])
          byPowertrain[v.powertrain] = { count: 0, avgUtilPct: 0, _utilSum: 0, oosCount: 0 };
        byPowertrain[v.powertrain].count += 1;
        byPowertrain[v.powertrain]._utilSum += v.utilizationPct;
        if (v.status === 'Out of Service') byPowertrain[v.powertrain].oosCount += 1;

        if (!byOwnership[v.ownershipType])
          byOwnership[v.ownershipType] = { count: 0, avgUtilPct: 0, _utilSum: 0, idleCount: 0 };
        byOwnership[v.ownershipType].count += 1;
        byOwnership[v.ownershipType]._utilSum += v.utilizationPct;
        if (v.idleRentalFlag) byOwnership[v.ownershipType].idleCount += 1;
      }

      if (includeRetired || v.status !== 'Decommissioned') {
        normalizedVehicles.push(v);
      }
    });

    Object.keys(byPowertrain).forEach((k) => {
      byPowertrain[k].avgUtilPct = Math.round(byPowertrain[k]._utilSum / byPowertrain[k].count);
      delete byPowertrain[k]._utilSum;
    });
    Object.keys(byOwnership).forEach((k) => {
      byOwnership[k].avgUtilPct = Math.round(byOwnership[k]._utilSum / byOwnership[k].count);
      delete byOwnership[k]._utilSum;
    });

    const mttrByAgency = Object.keys(agencyMttr)
      .map((ag) => ({
        agency: ag,
        resolvedTickets: agencyMttr[ag].count,
        avgMttrDays: Math.round((agencyMttr[ag].totalDays / agencyMttr[ag].count) * 10) / 10
      }))
      .sort((a, b) => b.avgMttrDays - a.avgMttrDays);

    normalizedVehicles.sort((a, b) =>
      a.cleanName.localeCompare(b.cleanName, undefined, { numeric: true, sensitivity: 'base' })
    );

    return {
      contractVersion: HQ_CONTRACT_VERSION,
      schemaVersion: typeof CURRENT_SCHEMA_VERSION !== 'undefined' ? CURRENT_SCHEMA_VERSION : 2,
      marketId: cfg.marketId,
      marketName: cfg.marketName,
      timezone: cfg.timezone,
      generatedAt: now.toISOString(),
      window: {
        days: win.windowDays,
        startDate: win.startStr,
        endDate: win.endStr,
        utilMode: utilMode,
        targetShiftsPerDay: cfg.utilization.targetShiftsPerDay,
        targetHoursPerDay: cfg.utilization.targetHoursPerDay,
        idleThresholdPct: cfg.utilization.idleThresholdPct,
        marketBaselineDate: cfg.utilization.marketBaselineDate,
        respectBaselines: respectBaselines
      },
      summary: {
        activeFleet: activeFleetCount,
        dispatched: byStatus.Dispatched || 0,
        ready: byStatus['Warehouse (Ready)'] || 0,
        oos: byStatus['Out of Service'] || 0,
        retired: byStatus.Decommissioned || 0,
        avgUtilizationPct: activeFleetCount > 0 ? Math.round(totalUtilPct / activeFleetCount) : 0,
        fleetHealthPct: activeFleetCount > 0 ? Math.round(totalHealthScore / activeFleetCount) : 100,
        totalShifts: totalShifts,
        totalHoursOut: Math.round(totalHoursOut * 10) / 10,
        totalBatteries: totalBatteries,
        totalDowntimeDays: Math.round(totalDowntimeDays * 10) / 10,
        avgMttrDays: allMttrCount > 0 ? Math.round((allMttrDays / allMttrCount) * 10) / 10 : null,
        pmCompliancePct: pmTrackedVehicles > 0 ? Math.round((pmCompliantVehicles / pmTrackedVehicles) * 100) : 100,
        pmOverdueCount: pmOverdueCount,
        pmDueSoonCount: pmDueSoonCount,
        expiringDocsCount: expiringDocsCount,
        idleRentalCount: idleRentalCount,
        lemonCount: lemonCount
      },
      byPowertrain: byPowertrain,
      byOwnership: byOwnership,
      mttrByAgency: mttrByAgency,
      vehicles: normalizedVehicles
    };
  } catch (err) {
    throw new Error('Failed to compute fleet metrics: ' + err.message);
  }
}

/**
 * RPC endpoint called by Fleet Command View & all 4 Fleet Reports in the UI.
 */
function queryFleetReport(options) {
  return getMarketFleetMetrics(options || {});
}

/**
 * Writes a normalized 30-day market snapshot to the `_HQ_Snapshot` tab
 * so a central VEO Command HQ sheet/app can pull multi-market KPIs cleanly.
 */
function writeHqSnapshot_(options) {
  const payload = getMarketFleetMetrics(options || { windowDays: 30 });
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let snapSheet = ss.getSheetByName('_HQ_Snapshot');
  if (!snapSheet) {
    snapSheet = ss.insertSheet('_HQ_Snapshot');
    snapSheet.appendRow([
      'Market ID',
      'Market Name',
      'Generated At',
      'Contract Version',
      'Active Fleet',
      'Avg Util %',
      'Fleet Health %',
      'OOS Count',
      'Avg MTTR (Days)',
      'PM Compliance %',
      'Idle Rentals',
      'Expiring Docs',
      'Full JSON'
    ]);
    snapSheet.getRange(1, 1, 1, 13).setFontWeight('bold');
  }

  const s = payload.summary;
  const row = [
    payload.marketId,
    payload.marketName,
    payload.generatedAt,
    payload.contractVersion,
    s.activeFleet,
    s.avgUtilizationPct,
    s.fleetHealthPct,
    s.oos,
    s.avgMttrDays !== null ? s.avgMttrDays : '',
    s.pmCompliancePct,
    s.idleRentalCount,
    s.expiringDocsCount,
    JSON.stringify(payload)
  ];
  snapSheet.getRange(2, 1, 1, row.length).setValues([row]);
  SpreadsheetApp.flush();
  return payload;
}

/**
 * Computes individual employee performance, shift history, accidents, attendance,
 * and driving restriction metrics for the Employee 360 Profile modal.
 *
 * @param {string} techName
 * @returns {Object}
 */
function getTechProfileMetrics(techName) {
  try {
    const cleanTarget = String(techName || '').trim();
    if (!cleanTarget) throw new Error('Tech name is required.');
    const targetLower = cleanTarget.toLowerCase();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = Session.getScriptTimeZone();
    const nowMs = Date.now();
    const thirtyDaysAgoMs = nowMs - 30 * 86400000;

    let totalShifts = 0;
    let shifts30d = 0;
    let primaryShifts = 0;
    let coDriverShifts = 0;
    let totalHoursWorked = 0;
    let totalBatteriesMoved = 0;
    const recentShifts = [];

    const dSheet = ss.getSheetByName('Deployments');
    if (dSheet && dSheet.getLastRow() > 1) {
      const dData = dSheet.getDataRange().getValues();
      for (let i = dData.length - 1; i >= 1; i--) {
        const r = dData[i];
        if (!r[0]) continue;
        const primary = String(r[5] || '').trim();
        const coDriver = String(r[14] || '').trim();
        const isPrimary = primary.toLowerCase() === targetLower;
        const isCoDriver = coDriver.toLowerCase() === targetLower;
        if (!isPrimary && !isCoDriver) continue;

        totalShifts += 1;
        if (isPrimary) primaryShifts += 1;
        else coDriverShifts += 1;

        const depDate = parseAnalyticsDate_(r[1]);
        const dateStr = depDate ? Utilities.formatDate(depDate, tz, 'yyyy-MM-dd') : String(r[1] || '').split(' ')[0];
        if (depDate && depDate.getTime() >= thirtyDaysAgoMs) shifts30d += 1;

        const batt = parseFloat(r[8]);
        if (!isNaN(batt) && batt > 0) totalBatteriesMoved += batt;

        const tOut = r[10] instanceof Date ? r[10] : null;
        const tIn = r[11] instanceof Date ? r[11] : null;
        if (tOut && tIn && tIn.getTime() >= tOut.getTime()) {
          totalHoursWorked += (tIn.getTime() - tOut.getTime()) / 3600000;
        } else {
          totalHoursWorked += 8;
        }

        if (recentShifts.length < 50) {
          recentShifts.push({
            id: String(r[0] || ''),
            date: dateStr,
            shift: String(r[2] || '').trim(),
            vehicle: String(r[3] || '').trim(),
            rentalId: String(r[4] || '').trim(),
            zone: String(r[6] || 'â€”').trim(),
            goals: String(r[7] || 'â€”').trim(),
            status: String(r[9] || '').trim(),
            timeOut: tOut ? Utilities.formatDate(tOut, tz, 'hh:mm a') : String(r[10] || 'â€”'),
            timeIn: tIn ? Utilities.formatDate(tIn, tz, 'hh:mm a') : String(r[11] || 'â€”'),
            role: String(r[29] || 'Technician').trim(),
            isPrimary: isPrimary,
            partner: isPrimary ? coDriver : primary,
            notes: String(r[19] || '').trim()
          });
        }
      }
    }

    const accidents = [];
    const accSheet = ss.getSheetByName('Accidents_Log');
    if (accSheet && accSheet.getLastRow() > 1) {
      const accData = accSheet.getDataRange().getValues();
      for (let i = accData.length - 1; i >= 1; i--) {
        const r = accData[i];
        if (!r[0]) continue;
        if (
          String(r[4] || '')
            .trim()
            .toLowerCase() !== targetLower
        )
          continue;
        const d = parseAnalyticsDate_(r[1]);
        accidents.push({
          id: String(r[0] || '').trim(),
          date: d ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(r[1] || ''),
          vehicle: String(r[2] || '').trim(),
          rentalId: String(r[3] || '').trim(),
          reportFiled: String(r[5] || 'No').trim(),
          reportNumber: String(r[6] || '').trim(),
          damageLocation: String(r[7] || '').trim(),
          description: String(r[8] || '').trim()
        });
      }
    }

    let sickCount = 0;
    let ncnsCount = 0;
    const attendance = [];
    const aSheet = ss.getSheetByName('Attendance_Log');
    if (aSheet && aSheet.getLastRow() > 1) {
      const aData = aSheet.getDataRange().getValues();
      for (let i = aData.length - 1; i >= 1; i--) {
        const r = aData[i];
        if (!r[0] || !r[2]) continue;
        if (
          String(r[2] || '')
            .trim()
            .toLowerCase() !== targetLower
        )
          continue;
        const st = String(r[4] || '').trim();
        const stLow = st.toLowerCase();
        if (stLow === 'reverted / present') continue;
        if (stLow === 'sick') sickCount += 1;
        else if (stLow === 'ncns') ncnsCount += 1;
        const d = parseAnalyticsDate_(r[0]);
        attendance.push({
          date: d ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : String(r[0] || '').split(' ')[0],
          shift: String(r[3] || '').trim(),
          status: st,
          notes: String(r[5] || '').trim()
        });
      }
    }

    let activeRestrictionsCount = 0;
    const restrictions = [];
    const rSheet = ss.getSheetByName('Restriction_Log');
    if (rSheet && rSheet.getLastRow() > 1) {
      const rData = rSheet.getDataRange().getValues();
      for (let i = rData.length - 1; i >= 1; i--) {
        const r = rData[i];
        if (!r[0]) continue;
        if (
          String(r[1] || '')
            .trim()
            .toLowerCase() !== targetLower
        )
          continue;
        const status = String(r[2] || 'Active').trim();
        if (status.toLowerCase() === 'active') activeRestrictionsCount += 1;
        restrictions.push({
          id: String(r[0] || '').trim(),
          status: status,
          dateRestricted: r[3] instanceof Date ? Utilities.formatDate(r[3], tz, 'yyyy-MM-dd') : String(r[3] || ''),
          reason: String(r[4] || '').trim(),
          restrictedBy: String(r[5] || '').trim(),
          dateLifted: r[6] instanceof Date ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd') : String(r[6] || ''),
          liftNote: String(r[7] || '').trim()
        });
      }
    }

    const samsaraHistory = [];
    let activeSamsaraCount = 0;
    const samSheet = ss.getSheetByName('Samsara_Log');
    if (samSheet && samSheet.getLastRow() > 1) {
      const sData = samSheet.getDataRange().getValues();
      for (let i = sData.length - 1; i >= 1; i--) {
        const r = sData[i];
        if (!r[0]) continue;
        if (
          String(r[1] || '')
            .trim()
            .toLowerCase() !== targetLower
        )
          continue;
        const st = String(r[2] || 'Active').trim();
        if (st === 'Active') activeSamsaraCount += 1;
        samsaraHistory.push({
          id: String(r[0] || '').trim(),
          status: st,
          dateLogged: r[3] instanceof Date ? Utilities.formatDate(r[3], tz, 'yyyy-MM-dd') : String(r[3] || ''),
          note: String(r[4] || '').trim(),
          loggedBy: String(r[5] || '').trim(),
          dateResolved: r[6] instanceof Date ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd') : String(r[6] || ''),
          resolutionNote: String(r[7] || '').trim(),
          resolvedBy: String(r[8] || '').trim()
        });
      }
    }

    const runningNotes = [];
    const nSheet = ss.getSheetByName('Tech_Notes_Log');
    if (nSheet && nSheet.getLastRow() > 1) {
      const nData = nSheet.getDataRange().getValues();
      for (let i = nData.length - 1; i >= 1; i--) {
        const r = nData[i];
        if (!r[0]) continue;
        if (
          String(r[2] || '')
            .trim()
            .toLowerCase() !== targetLower
        )
          continue;
        runningNotes.push({
          id: String(r[0] || '').trim(),
          timestamp: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd hh:mm a') : String(r[1] || ''),
          note: String(r[3] || '').trim(),
          loggedBy: String(r[4] || '').trim()
        });
      }
    }

    return {
      techName: cleanTarget,
      summary: {
        totalShifts: totalShifts,
        shifts30d: shifts30d,
        primaryShifts: primaryShifts,
        coDriverShifts: coDriverShifts,
        totalHoursWorked: Math.round(totalHoursWorked * 10) / 10,
        totalBatteriesMoved: totalBatteriesMoved,
        accidentsCount: accidents.length,
        sickCount: sickCount,
        ncnsCount: ncnsCount,
        restrictionsTotal: restrictions.length,
        activeRestrictionsCount: activeRestrictionsCount,
        samsaraTotal: samsaraHistory.length,
        activeSamsaraCount: activeSamsaraCount,
        notesCount: runningNotes.length
      },
      recentShifts: recentShifts,
      accidents: accidents,
      attendance: attendance.slice(0, 30),
      restrictions: restrictions,
      samsaraHistory: samsaraHistory,
      runningNotes: runningNotes
    };
  } catch (err) {
    throw new Error('Failed to load employee metrics: ' + err.message);
  }
}


/**
 * Builds a cleaned, normalized service-record audit report across all vehicles.
 * @param {Object=} options { statusFilter: 'active' | 'all' | 'resolved', includeRetired: false, startDate: '', endDate: '' }
 */
function queryServiceAuditReport(options) {
  try {
    const opts = options || {};
    const statusFilter = String(opts.statusFilter || 'all').toLowerCase();
    const includeRetired = !!opts.includeRetired;
    const startDateFilter = String(opts.startDate || '').trim();
    const endDateFilter = String(opts.endDate || '').trim();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = Session.getScriptTimeZone();
    const vSheet = ss.getSheetByName('Vehicles');
    const iSheet = ss.getSheetByName('Incidents_Service');
    const now = new Date();

    const cleanTxt = (val) =>
      String(val === undefined || val === null ? '' : val)
        .replace(/\r?\n+/g, ' | ')
        .replace(/\s{2,}/g, ' ')
        .trim();

    const fmtIso = (raw) => {
      const d = parseAnalyticsDate_(raw);
      return d ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : '';
    };

    const vehicleMap = {};
    if (vSheet && vSheet.getLastRow() > 1) {
      const vData = vSheet.getDataRange().getValues();
      for (let i = 1; i < vData.length; i++) {
        const r = vData[i];
        const rId = cleanTxt(r[1]);
        if (!rId) continue;
        vehicleMap[rId.toLowerCase()] = {
          cleanName: cleanTxt(r[0]) || rId,
          rentalId: rId,
          agency: cleanTxt(r[2]) || '—',
          makeModel: cleanTxt(r[3]) || '—',
          vin: cleanTxt(r[4]) || '—',
          plate: cleanTxt(r[5]) || '—',
          status: cleanTxt(r[9]) || 'Warehouse (Ready)',
          powertrain: cleanTxt(r[25]) || 'ICE'
        };
      }
    }

    const records = [];
    if (iSheet && iSheet.getLastRow() > 1) {
      const iData = iSheet.getDataRange().getValues();
      for (let i = 1; i < iData.length; i++) {
        const r = iData[i];
        if (!r[0]) continue;
        while (r.length < 16) r.push('');

        const rentalId = cleanTxt(r[3]);
        const vInfo = vehicleMap[rentalId.toLowerCase()] || null;
        if (!includeRetired && vInfo && vInfo.status === 'Decommissioned') continue;

        const dateReported = fmtIso(r[1]);
        const dateResolved = fmtIso(r[9]);
        const isResolved = !!dateResolved;

        if (statusFilter === 'active' && isResolved) continue;
        if (statusFilter === 'resolved' && !isResolved) continue;
        if (startDateFilter && dateReported && dateReported < startDateFilter) continue;
        if (endDateFilter && dateReported && dateReported > endDateFilter) continue;

        const repDateObj = parseAnalyticsDate_(r[1]);
        const resDateObj = isResolved ? parseAnalyticsDate_(r[9]) : now;
        const daysOpen =
          repDateObj && resDateObj
            ? Math.max(0, Math.round((resDateObj.getTime() - repDateObj.getTime()) / 86400000))
            : 0;

        const severity = cleanTxt(r[13]) || (cleanTxt(r[6]).toUpperCase() === 'YES' ? 'OOS' : 'Minor');
        const weightNum = parseFloat(r[14]);

        records.push({
          id: cleanTxt(r[0]),
          dateReported: dateReported || cleanTxt(r[1]),
          dateResolved: dateResolved || '',
          status: isResolved ? 'Resolved' : 'Open',
          daysOpen: daysOpen,
          vanName: (vInfo && vInfo.cleanName) || cleanTxt(r[2]) || rentalId,
          rentalId: rentalId,
          vin: (vInfo && vInfo.vin) || '—',
          plate: (vInfo && vInfo.plate) || '—',
          agency: (vInfo && vInfo.agency) || '—',
          vehicleStatus: (vInfo && vInfo.status) || 'Unknown',
          category: cleanTxt(r[4]) || 'General',
          severity: severity,
          isOos: severity.toUpperCase() === 'OOS' || cleanTxt(r[6]).toUpperCase() === 'YES',
          impactWeight: isNaN(weightNum) ? 10 : weightNum,
          issue: cleanTxt(r[7]) || cleanTxt(r[5]),
          description: cleanTxt(r[5]),
          progressNotes: cleanTxt(r[15]),
          resolution: cleanTxt(r[8]),
          resolvedBy: cleanTxt(r[10]),
          loggedBy: cleanTxt(r[11])
        });
      }
    }

    records.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'Open' ? -1 : 1;
      if (a.status === 'Open' && a.isOos !== b.isOos) return a.isOos ? -1 : 1;
      return (b.dateReported || '').localeCompare(a.dateReported || '');
    });

    const openRecs = records.filter((r) => r.status === 'Open');
    const resolvedRecs = records.filter((r) => r.status === 'Resolved');
    const oosRecs = openRecs.filter((r) => r.isOos);
    const avgDaysOpen =
      openRecs.length > 0
        ? Math.round((openRecs.reduce((acc, r) => acc + r.daysOpen, 0) / openRecs.length) * 10) / 10
        : 0;

    return {
      summary: {
        total: records.length,
        openCount: openRecs.length,
        resolvedCount: resolvedRecs.length,
        oosCount: oosRecs.length,
        minorCount: openRecs.length - oosRecs.length,
        avgDaysOpen: avgDaysOpen
      },
      records: records
    };
  } catch (err) {
    throw new Error('Service audit report failed: ' + err.message);
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    HQ_CONTRACT_VERSION,
    parseAnalyticsDate_,
    evaluatePmItem_,
    getAnalyticsConfig_,
    resolveAnalyticsWindow_,
    getMarketFleetMetrics,
    queryFleetReport,
    writeHqSnapshot_,
    getTechProfileMetrics,
    queryServiceAuditReport
  };
}
