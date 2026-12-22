/**
 * @fileoverview Event-Driven & Scheduled Fleet Notification Engine
 */

function getNotificationConfig_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cSheet = ss.getSheetByName('_Config');
  const tz = Session.getScriptTimeZone();
  const map = {};

  if (cSheet && cSheet.getLastRow() > 1) {
    const rows = cSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const k = String(rows[i][0] || '').trim();
      if (k) map[k] = rows[i][1];
    }
  }

  const str = (k, def = '') => {
    const v = map[k];
    return v !== undefined && v !== null && String(v).trim() !== '' ? String(v).trim() : def;
  };
  const num = (k, def) => {
    const n = parseFloat(map[k]);
    return isNaN(n) ? def : n;
  };

  return {
    marketId: str('Market_ID', 'MKT-01'),
    marketName: str('Market_Name', 'VEO Dispatch'),
    timezone: str('Timezone', tz),
    healthDefaultWeight: num('Health_Default_Weight', 10),
    serviceMode: str('Notify_Service_Mode', 'Off').toLowerCase(),
    serviceEmails: str('Notify_Service_Emails', ''),
    fleetMode: str('Notify_Fleet_Mode', 'Off').toLowerCase(),
    fleetEmails: str('Notify_Fleet_Emails', ''),
    accidentMode: str('Notify_Accident_Mode', 'Off').toLowerCase(),
    accidentEmails: str('Notify_Accident_Emails', ''),
    digestHour: Math.max(0, Math.min(23, Math.floor(num('Notify_Digest_Hour', 7)))),
    scheduled: {
      pm: {
        cadence: str('Sched_PM_Cadence', 'Off').toLowerCase(),
        day: str('Sched_PM_Day', 'Monday'),
        emails: str('Sched_PM_Emails', '')
      },
      clean: {
        cadence: str('Sched_Clean_Cadence', 'Off').toLowerCase(),
        day: str('Sched_Clean_Day', 'Monday'),
        emails: str('Sched_Clean_Emails', '')
      },
      expiry: {
        cadence: str('Sched_Expiry_Cadence', 'Off').toLowerCase(),
        day: str('Sched_Expiry_Day', 'Monday'),
        emails: str('Sched_Expiry_Emails', '')
      },
      idle: {
        cadence: str('Sched_Idle_Cadence', 'Off').toLowerCase(),
        day: str('Sched_Idle_Day', 'Monday'),
        emails: str('Sched_Idle_Emails', '')
      },
      hqAutoSnapshot: str('HQ_Auto_Snapshot', 'TRUE').toLowerCase() !== 'false'
    }
  };
}

function parseEmailList_(raw) {
  return String(raw || '')
    .split(/[;,]/)
    .map((e) => e.trim())
    .filter((e) => e && e.includes('@'));
}

function shouldRunSchedule_(cadence, targetDay, todayWeekday) {
  const c = String(cadence || 'off')
    .trim()
    .toLowerCase();
  if (c === 'daily') return true;
  if (c === 'weekly') {
    return (
      String(targetDay || 'monday')
        .trim()
        .toLowerCase() ===
      String(todayWeekday || '')
        .trim()
        .toLowerCase()
    );
  }
  return false;
}

function sendImmediateAlert_(category, subject, htmlBody, plainBody) {
  try {
    const cfg = getNotificationConfig_();
    let mode = 'off';
    let recipients = [];

    if (category === 'service') {
      mode = cfg.serviceMode;
      recipients = parseEmailList_(cfg.serviceEmails);
    } else if (category === 'fleet') {
      mode = cfg.fleetMode;
      recipients = parseEmailList_(cfg.fleetEmails);
    } else if (category === 'accident') {
      mode = cfg.accidentMode;
      recipients = parseEmailList_(cfg.accidentEmails);
    }

    if ((mode !== 'immediate' && mode !== 'both') || recipients.length === 0) return;

    const fullSubject = `[${cfg.marketName}] ${subject}`;
    MailApp.sendEmail({
      to: recipients.join(','),
      subject: fullSubject,
      body: plainBody,
      htmlBody: htmlBody
    });
  } catch (err) {
    console.error('Notification send failed (' + category + '): ' + err.message);
  }
}

