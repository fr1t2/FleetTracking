/**
 * @fileoverview Web App Router & Dashboard State Compiler
 */

function getSkip2faEmails_(ss) {
  const skip = new Set();
  try {
    const cSheet = ss.getSheetByName('_Config');
    if (cSheet && cSheet.getLastRow() > 1) {
      const rows = cSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0] || '').trim() === 'Auth_Skip_2FA_Emails') {
          String(rows[i][1] || '')
            .split(/[,;\n\r]+/)
            .forEach((raw) => {
              const clean = raw.trim().toLowerCase();
              if (clean && clean.includes('@')) skip.add(clean);
            });
          break;
        }
      }
    }
  } catch (e) {}
  return skip;
}

function getAuthorizedSheetUsers_(ss) {
  const allowed = new Set();
  const addEmail = (val) => {
    const clean = String(val || '')
      .trim()
      .toLowerCase();
    if (clean && clean.includes('@')) allowed.add(clean);
  };
  try {
    const owner = ss.getOwner && ss.getOwner();
    if (owner) addEmail(owner.getEmail());
  } catch (e) {}
  try {
    const editors = (ss.getEditors && ss.getEditors()) || [];
    editors.forEach((u) => addEmail(u && u.getEmail && u.getEmail()));
  } catch (e) {}
  try {
    const viewers = (ss.getViewers && ss.getViewers()) || [];
    viewers.forEach((u) => addEmail(u && u.getEmail && u.getEmail()));
  } catch (e) {}
  return allowed;
}

function getBrandConfig_(ss) {
  let marketName = '';
  let brandName = '';
  let accentColor = '';
  try {
    const cSheet = ss.getSheetByName('_Config');
    if (cSheet && cSheet.getLastRow() > 1) {
      const rows = cSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const k = String(rows[i][0] || '').trim();
        const v = String(rows[i][1] || '').trim();
        if (k === 'Market_Name' && v) marketName = v;
        if (k === 'App_Brand_Name' && v) brandName = v;
        if (k === 'App_Accent_Color' && /^#[0-9a-f]{6}$/i.test(v)) accentColor = v;
      }
    }
  } catch (e) {}
  const resolvedBrand = brandName || 'FleetTracking';
  return {
    brandName: resolvedBrand,
    accentColor: accentColor || '#00b8cc',
    marketName: marketName || resolvedBrand
  };
}

function getMarketDisplayName_(ss) {
  return getBrandConfig_(ss).marketName;
}

function checkDashboardAuth_(authToken) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const allowed = getAuthorizedSheetUsers_(ss);

  let ssoEmail = '';
  try {
    ssoEmail = String(Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
  } catch (e) {}

  if (ssoEmail) {
    if (allowed.has(ssoEmail)) {
      return { authorized: true, method: 'sso', email: ssoEmail };
    }
    return { authorized: false, reason: 'denied', email: ssoEmail };
  }

  const cleanToken = String(authToken || '').trim();
  if (cleanToken) {
    try {
      const raw = CacheService.getScriptCache().get('AUTH_SESSION_' + cleanToken);
      if (raw) {
        const sessionObj = JSON.parse(raw);
        const sessionEmail = String((sessionObj && sessionObj.email) || '')
          .trim()
          .toLowerCase();
        if (sessionEmail && allowed.has(sessionEmail)) {
          return { authorized: true, method: 'otp', email: sessionEmail };
        }
        if (sessionEmail) {
          return { authorized: false, reason: 'denied', email: sessionEmail, tokenRejected: true };
        }
      }
    } catch (e) {}
    return { authorized: false, reason: 'signin_required', email: '', tokenRejected: true };
  }

  return { authorized: false, reason: 'signin_required', email: '' };
}

function requestDashboardOtp(email) {
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, message: 'Please enter a valid email address.' };
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const allowed = getAuthorizedSheetUsers_(ss);
  if (!allowed.has(cleanEmail)) {
    return {
      success: false,
      message: 'Access Denied — Contact Administrator.'
    };
  }
  const skip2fa = getSkip2faEmails_(ss);
  if (skip2fa.has(cleanEmail)) {
    const token = Utilities.getUuid();
    CacheService.getScriptCache().put('AUTH_SESSION_' + token, JSON.stringify({ email: cleanEmail }), 21600);
    return { success: true, bypass2fa: true, token: token, email: cleanEmail };
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const brandCfg = getBrandConfig_(ss);
  const marketName = brandCfg.marketName;
  const brandName = brandCfg.brandName;
  CacheService.getScriptCache().put('AUTH_OTP_' + cleanEmail, JSON.stringify({ code: code, attempts: 0 }), 600);
  const otpPlain = `Your 6-digit verification code for ${marketName} is: ${code}\n\nThis code expires in 10 minutes.`;
  let otpHtml = '';
  if (typeof buildEmailChrome_ === 'function' && typeof getNotificationConfig_ === 'function') {
    const nCfg = getNotificationConfig_();
    const codeCard = `
      <p style="margin:0 0 12px; font-size:14px;">Use the 6-digit verification code below to sign in to <strong>${marketName}</strong>:</p>
      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:16px; text-align:center; margin:0 0 14px;">
        <span style="font-family:monospace; font-size:28px; font-weight:bold; letter-spacing:6px; color:#0f172a;">${code}</span>
      </div>
      <p style="margin:0; font-size:12px; color:#64748b;">This code expires in 10 minutes. If you did not request this code, you can ignore this email.</p>`;
    otpHtml = buildEmailChrome_(nCfg, `${marketName} — Sign-In Code`, '#00B8CC', 'One-Time Verification', codeCard);
  }
  const emailMsg = {
    to: cleanEmail,
    subject: `[${marketName}] Your ${brandName} Sign-In Code: ${code}`,
    body: otpPlain
  };
  if (otpHtml) emailMsg.htmlBody = otpHtml;
  MailApp.sendEmail(emailMsg);
  return { success: true, bypass2fa: false };
}