function notifyServiceEvent(data, incidentId) {
  const severity = data.isOos ? 'OUT OF SERVICE (OOS)' : 'Maintenance Needed (Safe)';
  const badgeColor = data.isOos ? '#FF3B30' : '#FFCC00';
  const textColor = data.isOos ? '#FFFFFF' : '#000000';
  const subject = `${data.isOos ? 'ðŸš¨ OOS' : 'ðŸ”§ Service'}: ${data.cleanName || data.rentalId} â€” ${data.statusImpact || data.category}`;

  const htmlBody = `
    <div style="font-family:Arial,sans-serif; max-width:560px; color:#202124;">
      <div style="background:${badgeColor}; color:${textColor}; padding:12px 16px; border-radius:8px 8px 0 0; font-weight:bold; font-size:15px;">
        ${severity} â€” ${data.cleanName || data.rentalId} (${data.rentalId})
      </div>
      <div style="border:1px solid #e0e0e0; border-top:none; padding:16px; border-radius:0 0 8px 8px;">
        <p style="margin:0 0 8px;"><strong>Ticket ID:</strong> ${incidentId}</p>
        <p style="margin:0 0 8px;"><strong>Category:</strong> ${data.category || 'General'} | <strong>Impact Weight:</strong> -${data.impactWeight !== undefined ? data.impactWeight : 10} pts</p>
        <p style="margin:0 0 8px;"><strong>Issue:</strong> ${data.statusImpact || 'â€”'}</p>
        <p style="margin:0 0 8px;"><strong>Details:</strong> ${data.description || 'â€”'}</p>
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${data.loggedBy || 'System'}</p>
      </div>
    </div>`;

  const plainBody = `${severity}\nVan: ${data.cleanName} (${data.rentalId})\nTicket: ${incidentId}\nCategory: ${data.category}\nIssue: ${data.statusImpact}\nDetails: ${data.description}\nBy: ${data.loggedBy || 'System'}`;
  sendImmediateAlert_('service', subject, htmlBody, plainBody);
}

function notifyFleetEvent(eventType, data) {
  const labels = {
    ADDED: { icon: 'âž•', title: 'New Vehicle Added', color: '#34C759' },
    RETIRED: { icon: 'ðŸ›‘', title: 'Vehicle Retired', color: '#FF3B30' },
    REACTIVATED: { icon: 'ðŸ”„', title: 'Vehicle Returned to Service', color: '#00B8CC' }
  };
  const meta = labels[eventType] || { icon: 'ðŸš', title: 'Fleet Update', color: '#00B8CC' };
  const vanLabel = data.vanName || data.cleanName || data.rentalId;
  const subject = `${meta.icon} ${meta.title}: ${vanLabel} (${data.rentalId})`;

  const htmlBody = `
    <div style="font-family:Arial,sans-serif; max-width:560px; color:#202124;">
      <div style="background:${meta.color}; color:#ffffff; padding:12px 16px; border-radius:8px 8px 0 0; font-weight:bold; font-size:15px;">
        ${meta.icon} ${meta.title}
      </div>
      <div style="border:1px solid #e0e0e0; border-top:none; padding:16px; border-radius:0 0 8px 8px;">
        <p style="margin:0 0 8px;"><strong>Vehicle:</strong> ${vanLabel} (${data.rentalId})</p>
        ${data.makeModel ? `<p style="margin:0 0 8px;"><strong>Model / Type:</strong> ${data.makeModel} (${data.type || 'Van'})</p>` : ''}
        ${data.plate || data.licensePlate ? `<p style="margin:0 0 8px;"><strong>License Plate:</strong> ${data.plate || data.licensePlate}</p>` : ''}
        ${data.reason ? `<p style="margin:0 0 8px;"><strong>Reason:</strong> ${data.reason}</p>` : ''}
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${data.loggedBy || 'System'}</p>
      </div>
    </div>`;

  const plainBody = `${meta.title}\nVehicle: ${vanLabel} (${data.rentalId})\n${data.reason ? 'Reason: ' + data.reason + '\n' : ''}By: ${data.loggedBy || 'System'}`;
  sendImmediateAlert_('fleet', subject, htmlBody, plainBody);
}

function notifyAccidentEvent(data, accidentId, linkedTicketId) {
  const subject = `ðŸš¨ ACCIDENT REPORTED: ${data.cleanName || data.rentalId} â€” Driver: ${data.driver || 'Unknown'}`;
  const htmlBody = `
    <div style="font-family:Arial,sans-serif; max-width:560px; color:#202124;">
      <div style="background:#FF3B30; color:#ffffff; padding:12px 16px; border-radius:8px 8px 0 0; font-weight:bold; font-size:15px;">
        ðŸš¨ Vehicle Accident Report (${accidentId})
      </div>
      <div style="border:1px solid #e0e0e0; border-top:none; padding:16px; border-radius:0 0 8px 8px;">
        <p style="margin:0 0 8px;"><strong>Vehicle:</strong> ${data.cleanName || data.rentalId} (${data.rentalId})</p>
        <p style="margin:0 0 8px;"><strong>Driver:</strong> ${data.driver || 'Unknown'}</p>
        <p style="margin:0 0 8px;"><strong>Report Filed:</strong> ${data.reportFiled || 'No'}${data.reportNumber ? ' (#' + data.reportNumber + ')' : ''}</p>
        <p style="margin:0 0 8px;"><strong>Damage Location:</strong> ${data.damageLocation || 'â€”'}</p>
        <p style="margin:0 0 8px;"><strong>Details:</strong> ${data.description || 'â€”'}</p>
        <p style="margin:0 0 8px;"><strong>Status Impact:</strong> ${data.isOos ? 'Marked OUT OF SERVICE' : linkedTicketId ? 'Linked Service Ticket (' + linkedTicketId + ')' : 'Logged Only'}</p>
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${data.loggedBy || 'System'}</p>
      </div>
    </div>`;

  const plainBody = `ACCIDENT REPORT (${accidentId})\nVehicle: ${data.cleanName} (${data.rentalId})\nDriver: ${data.driver}\nReport Filed: ${data.reportFiled} ${data.reportNumber || ''}\nDamage: ${data.damageLocation}\nDetails: ${data.description}\nBy: ${data.loggedBy || 'System'}`;
  sendImmediateAlert_('accident', subject, htmlBody, plainBody);
}

/**
 * Evaluates and dispatches scheduled PM, Cleaning, Expirations, and Idle Rental emails.
 * Consolidates all due topics into 1 email per recipient. Also updates `_HQ_Snapshot` if enabled.
 *
 * @param {Object=} options { forceSend: false, weekdayOverride: '' }
 * @returns {Object} { emailsSent, snapshotUpdated }
 */