function verifyDashboardOtp(email, code) {
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const cleanCode = String(code || '').trim();
  if (!cleanEmail || !cleanCode) {
    return { success: false, message: 'Email and 6-digit code are required.' };
  }
  const cache = CacheService.getScriptCache();
  const raw = cache.get('AUTH_OTP_' + cleanEmail);
  if (!raw) {
    return { success: false, message: 'Verification code expired or not found. Request a new code.' };
  }
  let otpObj;
  try {
    otpObj = JSON.parse(raw);
  } catch (e) {
    return { success: false, message: 'Invalid verification state. Request a new code.' };
  }
  if ((otpObj.attempts || 0) >= 5) {
    return { success: false, message: 'Too many failed attempts. Please request a new code.' };
  }
  if (String(otpObj.code) !== cleanCode) {
    otpObj.attempts = (otpObj.attempts || 0) + 1;
    cache.put('AUTH_OTP_' + cleanEmail, JSON.stringify(otpObj), 600);
    return { success: false, message: 'Incorrect verification code. Please try again.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const allowed = getAuthorizedSheetUsers_(ss);
  if (!allowed.has(cleanEmail)) {
    return { success: false, message: 'Access Denied — Contact Administrator.' };
  }

  const token = Utilities.getUuid();
  cache.put('AUTH_SESSION_' + token, JSON.stringify({ email: cleanEmail }), 21600);
  cache.put('AUTH_OTP_' + cleanEmail, '', 1);
  return { success: true, token: token, email: cleanEmail };
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const deepLink = {
    view: params.view || '',
    openVan: params.openVan || '',
    tab: params.tab || '',
    ticketId: params.ticketId || '',
    openTech: params.openTech || ''
  };
  const authToken = params.auth || '';
  const auth = checkDashboardAuth_(authToken);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const brandCfg = getBrandConfig_(ss);
  if (!auth.authorized && auth.reason === 'denied') {
    const tpl = HtmlService.createTemplateFromFile('AuthGate');
    tpl.authConfigJson = JSON.stringify({
      mode: 'denied',
      email: auth.email || '',
      brandName: brandCfg.brandName,
      accentColor: brandCfg.accentColor,
      marketName: brandCfg.marketName,
      deepLink: deepLink
    });
    return tpl
      .evaluate()
      .setTitle(`${brandCfg.brandName} — Access Denied`)
      .addMetaTag(
        'viewport',
        'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
      )
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  const tpl = HtmlService.createTemplateFromFile('Dashboard_App');
  tpl.initialDeepLink = JSON.stringify(deepLink);
  tpl.authToken = JSON.stringify(authToken);
  tpl.authRequired = JSON.stringify(!auth.authorized);
  tpl.authMarketName = JSON.stringify(brandCfg.marketName);
  tpl.authBrandName = JSON.stringify(brandCfg.brandName);
  tpl.authAccentColor = JSON.stringify(brandCfg.accentColor);
  return tpl
    .evaluate()
    .setTitle(brandCfg.brandName)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover'
    )
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getDashboardState(authToken) {
  try {
    const auth = checkDashboardAuth_(authToken);
    if (!auth.authorized) {
      throw new Error('AUTH_REQUIRED: Access Denied — Contact Administrator.');
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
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
    const rosterRoles = [];
    const configMap = {};

    if (cSheet && cSheet.getLastRow() > 1) {
      const cData = cSheet.getDataRange().getValues();
      const headers = cData[0].map((h) =>
        String(h || '')
          .trim()
          .toLowerCase()
      );

      const findCol = (patterns, fallbackIdx) => {
        const idx = headers.findIndex((h) => patterns.some((p) => h.includes(p)));
        return idx > -1 ? idx : fallbackIdx;
      };

      const colShift = findCol(['shift option'], 3);
      const colZone = findCol(['zone'], 4);
      const colIssue = findCol(['oos reason', 'issue cat'], 5);
      const colVStat = findCol(['vehicle status'], 6);
      const colFocus = findCol(['dispatch focus', 'shift focus'], 7);
      const colAgency = findCol(['rental agenc', 'owner', 'agency'], 8);
      const colVType = findCol(['vehicle type'], 10);
      const colDisp = findCol(['dispatcher', 'manager'], 11);
      const colRosterRole = findCol(['roster role', 'employee role'], 13);
      const colRoleIdx = headers.findIndex(
        (h) => h.includes('role') && !h.includes('roster') && !h.includes('employee')
      );
      const colRole = colRoleIdx > -1 ? colRoleIdx : 12;

      const pushUnique = (arr, val) => {
        const clean = String(val || '').trim();
        if (clean && !arr.some((x) => x.toLowerCase() === clean.toLowerCase())) {
          arr.push(clean);
        }
      };

      let normalZones = [];
      let ozGroups = [];

      for (let i = 1; i < cData.length; i++) {
        const row = cData[i];
        const cfgKey = String(row[0] || '').trim();
        if (cfgKey) configMap[cfgKey] = row[1];

        if (colShift < row.length) pushUnique(shiftOptions, row[colShift]);
        if (colIssue < row.length) pushUnique(issueCategories, row[colIssue]);
        if (colVStat < row.length) pushUnique(vehicleStatusOptions, row[colVStat]);
        if (colFocus < row.length) pushUnique(dispatchFocusOptions, row[colFocus]);
        if (colAgency < row.length) pushUnique(rentalAgencies, row[colAgency]);
        if (colVType < row.length) pushUnique(vehicleTypes, row[colVType]);
        if (colRole < row.length) pushUnique(roleOptions, row[colRole]);
        if (colRosterRole < row.length) pushUnique(rosterRoles, row[colRosterRole]);
        if (colDisp < row.length) {
          const rawDisp = String(row[colDisp] || '').trim();
          if (rawDisp) {
            const parts = rawDisp.split('|').map((p) => p.trim());
            const dName = parts[0] || '';
            const dTitle = parts[1] || '';
            if (dName && !dispatchers.some((d) => d.name.toLowerCase() === dName.toLowerCase())) {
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
      return v !== undefined && v !== null && String(v).trim() !== '' ? String(v).trim() : def;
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

    let canEditSettings = false;
    let activeUserEmail = '';
    try {
      activeUserEmail = String(Session.getActiveUser().getEmail() || '')
        .trim()
        .toLowerCase();
      if (activeUserEmail) {
        const ownerEmail = String(ss.getOwner()?.getEmail() || '')
          .trim()
          .toLowerCase();
        const editorEmails = (ss.getEditors() || []).map((u) =>
          String(u.getEmail() || '')
            .trim()
            .toLowerCase()
        );
        canEditSettings = activeUserEmail === ownerEmail || editorEmails.includes(activeUserEmail);
      }
    } catch (e) {
      canEditSettings = false;
    }

    if (rosterRoles.length === 0) {
      rosterRoles.push('Tech', 'OS', 'Pitmaster', 'OM', 'Lead');
    }

    let hqLockedFields = [];
    try {
      const parsedLocks = JSON.parse(cfgStr('HQ_Locked_Fields', '[]'));
      if (Array.isArray(parsedLocks)) {
        hqLockedFields = parsedLocks.map((f) => String(f || '').trim()).filter(Boolean);
      }
    } catch (e) {
      hqLockedFields = [];
    }

    const config = {
      hqLockedFields: hqLockedFields,
      marketId: cfgStr('Market_ID', 'MKT-01'),
      marketName: cfgStr('Market_Name', 'FleetTracking'),
      brandName: cfgStr('App_Brand_Name', 'FleetTracking'),
      accentColor: /^#[0-9a-f]{6}$/i.test(cfgStr('App_Accent_Color', ''))
        ? cfgStr('App_Accent_Color', '#00b8cc')
        : '#00b8cc',
      timezone: cfgStr('Timezone', tz),
      requireBatteryMatch: rawBattMatch === 'true' || rawBattMatch === 'yes',
      skip2faEmails: cfgStr('Auth_Skip_2FA_Emails', ''),
      shifts: [
        {
          name: cfgStr('Shift_1_Name', 'First Shift'),
          start: cfgTime('Shift_1_Start', '05:00'),
          end: cfgTime('Shift_1_End', '13:30'),
          positions: cfgNum('Shift_1_Positions', 20),
          enabled: cfgStr('Shift_1_Enabled', 'TRUE').toLowerCase() !== 'false',
          presets: cfgStr(
            'Shift_1_Presets',
            '05:00-13:00, 05:30-13:30, 06:00-14:00, 06:30-14:30, 07:00-15:00, 06:00-16:00'
          )
        },
        {
          name: cfgStr('Shift_2_Name', 'Second Shift'),
          start: cfgTime('Shift_2_Start', '13:30'),
          end: cfgTime('Shift_2_End', '22:00'),
          positions: cfgNum('Shift_2_Positions', 20),
          enabled: cfgStr('Shift_2_Enabled', 'TRUE').toLowerCase() !== 'false',
          presets: cfgStr('Shift_2_Presets', '13:00-21:00, 13:30-21:30, 14:00-22:00, 14:30-22:30, 15:00-23:00')
        },
        {
          name: cfgStr('Shift_3_Name', 'Third Shift'),
          start: cfgTime('Shift_3_Start', '22:00'),
          end: cfgTime('Shift_3_End', '05:00'),
          positions: cfgNum('Shift_3_Positions', 15),
          enabled: cfgStr('Shift_3_Enabled', 'TRUE').toLowerCase() !== 'false',
          presets: cfgStr('Shift_3_Presets', '21:00-05:00, 21:30-05:30, 22:00-06:00, 22:30-06:30, 23:00-07:00')
        }
      ],
      health: {
        defaultWeight: cfgNum('Health_Default_Weight', 10),
        greenMin: cfgNum('Health_Green_Min', 80),
        yellowMin: cfgNum('Health_Yellow_Min', 60)
      },
      pm: {
        oilDays: cfgNum('PM_Oil_Days', 90),
        oilMiles: cfgNum('PM_Oil_Miles', 5000),
        tireRotIceDays: cfgNum('PM_TireRot_ICE_Days', 90),
        tireRotEvDays: cfgNum('PM_TireRot_EV_Days', 60),
        cleanDays: cfgNum('PM_Clean_Days', 14),
        warnLeadDays: cfgNum('PM_Warn_Lead_Days', 7)
      },
      notifications: {
        serviceMode: cfgStr('Notify_Service_Mode', 'Off'),
        serviceEmails: cfgStr('Notify_Service_Emails', ''),
        fleetMode: cfgStr('Notify_Fleet_Mode', 'Off'),
        fleetEmails: cfgStr('Notify_Fleet_Emails', ''),
        accidentMode: cfgStr('Notify_Accident_Mode', 'Off'),
        accidentEmails: cfgStr('Notify_Accident_Emails', ''),
        techMode: cfgStr('Notify_Tech_Mode', 'Off'),
        techEmails: cfgStr('Notify_Tech_Emails', ''),
        digestHour: cfgNum('Notify_Digest_Hour', 7),
        dashboardUrl: cfgStr('Notify_Dashboard_Url', ''),
        emailHeaderTitle: cfgStr('Notify_Email_Header_Title', ''),
        emailLogoUrl: cfgStr('Notify_Email_Logo_Url', ''),
        emailIntroText: cfgStr('Notify_Email_Intro_Text', ''),
        emailFooterText: cfgStr('Notify_Email_Footer_Text', '')
      },
      scheduledAlerts: {
        pm: {
          cadence: cfgStr('Sched_PM_Cadence', 'Off'),
          day: cfgStr('Sched_PM_Day', 'Monday'),
          emails: cfgStr('Sched_PM_Emails', '')
        },
        clean: {
          cadence: cfgStr('Sched_Clean_Cadence', 'Off'),
          day: cfgStr('Sched_Clean_Day', 'Monday'),
          emails: cfgStr('Sched_Clean_Emails', '')
        },
        expiry: {
          cadence: cfgStr('Sched_Expiry_Cadence', 'Off'),
          day: cfgStr('Sched_Expiry_Day', 'Monday'),
          emails: cfgStr('Sched_Expiry_Emails', '')
        },
        idle: {
          cadence: cfgStr('Sched_Idle_Cadence', 'Off'),
          day: cfgStr('Sched_Idle_Day', 'Monday'),
          emails: cfgStr('Sched_Idle_Emails', '')
        },
        tech: {
          cadence: cfgStr('Sched_Tech_Cadence', 'Off'),
          day: cfgStr('Sched_Tech_Day', 'Monday'),
          emails: cfgStr('Sched_Tech_Emails', '')
        },
        hqAutoSnapshot: cfgStr('HQ_Auto_Snapshot', 'TRUE').toLowerCase() !== 'false'
      },
      utilization: {
        mode: cfgStr('Util_Mode', 'daily').toLowerCase(),
        targetShiftsPerDay: cfgStr('Util_Target_Shifts_Per_Day', 'auto'),
        targetHoursPerDay: cfgNum('Util_Target_Hours_Per_Day', 16),
        idleThresholdPct: cfgNum('Util_Idle_Threshold_Pct', 30),
        baselineDate: cfgStr('Util_Baseline_Date', '')
      },
      spreadsheetUrl: (() => {
        try {
          return typeof ss.getUrl === 'function' ? ss.getUrl() || '' : '';
        } catch (e) {
          return '';
        }
      })(),
      hasAdminPin: cfgStr('Settings_Admin_PIN', '') !== '',
      shiftLateBufferMins: cfgNum('Shift_Late_Buffer_Mins', 0),
      canEditSettings: canEditSettings
    };

    // 2. Fetch Vehicles (32 columns for Schema v2)
    const vehicles = [];
    if (vSheet && vSheet.getLastRow() > 1) {
      const vData = vSheet.getDataRange().getValues();
      const vLinkRichText = vSheet.getRange(1, 9, vData.length, 1).getRichTextValues();
      const vLinkFormulas = vSheet.getRange(1, 9, vData.length, 1).getFormulas();

      const fmtDate = (val, fallback) => {
        if (val instanceof Date) return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
        const s = String(val !== undefined && val !== null ? val : '').trim();
        return s || fallback;
      };

      for (let i = 1; i < vData.length; i++) {
        const r = vData[i];
        while (r.length < 34) r.push('');
        if (!r[0] && !r[1]) continue;

        let rawLink = '';
        const rt = vLinkRichText[i][0];
        if (rt) {
          rawLink = rt.getLinkUrl() || '';
          if (!rawLink) {
            const linkedRun = rt.getRuns().find((run) => run.getLinkUrl());
            if (linkedRun) rawLink = linkedRun.getLinkUrl();
          }
        }
        if (!rawLink && vLinkFormulas[i][0]) {
          const match = vLinkFormulas[i][0].match(/HYPERLINK\(\s*"([^"]+)"/i);
          if (match) rawLink = match[1];
        }
        if (!rawLink) rawLink = String(r[8] || '').trim();
        if (!rawLink) rawLink = 'https://cloud.samsara.com/';
        else if (!/^https?:\/\//i.test(rawLink)) rawLink = 'https://' + rawLink;

        const rawOdo = String(r[28] !== undefined && r[28] !== null ? r[28] : '').trim();

        vehicles.push({
          cleanName: String(r[0] || '').trim(),
          rentalId: String(r[1] || '').trim(),
          agency: String(r[2] || ''),
          makeModel: String(r[3] || ''),
          vin: String(r[4] || ''),
          plate: String(r[5] || ''),
          plateExpDate: fmtDate(r[6], '—'),
          samsaraSerial: String(r[7] || '').trim(),
          samsaraLink: rawLink,
          status: String(r[9] || 'Warehouse (Ready)').trim(),
          pickupDate: fmtDate(r[10], '—'),
          serviceNum: String(r[11] || ''),
          zone: String(r[12] || '—'),
          driver: String(r[13] || '—'),
          lastService: r[14] instanceof Date ? Utilities.formatDate(r[14], tz, 'yyyy-MM-dd') : '—',
          notes: String(r[15] || ''),
          addons: String(r[18] || ''),
          coast: String(r[19] || 'No'),
          type: String(r[20] || 'Cargo Van').trim(),
          lastOil: fmtDate(r[21], 'N/A'),
          lastOilMiles: String(r[22] || 'N/A'),
          lastTires: fmtDate(r[23], 'N/A'),
          retiredNotes: String(r[24] || '').trim(),
          powertrain: String(r[25] || 'ICE').trim(),
          ownershipType: String(r[26] || 'Rental').trim(),
          contractEndDate: fmtDate(r[27], '—'),
          odometer: rawOdo,
          lastTireRotation: fmtDate(r[29], 'N/A'),
          lastCleanedDate: fmtDate(r[30], 'N/A'),
          lastCleanedBy: String(r[31] || '').trim(),
          utilBaselineDate: fmtDate(r[32], ''),
          targetZone: String(r[33] || '').trim(),
          safeToDrive: 'false'
        });
      }
    }

    // 3. Fetch Today's Attendance Log
    const todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const todayAttendanceMap = {};
    const aSheet = ss.getSheetByName('Attendance_Log');
    if (aSheet && aSheet.getLastRow() > 1) {
      const aData = aSheet.getDataRange().getValues();
      for (let i = 1; i < aData.length; i++) {
        const r = aData[i];
        if (!r[0] || !r[2]) continue;
        const rDate = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd') : String(r[0]).split(' ')[0];
        if (rDate === todayStr) {
          const tName = String(r[2]).trim().toLowerCase();
          const st = String(r[4] || '').trim();
          if (st === 'Reverted / Present') delete todayAttendanceMap[tName];
          else
            todayAttendanceMap[tName] = {
              status: st,
              shift: String(r[3] || '').trim(),
              notes: String(r[5] || '').trim()
            };
        }
      }
    }

    // 3b. Fetch Tech Profiles
    const techs = [];
    if (tSheet && tSheet.getLastRow() > 1) {
      const tCols = Math.min(Math.max(tSheet.getLastColumn ? tSheet.getLastColumn() : 21, 19), 21);
      const tRows = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, tCols).getValues();
      tRows.forEach((r) => {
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
              if (attToday && stagedInfo.status === 'Active') stagedInfo.status = attToday.status;
            } catch (e) {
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
          passedTest:
            String(r[6] || '')
              .trim()
              .toLowerCase() === 'yes',
          goFast:
            String(r[7] || '')
              .trim()
              .toLowerCase() === 'yes',
          restricted:
            String(r[8] || '')
              .trim()
              .toLowerCase() === 'yes',
          status: String(r[9] || 'Available').trim(),
          notes: String(r[10] || '').trim(),
          hrStatus: String(r[11] || 'Active').trim(),
          coastEnrolled:
            String(r[12] || '')
              .trim()
              .toLowerCase() === 'yes',
          evgo:
            String(r[13] || '')
              .trim()
              .toLowerCase() === 'yes',
          trainer:
            String(r[14] || '')
              .trim()
              .toLowerCase() === 'yes',
          samsaraViolation:
            String(r[15] || '')
              .trim()
              .toLowerCase() === 'yes',
          flagged: String(r[16] || '').trim(),
          needsTraining:
            String(r[17] || '')
              .trim()
              .toLowerCase() === 'yes',
          employmentType: String(r[19] || 'Full-Time').trim(),
          rosterRole: String(r[20] || 'Tech').trim() || 'Tech',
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
        while (r.length < 36) r.push('');
        if (!r[0]) continue;
        let depDate =
          r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1] || '').split(' ')[0];
        let timeOut = r[10] instanceof Date ? Utilities.formatDate(r[10], tz, 'hh:mm a') : String(r[10] || '—');
        let timeIn = r[11] instanceof Date ? Utilities.formatDate(r[11], tz, 'hh:mm a') : String(r[11] || '');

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
          endShiftChecklist: String(r[32] || '').trim(),
          targetZone: String(r[33] || '').trim(),
          customStart: r[34] instanceof Date ? Utilities.formatDate(r[34], tz, 'HH:mm') : String(r[34] || '').trim(),
          customEnd: r[35] instanceof Date ? Utilities.formatDate(r[35], tz, 'HH:mm') : String(r[35] || '').trim()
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
          dateReported: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]),
          vehicle: String(r[2] || ''),
          rentalId: String(r[3] || ''),
          category: String(r[4] || ''),
          issue: String(r[5] || ''),
          desc: String(r[5] || ''),
          impact: String(r[7] || ''),
          resolution: String(r[8] || ''),
          dateResolved: r[9] instanceof Date ? Utilities.formatDate(r[9], tz, 'yyyy-MM-dd') : String(r[9]),
          severity: String(r[13] || 'Minor'),
          impactWeight: isNaN(rawWeight) ? config.health.defaultWeight : rawWeight,
          resolvedBy: String(r[10] || '').trim(),
          loggedBy: String(r[11] || '').trim(),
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
          dateRestricted:
            r[3] instanceof Date ? Utilities.formatDate(r[3], tz, 'yyyy-MM-dd hh:mm a') : String(r[3] || ''),
          reason: String(r[4] || '').trim(),
          restrictedBy: String(r[5] || '').trim(),
          dateLifted: r[6] instanceof Date ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd hh:mm a') : String(r[6] || ''),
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
          dateReported: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1] || ''),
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

    vehicles.forEach((v) => {
      if (v.status === 'Out of Service') {
        v.safeToDrive = 'false';
      } else {
        const openInc = incidents.find((i) => i.rentalId === v.rentalId && !i.dateResolved);
        if (openInc && openInc.severity !== 'OOS') v.safeToDrive = 'true';
      }
    });

    if (typeof ensureDailyDigestTrigger_ === 'function') ensureDailyDigestTrigger_();

    // 8. Fetch Samsara Violation History (Schema v8)
    const samsaraLogs = [];
    const samSheet = ss.getSheetByName('Samsara_Log');
    if (samSheet && samSheet.getLastRow() > 1) {
      const samData = samSheet.getDataRange().getValues();
      for (let i = 1; i < samData.length; i++) {
        const r = samData[i];
        while (r.length < 9) r.push('');
        if (!r[0]) continue;
        samsaraLogs.push({
          id: String(r[0] || '').trim(),
          techName: String(r[1] || '').trim(),
          status: String(r[2] || 'Active').trim(),
          dateLogged: r[3] instanceof Date ? Utilities.formatDate(r[3], tz, 'yyyy-MM-dd hh:mm a') : String(r[3] || ''),
          note: String(r[4] || '').trim(),
          loggedBy: String(r[5] || '').trim(),
          dateResolved:
            r[6] instanceof Date ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd hh:mm a') : String(r[6] || ''),
          resolutionNote: String(r[7] || '').trim(),
          resolvedBy: String(r[8] || '').trim()
        });
      }
    }

    // 9. Fetch Tech Running Notes (Schema v8)
    const techNotes = [];
    const noteSheet = ss.getSheetByName('Tech_Notes_Log');
    if (noteSheet && noteSheet.getLastRow() > 1) {
      const nData = noteSheet.getDataRange().getValues();
      for (let i = nData.length - 1; i >= 1; i--) {
        const r = nData[i];
        while (r.length < 5) r.push('');
        if (!r[0]) continue;
        techNotes.push({
          id: String(r[0] || '').trim(),
          timestamp: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd hh:mm a') : String(r[1] || ''),
          techName: String(r[2] || '').trim(),
          note: String(r[3] || '').trim(),
          loggedBy: String(r[4] || '').trim()
        });
      }
    }

    const rawBranch = typeof BUILD_BRANCH !== 'undefined' ? String(BUILD_BRANCH).trim() : '';
    const rawEnv = typeof BUILD_ENV !== 'undefined' ? String(BUILD_ENV).trim().toLowerCase() : '';
    const resolvedEnv = rawEnv === 'production' || rawBranch.toLowerCase() === 'main' ? 'production' : 'staging';
    const resolvedBranch = rawBranch || (resolvedEnv === 'production' ? 'main' : 'dev');
    const buildInfo = {
      version: typeof BUILD_VERSION !== 'undefined' ? String(BUILD_VERSION).trim() : 'v14',
      branch: resolvedBranch,
      env: resolvedEnv,
      commit: typeof BUILD_COMMIT !== 'undefined' ? String(BUILD_COMMIT).trim() : '',
      timestamp: typeof BUILD_TIMESTAMP !== 'undefined' ? String(BUILD_TIMESTAMP).trim() : '',
      schemaVersion: typeof CURRENT_SCHEMA_VERSION !== 'undefined' ? CURRENT_SCHEMA_VERSION : 14
    };

    return JSON.stringify({
      stateVersion: getStateVersion(),
      buildInfo,
      vehicles,
      techs,
      incidents,
      accidents,
      deployments,
      zones,
      issueCategories,
      rentalAgencies,
      vehicleTypes,
      dispatchFocusOptions,
      shiftOptions,
      vehicleStatusOptions,
      roleOptions,
      rosterRoles,
      dispatchers,
      config,
      restrictions,
      samsaraLogs,
      techNotes
    });
  } catch (err) {
    throw new Error('Backend Crash: ' + err.message);
  }
}

function bumpStateVersion_() {
  const ver = String(Date.now());
  try {
    CacheService.getScriptCache().put('FT_STATE_VERSION', ver, 21600);
    PropertiesService.getScriptProperties().setProperty('FT_STATE_VERSION', ver);
  } catch (e) {}
  return ver;
}

function getStateVersion() {
  const cached = CacheService.getScriptCache().get('FT_STATE_VERSION');
  if (cached) return cached;
  const prop = PropertiesService.getScriptProperties().getProperty('FT_STATE_VERSION');
  return prop || bumpStateVersion_();
}

/**
 * Extracts structured [{ field, old, new }] diffs from legacy pipe-delimited detail strings
 * (e.g. "Shift: 'First Shift' -> 'Second Shift' | Status: 'Available' -> 'PTO'").
 */
function resolveAuditActor_(rawActor, detailString, fallback) {
  const clean = String(rawActor || '').trim();
  if (clean) return clean;
  const byMatch = /(?:^|\|\s*)By:\s*([^|]+)/i.exec(String(detailString || ''));
  return byMatch ? byMatch[1].trim() : fallback || 'System';
}

function parseLegacyAuditChanges_(detailString) {
  const changes = [];
  const raw = String(detailString || '');
  if (!raw.includes('->') && !raw.includes('→')) return changes;

  raw.split('|').forEach((part) => {
    const seg = part.trim();
    const m = /^([^:]+):\s*'?([^']*?)'?\s*(?:->|→)\s*'?([^']*?)'?$/.exec(seg);
    if (m) {
      changes.push({
        field: m[1].trim(),
        old: m[2].trim(),
        new: m[3].trim()
      });
    }
  });
  return changes;
}

/**
 * Writes a structured, human-readable audit log entry to Audit_Log.
 * Backward-compatible with 4-argument calls; accepts optional 5th `meta` object:
 *   { actor: 'Riley Chen (OS)', targetName: 'Morgan Reed', changes: [{ field, old, new }] }
 */
function logAudit(actionType, entity, recordId, details, meta) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let auditSheet = ss.getSheetByName('Audit_Log');
    if (!auditSheet) {
      auditSheet = ss.insertSheet('Audit_Log');
      auditSheet.appendRow([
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
    }

    const logId = 'LOG-' + Utilities.getUuid().substring(0, 8).toUpperCase();
    const timestamp = new Date();
    const userEmail = Session.getActiveUser().getEmail() || 'local-user';
    const detailString = typeof details === 'object' ? JSON.stringify(details) : String(details || '');
    const m = meta || {};

    const actor = resolveAuditActor_(m.actor, detailString, userEmail);

    const cleanRecordId = String(recordId || '').trim() || 'N/A';
    const targetName = String(m.targetName || '').trim() || cleanRecordId;

    let changesArr = Array.isArray(m.changes) ? m.changes : [];
    if (changesArr.length === 0) {
      changesArr = parseLegacyAuditChanges_(detailString);
    }
    const changesJson = changesArr.length > 0 ? JSON.stringify(changesArr) : '';

    auditSheet.appendRow([
      logId,
      timestamp,
      userEmail,
      actionType,
      entity,
      cleanRecordId,
      detailString,
      actor,
      targetName,
      changesJson
    ]);
    bumpStateVersion_();
  } catch (err) {
    Logger.log('Audit logger failure: ' + err.toString());
  }
}

/**
 * RPC endpoint for the Dashboard Audit Log Viewer.
 * Returns newest-first structured audit entries with parsed before -> after diffs.
 *
 * @param {Object=} filters { daysBack: 30, entity: 'All', search: '', limit: 250 }
 */
function queryAuditLog(filters) {
  try {
    const opts = filters || {};
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const tz = Session.getScriptTimeZone();
    const auditSheet = ss.getSheetByName('Audit_Log');

    if (!auditSheet || auditSheet.getLastRow() <= 1) {
      return { totalMatched: 0, entries: [], entities: [] };
    }

    const daysBack = parseInt(opts.daysBack, 10);
    const cutoffMs = !isNaN(daysBack) && daysBack > 0 ? Date.now() - daysBack * 86400000 : 0;
    const entityFilter = String(opts.entity || 'All')
      .trim()
      .toLowerCase();
    const searchQ = String(opts.search || '')
      .trim()
      .toLowerCase();
    const limit = Math.min(500, Math.max(20, parseInt(opts.limit, 10) || 250));

    const rows = auditSheet.getDataRange().getValues();
    const entitySet = new Set();
    const matched = [];

    for (let i = rows.length - 1; i >= 1; i--) {
      const r = rows[i];
      if (!r[0] && !r[3]) continue;
      while (r.length < 10) r.push('');

      const tsObj = r[1] instanceof Date ? r[1] : new Date(r[1]);
      const tsMs = !isNaN(tsObj.getTime()) ? tsObj.getTime() : 0;
      if (cutoffMs > 0 && tsMs > 0 && tsMs < cutoffMs) continue;

      const entity = String(r[4] || 'System').trim();
      entitySet.add(entity);

      if (entityFilter !== 'all' && entity.toLowerCase() !== entityFilter) continue;

      const actionType = String(r[3] || '').trim();
      const recordId = String(r[5] || '').trim();
      const details = String(r[6] || '').trim();
      const userEmail = String(r[2] || '').trim();

      const actor = resolveAuditActor_(r[7], details, userEmail);

      const targetName = String(r[8] || '').trim() || recordId || '—';

      let changes = [];
      const rawJson = String(r[9] || '').trim();
      if (rawJson && rawJson.startsWith('[')) {
        try {
          changes = JSON.parse(rawJson);
        } catch (e) {
          changes = [];
        }
      }
      if (changes.length === 0) {
        changes = parseLegacyAuditChanges_(details);
      }

      if (searchQ) {
        const hay = [
          actionType,
          entity,
          recordId,
          targetName,
          actor,
          userEmail,
          details,
          ...changes.map((c) => `${c.field} ${c.old} ${c.new}`)
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchQ)) continue;
      }

      const dateStr = tsMs > 0 ? Utilities.formatDate(tsObj, tz, 'yyyy-MM-dd') : '';
      const timeStr = tsMs > 0 ? Utilities.formatDate(tsObj, tz, 'hh:mm a') : '';

      matched.push({
        id: String(r[0] || ''),
        date: dateStr,
        time: timeStr,
        userEmail: userEmail,
        actor: actor,
        action: actionType,
        entity: entity,
        recordId: recordId,
        targetName: targetName,
        details: details,
        changes: changes
      });
    }

    return {
      totalMatched: matched.length,
      entries: matched.slice(0, limit),
      entities: Array.from(entitySet).sort()
    };
  } catch (err) {
    throw new Error('Failed to query audit log: ' + err.message);
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    doGet,
    include,
    getAuthorizedSheetUsers_,
    checkDashboardAuth_,
    requestDashboardOtp,
    verifyDashboardOtp,
    getDashboardState,
    bumpStateVersion_,
    getStateVersion,
    parseLegacyAuditChanges_,
    logAudit,
    queryAuditLog
  };
}