function sendScheduledFleetReports(options) {
  const opts = options || {};
  const forceSend = !!opts.forceSend;
  const cfg = getNotificationConfig_();
  const sched = cfg.scheduled;
  const now = new Date();
  const dateLabel = Utilities.formatDate(now, cfg.timezone, 'EEE, MMM d, yyyy');
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayWeekday = opts.weekdayOverride || weekdayNames[now.getDay()];

  let snapshotUpdated = false;
  let metrics = null;

  if (typeof getMarketFleetMetrics === 'function') {
    if (sched.hqAutoSnapshot && typeof writeHqSnapshot_ === 'function') {
      try {
        metrics = writeHqSnapshot_({ windowDays: 30, includeRetired: false });
        snapshotUpdated = true;
      } catch (e) {
        console.error('HQ snapshot failed: ' + e.message);
      }
    }
    if (!metrics) {
      metrics = getMarketFleetMetrics({ windowDays: 30, includeRetired: false });
    }
  }

  if (!metrics) return { emailsSent: 0, snapshotUpdated: snapshotUpdated };

  const recipientMap = {};
  const register = (rule, sectionKey) => {
    const due = forceSend ? rule.cadence !== 'off' : shouldRunSchedule_(rule.cadence, rule.day, todayWeekday);
    if (!due) return;
    parseEmailList_(rule.emails).forEach((email) => {
      const k = email.toLowerCase();
      if (!recipientMap[k]) recipientMap[k] = { email, sections: new Set() };
      recipientMap[k].sections.add(sectionKey);
    });
  };

  register(sched.pm, 'pm');
  register(sched.clean, 'clean');
  register(sched.expiry, 'expiry');
  register(sched.idle, 'idle');

  const recipients = Object.values(recipientMap);
  if (recipients.length === 0) return { emailsSent: 0, snapshotUpdated: snapshotUpdated };

  const vehicles = metrics.vehicles || [];

  // 1. PM Due / Overdue (Oil for ICE + Tire Rotation)
  const pmItems = [];
  vehicles.forEach((v) => {
    const dueParts = [];
    if (v.pm.oil.status === 'Overdue' || v.pm.oil.status === 'Due Soon') {
      dueParts.push(`Oil: <strong>${v.pm.oil.status}</strong> (Due ${v.pm.oil.nextDue})`);
    }
    if (v.pm.tireRotation.status === 'Overdue' || v.pm.tireRotation.status === 'Due Soon') {
      dueParts.push(`Tire Rotation: <strong>${v.pm.tireRotation.status}</strong> (Due ${v.pm.tireRotation.nextDue})`);
    }
    if (dueParts.length > 0) {
      pmItems.push(
        `<li><strong>${v.cleanName} (${v.rentalId})</strong> [${v.powertrain}] â€” ${dueParts.join(' | ')}</li>`
      );
    }
  });

  // 2. Cleaning & Detailing Schedule
  const cleanItems = vehicles
    .filter((v) => ['Overdue', 'Due Soon', 'Not Logged'].includes(v.pm.cleaning.status))
    .map(
      (v) =>
        `<li><strong>${v.cleanName} (${v.rentalId})</strong> â€” Last Cleaned: ${v.pm.cleaning.lastDate} (<strong>${v.pm.cleaning.status}</strong>)</li>`
    );

  // 3. Expiring Plates & Leases (<= 30 days)
  const expiryItems = [];
  vehicles.forEach((v) => {
    const expParts = [];
    if (v.plateExpiringSoon) expParts.push(`Plate expires <strong>${v.plateExpDate}</strong> (${v.plateDaysLeft}d)`);
    if (v.contractExpiringSoon)
      expParts.push(`Lease/Contract ends <strong>${v.contractEndDate}</strong> (${v.contractDaysLeft}d)`);
    if (expParts.length > 0) {
      expiryItems.push(
        `<li><strong>${v.cleanName} (${v.rentalId})</strong> [${v.ownershipType} / ${v.agency}] â€” ${expParts.join(' | ')}</li>`
      );
    }
  });

  // 4. Idle Rentals (<30% util) & Repeat Issues (>=3 tickets/90d)
  const idleItems = [];
  vehicles.forEach((v) => {
    const flagParts = [];
    if (v.idleRentalFlag)
      flagParts.push(`Idle Rental: <strong>${v.utilizationPct}% util</strong> (${v.shiftsCount} shifts / 30d)`);
    if (v.lemonFlag) flagParts.push(`Repeat Issues: <strong>${v.tickets90d} tickets in 90d</strong>`);
    if (flagParts.length > 0) {
      idleItems.push(
        `<li><strong>${v.cleanName} (${v.rentalId})</strong> [${v.agency}] â€” ${flagParts.join(' | ')}</li>`
      );
    }
  });

  let emailsSent = 0;

  recipients.forEach((rec) => {
    const blocks = [];
    let actionableCount = 0;

    if (rec.sections.has('pm')) {
      actionableCount += pmItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#00B8CC;">ðŸ”§ Preventive Maintenance Due / Overdue (${pmItems.length})</h3>
        ${pmItems.length ? `<ul style="margin:0; padding-left:18px;">${pmItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">All tracked vehicles are current on oil &amp; tire rotations.</p>'}
      `);
    }
    if (rec.sections.has('clean')) {
      actionableCount += cleanItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#00B8CC;">ðŸ§¼ Cleaning &amp; Detailing Schedule (${cleanItems.length})</h3>
        ${cleanItems.length ? `<ul style="margin:0; padding-left:18px;">${cleanItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">All active vehicles are clean and within schedule.</p>'}
      `);
    }
    if (rec.sections.has('expiry')) {
      actionableCount += expiryItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#FF3B30;">â° Expiring Plates &amp; Contracts â‰¤ 30 Days (${expiryItems.length})</h3>
        ${expiryItems.length ? `<ul style="margin:0; padding-left:18px;">${expiryItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No plates or contracts expiring in the next 30 days.</p>'}
      `);
    }
    if (rec.sections.has('idle')) {
      actionableCount += idleItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#d97706;">ðŸ’¸ Idle Rentals &amp; Repeat-Issue Radar (${idleItems.length})</h3>
        ${idleItems.length ? `<ul style="margin:0; padding-left:18px;">${idleItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No underutilized rentals or repeat-issue vehicles flagged.</p>'}
      `);
    }

    if (actionableCount === 0 && !forceSend) return;

    const s = metrics.summary;
    const htmlBody = `
      <div style="font-family:Arial,sans-serif; max-width:620px; color:#202124;">
        <h2 style="margin:0 0 4px;">${cfg.marketName} â€” Scheduled Fleet Action Report</h2>
        <div style="font-size:12px; color:#5f6368; margin-bottom:10px;">
          ${dateLabel} â€¢ Active Fleet: ${s.activeFleet} â€¢ Health: ${s.fleetHealthPct}% â€¢ 30d Util: ${s.avgUtilizationPct}% â€¢ PM Compliance: ${s.pmCompliancePct}%
        </div>
        <hr style="border:0; border-top:1px solid #e0e0e0;">
        ${blocks.join('')}
      </div>`;

    try {
      MailApp.sendEmail({
        to: rec.email,
        subject: `[${cfg.marketName}] Scheduled Fleet Report (${actionableCount} item${actionableCount === 1 ? '' : 's'}) â€” ${dateLabel}`,
        body: 'View this email in an HTML-capable client for your scheduled VEO fleet action report.',
        htmlBody: htmlBody
      });
      emailsSent += 1;
    } catch (err) {
      console.error('Scheduled fleet report failed for ' + rec.email + ': ' + err.message);
    }
  });

  return { emailsSent: emailsSent, snapshotUpdated: snapshotUpdated };
}

/**
 * Admin RPC: Manually run all enabled scheduled fleet alerts immediately (with forceSend).
 */
function triggerScheduledReportsNow(payload) {
  if (typeof checkSettingsAuth_ === 'function') {
    const auth = checkSettingsAuth_(payload && payload.adminPin);
    if (!auth.authorized) {
      throw new Error('Authorization failed. Valid Sheet Editor access or Admin PIN is required.');
    }
  }
  const res = sendScheduledFleetReports({ forceSend: true });
  if (typeof logAudit === 'function') {
    const actor = (payload && payload.triggeredBy) || Session.getActiveUser().getEmail() || 'Admin';
    logAudit(
      'MANUAL_SCHEDULE_RUN',
      'Notifications',
      'Scheduled',
      `By: ${actor} | Emails Sent: ${res.emailsSent} | HQ Snapshot: ${res.snapshotUpdated}`
    );
  }
  return { success: true, emailsSent: res.emailsSent, snapshotUpdated: res.snapshotUpdated };
}

/**
 * Scheduled Daily Digest â€” combines enabled categories per recipient so each person gets 1 email.
 * Also runs sendScheduledFleetReports() for PM, Cleaning, Expirations, Idle Rentals & HQ Snapshot.
 */
function sendDailyDigestEmail() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getNotificationConfig_();
  const now = new Date();
  const cutoffMs = now.getTime() - 24 * 60 * 60 * 1000;
  const dateLabel = Utilities.formatDate(now, cfg.timezone, 'EEE, MMM d, yyyy');

  const wantService = cfg.serviceMode === 'digest' || cfg.serviceMode === 'both';
  const wantFleet = cfg.fleetMode === 'digest' || cfg.fleetMode === 'both';
  const wantAccident = cfg.accidentMode === 'digest' || cfg.accidentMode === 'both';

  if (wantService || wantFleet || wantAccident) {
    const recipientMap = {};
    const register = (rawEmails, section) => {
      parseEmailList_(rawEmails).forEach((email) => {
        const key = email.toLowerCase();
        if (!recipientMap[key]) recipientMap[key] = { email, sections: new Set() };
        recipientMap[key].sections.add(section);
      });
    };
    if (wantService) register(cfg.serviceEmails, 'service');
    if (wantFleet) register(cfg.fleetEmails, 'fleet');
    if (wantAccident) register(cfg.accidentEmails, 'accident');

    const recipients = Object.values(recipientMap);
    if (recipients.length > 0) {
      const openTickets = [];
      const iSheet = ss.getSheetByName('Incidents_Service');
      if (iSheet && iSheet.getLastRow() > 1) {
        const iData = iSheet.getDataRange().getValues();
        for (let i = 1; i < iData.length; i++) {
          const r = iData[i];
          if (!r[0] || String(r[9] || '').trim() !== '') continue;
          openTickets.push(
            `<li><strong>${r[2]} (${r[3]})</strong> [${r[13] || 'Minor'}]: ${r[4]} â€” ${r[7] || r[5]}</li>`
          );
        }
      }

      const fleetChanges = [];
      const aSheet = ss.getSheetByName('Audit_Log');
      if (aSheet && aSheet.getLastRow() > 1) {
        const aData = aSheet.getDataRange().getValues();
        for (let i = aData.length - 1; i >= 1; i--) {
          const r = aData[i];
          const ts = r[1] instanceof Date ? r[1].getTime() : 0;
          if (ts < cutoffMs) continue;
          const act = String(r[3] || '').trim();
          if (['ADD_VEHICLE', 'RETIRE_VEHICLE', 'UNRETIRE_VEHICLE'].includes(act)) {
            fleetChanges.push(`<li><strong>${act.replace('_', ' ')}</strong> â€” ${r[5]}: ${r[6]}</li>`);
          }
        }
      }

      const recentAccidents = [];
      const accSheet = ss.getSheetByName('Accidents_Log');
      if (accSheet && accSheet.getLastRow() > 1) {
        const accData = accSheet.getDataRange().getValues();
        for (let i = accData.length - 1; i >= 1; i--) {
          const r = accData[i];
          const ts = r[11] instanceof Date ? r[11].getTime() : r[1] instanceof Date ? r[1].getTime() : 0;
          if (ts < cutoffMs) continue;
          recentAccidents.push(
            `<li><strong>${r[2]} (${r[3]})</strong> â€” Driver: ${r[4]} | Damage: ${r[7]} | Report: ${r[5]} ${r[6] || ''}</li>`
          );
        }
      }

      recipients.forEach((rec) => {
        const blocks = [];
        if (rec.sections.has('service')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#00B8CC;">ðŸ”§ Open Service Tickets (${openTickets.length})</h3>
            ${openTickets.length ? `<ul style="margin:0; padding-left:18px;">${openTickets.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No open service tickets.</p>'}
          `);
        }
        if (rec.sections.has('fleet')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#00B8CC;">ðŸš Fleet Additions &amp; Retirements (Last 24h: ${fleetChanges.length})</h3>
            ${fleetChanges.length ? `<ul style="margin:0; padding-left:18px;">${fleetChanges.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No vehicles added or retired in the last 24 hours.</p>'}
          `);
        }
        if (rec.sections.has('accident')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#FF3B30;">ðŸš¨ Accidents Reported (Last 24h: ${recentAccidents.length})</h3>
            ${recentAccidents.length ? `<ul style="margin:0; padding-left:18px;">${recentAccidents.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No accidents reported in the last 24 hours.</p>'}
          `);
        }

        const htmlBody = `
          <div style="font-family:Arial,sans-serif; max-width:600px; color:#202124;">
            <h2 style="margin:0 0 4px;">${cfg.marketName} â€” Daily Operations Digest</h2>
            <div style="font-size:12px; color:#5f6368; margin-bottom:12px;">${dateLabel} (${cfg.timezone})</div>
            <hr style="border:0; border-top:1px solid #e0e0e0;">
            ${blocks.join('')}
          </div>`;

        try {
          MailApp.sendEmail({
            to: rec.email,
            subject: `[${cfg.marketName}] Daily Fleet Digest â€” ${dateLabel}`,
            body: 'View this email in an HTML-capable client for the full daily fleet digest.',
            htmlBody: htmlBody
          });
        } catch (err) {
          console.error('Digest failed for ' + rec.email + ': ' + err.message);
        }
      });
    }
  }

  // Run scheduled PM, Cleaning, Expirations, Idle Rentals & HQ Snapshot
  sendScheduledFleetReports({ forceSend: false });
}

function setupDailyDigestTrigger() {
  const cfg = getNotificationConfig_();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'sendDailyDigestEmail') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('sendDailyDigestEmail')
    .timeBased()
    .everyDays(1)
    .atHour(cfg.digestHour)
    .inTimezone(cfg.timezone)
    .create();

  return { success: true, message: `Daily digest scheduled for ${cfg.digestHour}:00 (${cfg.timezone}).` };
}

function ensureDailyDigestTrigger_() {
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty('DIGEST_TRIGGER_INSTALLED') === 'true') return;
    const exists = ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'sendDailyDigestEmail');
    if (!exists) setupDailyDigestTrigger();
    props.setProperty('DIGEST_TRIGGER_INSTALLED', 'true');
  } catch (e) {
    console.warn('Auto-trigger check skipped: ' + e.message);
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    getNotificationConfig_,
    parseEmailList_,
    shouldRunSchedule_,
    sendImmediateAlert_,
    notifyServiceEvent,
    notifyFleetEvent,
    notifyAccidentEvent,
    sendScheduledFleetReports,
    triggerScheduledReportsNow,
    sendDailyDigestEmail,
    setupDailyDigestTrigger,
    ensureDailyDigestTrigger_
  };
}
