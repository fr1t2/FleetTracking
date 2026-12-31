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
    marketName: str('Market_Name', 'FleetTracking'),
    brandName: str('App_Brand_Name', 'FleetTracking'),
    accentColor: /^#[0-9a-f]{6}$/i.test(str('App_Accent_Color', '')) ? str('App_Accent_Color', '#00b8cc') : '#00b8cc',
    timezone: str('Timezone', tz),
    healthDefaultWeight: num('Health_Default_Weight', 10),
    serviceMode: str('Notify_Service_Mode', 'Off').toLowerCase(),
    serviceEmails: str('Notify_Service_Emails', ''),
    fleetMode: str('Notify_Fleet_Mode', 'Off').toLowerCase(),
    fleetEmails: str('Notify_Fleet_Emails', ''),
    accidentMode: str('Notify_Accident_Mode', 'Off').toLowerCase(),
    accidentEmails: str('Notify_Accident_Emails', ''),
    techMode: str('Notify_Tech_Mode', 'Off').toLowerCase(),
    techEmails: str('Notify_Tech_Emails', ''),
    digestHour: Math.max(0, Math.min(23, Math.floor(num('Notify_Digest_Hour', 7)))),
    dashboardUrl: str('Notify_Dashboard_Url', ''),
    emailHeaderTitle: str('Notify_Email_Header_Title', ''),
    emailLogoUrl: str('Notify_Email_Logo_Url', ''),
    emailIntroText: str('Notify_Email_Intro_Text', ''),
    emailFooterText: str('Notify_Email_Footer_Text', ''),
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
      tech: {
        cadence: str('Sched_Tech_Cadence', 'Off').toLowerCase(),
        day: str('Sched_Tech_Day', 'Monday'),
        emails: str('Sched_Tech_Emails', '')
      },
      hqAutoSnapshot: str('HQ_Auto_Snapshot', 'TRUE').toLowerCase() !== 'false'
    }
  };
}

function escapeEmailHtml_(val) {
  return String(val === undefined || val === null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getDashboardBaseUrl_(cfg) {
  const override = cfg && cfg.dashboardUrl ? String(cfg.dashboardUrl).trim() : '';
  if (override) return override.replace(/[?&]+$/, '');
  try {
    if (typeof ScriptApp !== 'undefined' && ScriptApp.getService) {
      const svc = ScriptApp.getService();
      const url = svc && svc.getUrl ? svc.getUrl() : '';
      if (url)
        return String(url)
          .trim()
          .replace(/[?&]+$/, '');
    }
  } catch (e) {
    // Ignore when Web App URL is unavailable
  }
  return '';
}

function buildDeepLinkUrl_(baseUrl, params) {
  const cleanBase = String(baseUrl || '').trim();
  if (!cleanBase) return '';
  const pairs = [];
  if (params && typeof params === 'object') {
    Object.keys(params).forEach((k) => {
      const v = params[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v).trim())}`);
      }
    });
  }
  if (pairs.length === 0) return cleanBase;
  return `${cleanBase}${cleanBase.includes('?') ? '&' : '?'}${pairs.join('&')}`;
}

function buildEmailChrome_(cfg, defaultTitle, accentColor, subtitleHtml, bodyHtml) {
  const accent = accentColor || '#00B8CC';
  const baseUrl = getDashboardBaseUrl_(cfg);
  const dashUrl = buildDeepLinkUrl_(baseUrl, { view: 'dashboard' });
  const headerTitle = escapeEmailHtml_((cfg && cfg.emailHeaderTitle) || defaultTitle);
  const brandLabel = escapeEmailHtml_((cfg && cfg.brandName) || 'FleetTracking');
  const brandAccent = escapeEmailHtml_((cfg && cfg.accentColor) || '#00B8CC');
  const marketTag =
    cfg && cfg.marketName
      ? `${escapeEmailHtml_(cfg.marketName)}${cfg.marketId ? ' (' + escapeEmailHtml_(cfg.marketId) + ')' : ''}`
      : brandLabel;
  const logoHtml =
    cfg && cfg.emailLogoUrl
      ? `<div style="margin-bottom:8px;"><img src="${escapeEmailHtml_(cfg.emailLogoUrl)}" alt="Logo" style="max-height:38px; max-width:180px; display:block;" /></div>`
      : '';
  const introHtml =
    cfg && cfg.emailIntroText
      ? `<div style="background:#f8fafc; border-left:3px solid ${accent}; padding:10px 14px; margin:0 0 14px; font-size:13px; color:#334155; border-radius:4px;">${escapeEmailHtml_(cfg.emailIntroText)}</div>`
      : '';
  const customFooter =
    cfg && cfg.emailFooterText
      ? `<div style="margin-bottom:6px; color:#334155; font-size:12px;">${escapeEmailHtml_(cfg.emailFooterText)}</div>`
      : '';
  const dashBtnHtml = dashUrl
    ? `<a href="${escapeEmailHtml_(dashUrl)}" style="display:inline-block; background:${brandAccent}; color:#ffffff; text-decoration:none; padding:8px 14px; border-radius:6px; font-size:12px; font-weight:bold; white-space:nowrap;">Open ${brandLabel} →</a>`
    : '';

  return `
    <div style="background:#f1f5f9; padding:18px 12px; font-family:Arial,Helvetica,sans-serif; color:#0f172a;">
      <table role="presentation" cellpadding="0" border="0" width="100%" style="border-collapse:collapse; max-width:620px; margin:0 auto; background:#ffffff; border-radius:10px; border:1px solid #e2e8f0; overflow:hidden;">
        <tr>
          <td style="border-top:4px solid ${accent}; background:#0f172a; padding:16px 20px;">
            ${logoHtml}
            <table role="presentation" cellpadding="0" border="0" width="100%" style="border-collapse:collapse;">
              <tr>
                <td style="vertical-align:middle; padding-right:12px;">
                  <div style="font-size:10px; font-weight:bold; text-transform:uppercase; letter-spacing:0.08em; color:#38bdf8; margin-bottom:4px;">${marketTag}</div>
                  <h2 style="margin:0; font-size:18px; line-height:1.25; color:#ffffff;">${headerTitle}</h2>
                </td>
                ${dashBtnHtml ? `<td style="vertical-align:middle; text-align:right; width:1%;">${dashBtnHtml}</td>` : ''}
              </tr>
            </table>
          </td>
        </tr>
        ${subtitleHtml ? `<tr><td style="background:#f8fafc; border-bottom:1px solid #e2e8f0; padding:9px 20px; font-size:12px; color:#475569;">${subtitleHtml}</td></tr>` : ''}
        <tr>
          <td style="padding:18px 20px;">
            ${introHtml}
            ${bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="background:#f8fafc; border-top:1px solid #e2e8f0; padding:12px 20px; font-size:11.5px; color:#64748b;">
            ${customFooter}
            <div>Automated notification from <strong>${brandLabel}</strong> &bull; ${marketTag}${cfg && cfg.timezone ? ' &bull; ' + escapeEmailHtml_(cfg.timezone) : ''}</div>
          </td>
        </tr>
      </table>
    </div>`;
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
    } else if (category === 'tech') {
      mode = cfg.techMode;
      recipients = parseEmailList_(cfg.techEmails);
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
  const cfg = getNotificationConfig_();
  const baseUrl = getDashboardBaseUrl_(cfg);
  const vanLink = buildDeepLinkUrl_(baseUrl, { openVan: data.rentalId, tab: 'service', ticketId: incidentId });
  const dashLink = buildDeepLinkUrl_(baseUrl, { view: 'dashboard' });

  const severity = data.isOos ? 'OUT OF SERVICE (OOS)' : 'Maintenance Needed (Safe)';
  const badgeColor = data.isOos ? '#FF3B30' : '#FFCC00';
  const textColor = data.isOos ? '#FFFFFF' : '#000000';
  const subject = `${data.isOos ? '🚨 OOS' : '🔧 Service'}: ${data.cleanName || data.rentalId} — ${data.statusImpact || data.category}`;

  const actionLinks = [
    vanLink
      ? `<a href="${escapeEmailHtml_(vanLink)}" style="display:inline-block; background:#00B8CC; color:#ffffff; text-decoration:none; padding:7px 12px; border-radius:6px; font-size:12px; font-weight:bold; margin-right:8px;">Open Vehicle Service Record →</a>`
      : '',
    dashLink
      ? `<a href="${escapeEmailHtml_(dashLink)}" style="display:inline-block; border:1px solid #d0d7de; color:#202124; text-decoration:none; padding:6px 12px; border-radius:6px; font-size:12px; font-weight:bold;">Open Dashboard</a>`
      : ''
  ]
    .filter(Boolean)
    .join('');

  const cardHtml = `
    <div style="border:1px solid #e0e0e0; border-radius:8px; overflow:hidden;">
      <div style="background:${badgeColor}; color:${textColor}; padding:12px 16px; font-weight:bold; font-size:15px;">
        ${severity} — ${escapeEmailHtml_(data.cleanName || data.rentalId)} (${escapeEmailHtml_(data.rentalId)})
      </div>
      <div style="padding:16px;">
        <p style="margin:0 0 8px;"><strong>Ticket ID:</strong> ${escapeEmailHtml_(incidentId)}</p>
        <p style="margin:0 0 8px;"><strong>Category:</strong> ${escapeEmailHtml_(data.category || 'General')} | <strong>Impact Weight:</strong> -${data.impactWeight !== undefined ? data.impactWeight : 10} pts</p>
        <p style="margin:0 0 8px;"><strong>Issue:</strong> ${escapeEmailHtml_(data.statusImpact || '—')}</p>
        <p style="margin:0 0 8px;"><strong>Details:</strong> ${escapeEmailHtml_(data.description || '—')}</p>
        ${actionLinks ? `<div style="margin:14px 0 4px;">${actionLinks}</div>` : ''}
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${escapeEmailHtml_(data.loggedBy || 'System')}</p>
      </div>
    </div>`;

  const htmlBody = buildEmailChrome_(cfg, `${cfg.marketName} — Service Alert`, badgeColor, '', cardHtml);
  const plainBody = `${severity}\nVan: ${data.cleanName} (${data.rentalId})\nTicket: ${incidentId}\nCategory: ${data.category}\nIssue: ${data.statusImpact}\nDetails: ${data.description}\nBy: ${data.loggedBy || 'System'}${vanLink ? '\nService Record: ' + vanLink : ''}${dashLink ? '\nDashboard: ' + dashLink : ''}`;
  sendImmediateAlert_('service', subject, htmlBody, plainBody);
}

function notifyFleetEvent(eventType, data) {
  const cfg = getNotificationConfig_();
  const baseUrl = getDashboardBaseUrl_(cfg);
  const vanLink = buildDeepLinkUrl_(baseUrl, { openVan: data.rentalId });
  const dashLink = buildDeepLinkUrl_(baseUrl, { view: 'dashboard' });

  const labels = {
    ADDED: { icon: '➕', title: 'New Vehicle Added', color: '#34C759' },
    RETIRED: { icon: '🛑', title: 'Vehicle Retired', color: '#FF3B30' },
    REACTIVATED: { icon: '🔄', title: 'Vehicle Returned to Service', color: '#00B8CC' }
  };
  const meta = labels[eventType] || { icon: '🚐', title: 'Fleet Update', color: '#00B8CC' };
  const vanLabel = data.vanName || data.cleanName || data.rentalId;
  const subject = `${meta.icon} ${meta.title}: ${vanLabel} (${data.rentalId})`;

  const cardHtml = `
    <div style="border:1px solid #e0e0e0; border-radius:8px; overflow:hidden;">
      <div style="background:${meta.color}; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">
        ${meta.icon} ${meta.title}
      </div>
      <div style="padding:16px;">
        <p style="margin:0 0 8px;"><strong>Vehicle:</strong> ${escapeEmailHtml_(vanLabel)} (${escapeEmailHtml_(data.rentalId)})</p>
        ${data.makeModel ? `<p style="margin:0 0 8px;"><strong>Model / Type:</strong> ${escapeEmailHtml_(data.makeModel)} (${escapeEmailHtml_(data.type || 'Van')})</p>` : ''}
        ${data.plate || data.licensePlate ? `<p style="margin:0 0 8px;"><strong>License Plate:</strong> ${escapeEmailHtml_(data.plate || data.licensePlate)}</p>` : ''}
        ${data.reason ? `<p style="margin:0 0 8px;"><strong>Reason:</strong> ${escapeEmailHtml_(data.reason)}</p>` : ''}
        ${vanLink ? `<div style="margin:14px 0 4px;"><a href="${escapeEmailHtml_(vanLink)}" style="display:inline-block; background:#00B8CC; color:#ffffff; text-decoration:none; padding:7px 12px; border-radius:6px; font-size:12px; font-weight:bold;">Open Vehicle Details →</a></div>` : ''}
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${escapeEmailHtml_(data.loggedBy || 'System')}</p>
      </div>
    </div>`;

  const htmlBody = buildEmailChrome_(cfg, `${cfg.marketName} — Fleet Update`, meta.color, '', cardHtml);
  const plainBody = `${meta.title}\nVehicle: ${vanLabel} (${data.rentalId})\n${data.reason ? 'Reason: ' + data.reason + '\n' : ''}By: ${data.loggedBy || 'System'}${vanLink ? '\nVehicle: ' + vanLink : ''}${dashLink ? '\nDashboard: ' + dashLink : ''}`;
  sendImmediateAlert_('fleet', subject, htmlBody, plainBody);
}

function notifyAccidentEvent(data, accidentId, linkedTicketId) {
  const cfg = getNotificationConfig_();
  const baseUrl = getDashboardBaseUrl_(cfg);
  const vanLink = buildDeepLinkUrl_(baseUrl, {
    openVan: data.rentalId,
    tab: 'service',
    ticketId: linkedTicketId || ''
  });
  const dashLink = buildDeepLinkUrl_(baseUrl, { view: 'dashboard' });

  const subject = `🚨 ACCIDENT REPORTED: ${data.cleanName || data.rentalId} — Driver: ${data.driver || 'Unknown'}`;
  const cardHtml = `
    <div style="border:1px solid #e0e0e0; border-radius:8px; overflow:hidden;">
      <div style="background:#FF3B30; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">
        🚨 Vehicle Accident Report (${escapeEmailHtml_(accidentId)})
      </div>
      <div style="padding:16px;">
        <p style="margin:0 0 8px;"><strong>Vehicle:</strong> ${escapeEmailHtml_(data.cleanName || data.rentalId)} (${escapeEmailHtml_(data.rentalId)})</p>
        <p style="margin:0 0 8px;"><strong>Driver:</strong> ${escapeEmailHtml_(data.driver || 'Unknown')}</p>
        <p style="margin:0 0 8px;"><strong>Report Filed:</strong> ${escapeEmailHtml_(data.reportFiled || 'No')}${data.reportNumber ? ' (#' + escapeEmailHtml_(data.reportNumber) + ')' : ''}</p>
        <p style="margin:0 0 8px;"><strong>Damage Location:</strong> ${escapeEmailHtml_(data.damageLocation || '—')}</p>
        <p style="margin:0 0 8px;"><strong>Details:</strong> ${escapeEmailHtml_(data.description || '—')}</p>
        <p style="margin:0 0 8px;"><strong>Status Impact:</strong> ${data.isOos ? 'Marked OUT OF SERVICE' : linkedTicketId ? 'Linked Service Ticket (' + escapeEmailHtml_(linkedTicketId) + ')' : 'Logged Only'}</p>
        ${vanLink ? `<div style="margin:14px 0 4px;"><a href="${escapeEmailHtml_(vanLink)}" style="display:inline-block; background:#00B8CC; color:#ffffff; text-decoration:none; padding:7px 12px; border-radius:6px; font-size:12px; font-weight:bold;">Open Vehicle Service &amp; Accident Log →</a></div>` : ''}
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${escapeEmailHtml_(data.loggedBy || 'System')}</p>
      </div>
    </div>`;

  const htmlBody = buildEmailChrome_(cfg, `${cfg.marketName} — Accident Report`, '#FF3B30', '', cardHtml);
  const plainBody = `ACCIDENT REPORT (${accidentId})\nVehicle: ${data.cleanName} (${data.rentalId})\nDriver: ${data.driver}\nReport Filed: ${data.reportFiled} ${data.reportNumber || ''}\nDamage: ${data.damageLocation}\nDetails: ${data.description}\nBy: ${data.loggedBy || 'System'}${vanLink ? '\nVehicle: ' + vanLink : ''}${dashLink ? '\nDashboard: ' + dashLink : ''}`;
  sendImmediateAlert_('accident', subject, htmlBody, plainBody);
}

function notifyTechEvent(eventType, data) {
  const cfg = getNotificationConfig_();
  const baseUrl = getDashboardBaseUrl_(cfg);
  const techName = (data && data.techName) || 'Unknown Technician';
  const techLink = buildDeepLinkUrl_(baseUrl, { openTech: techName });
  const dashLink = buildDeepLinkUrl_(baseUrl, { view: 'dashboard' });

  const labels = {
    ATTENDANCE: { icon: '🩺', title: `Attendance: ${(data && data.status) || 'Call-Off'}`, color: '#d97706' },
    SAMSARA_VIOLATION: { icon: '🚨', title: 'Samsara Violation Logged', color: '#FF3B30' },
    RESTRICTION: { icon: '🛑', title: 'Driving Restriction Added', color: '#FF3B30' },
    DEACTIVATION: { icon: '🚫', title: 'Technician Deactivated', color: '#5f6368' }
  };
  const meta = labels[eventType] || { icon: '👤', title: 'Technician Update', color: '#00B8CC' };
  const subject = `${meta.icon} ${meta.title}: ${techName}`;

  const detailText = (data && (data.reason || data.note || data.notes || data.hrStatus)) || '—';
  const cardHtml = `
    <div style="border:1px solid #e0e0e0; border-radius:8px; overflow:hidden;">
      <div style="background:${meta.color}; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">
        ${meta.icon} ${escapeEmailHtml_(meta.title)}
      </div>
      <div style="padding:16px;">
        <p style="margin:0 0 8px;"><strong>Technician:</strong> ${escapeEmailHtml_(techName)}</p>
        ${data && data.shift ? `<p style="margin:0 0 8px;"><strong>Shift:</strong> ${escapeEmailHtml_(data.shift)}</p>` : ''}
        ${data && data.status ? `<p style="margin:0 0 8px;"><strong>Status:</strong> ${escapeEmailHtml_(data.status)}</p>` : ''}
        <p style="margin:0 0 8px;"><strong>Details / Reason:</strong> ${escapeEmailHtml_(detailText)}</p>
        ${techLink ? `<div style="margin:14px 0 4px;"><a href="${escapeEmailHtml_(techLink)}" style="display:inline-block; background:#00B8CC; color:#ffffff; text-decoration:none; padding:7px 12px; border-radius:6px; font-size:12px; font-weight:bold;">Open Technician Profile →</a></div>` : ''}
        <p style="margin:12px 0 0; font-size:12px; color:#5f6368;">Logged by: ${escapeEmailHtml_((data && data.loggedBy) || 'System')}</p>
      </div>
    </div>`;

  const htmlBody = buildEmailChrome_(cfg, `${cfg.marketName} — Technician Alert`, meta.color, '', cardHtml);
  const plainBody = `${meta.title}\nTechnician: ${techName}\nDetails: ${detailText}\nBy: ${(data && data.loggedBy) || 'System'}${techLink ? '\nTechnician: ' + techLink : ''}${dashLink ? '\nDashboard: ' + dashLink : ''}`;
  sendImmediateAlert_('tech', subject, htmlBody, plainBody);
}

function collectTechComplianceItems_(ss, cutoffMs, baseUrl) {
  const items = [];
  if (!ss) return items;

  const techLinkHtml = (techName) => {
    const url = buildDeepLinkUrl_(baseUrl, { openTech: techName });
    return url
      ? `<a href="${escapeEmailHtml_(url)}" style="color:#008299; font-weight:bold; text-decoration:none;">${escapeEmailHtml_(techName)}</a>`
      : `<strong>${escapeEmailHtml_(techName)}</strong>`;
  };

  // 1. Sick / NCNS / Call-offs from Attendance_Log within window
  const aSheet = ss.getSheetByName('Attendance_Log');
  if (aSheet && aSheet.getLastRow() > 1) {
    const aData = aSheet.getDataRange().getValues();
    for (let i = aData.length - 1; i >= 1; i--) {
      const r = aData[i];
      if (!r[2]) continue;
      const status = String(r[4] || '').trim();
      if (!status || status.toLowerCase().includes('reverted')) continue;
      const d = r[0] instanceof Date ? r[0] : new Date(String(r[0] || '').trim());
      const ts = !isNaN(d.getTime()) ? d.getTime() : 0;
      if (cutoffMs && ts && ts < cutoffMs) continue;
      const dateTxt =
        r[0] instanceof Date
          ? Utilities.formatDate(r[0], Session.getScriptTimeZone(), 'yyyy-MM-dd')
          : String(r[0] || '');
      items.push(
        `<li>🩺 <strong>${escapeEmailHtml_(status)}</strong> — ${techLinkHtml(r[2])} (${escapeEmailHtml_(r[3] || 'Shift')}, ${escapeEmailHtml_(dateTxt)})${r[5] ? ': ' + escapeEmailHtml_(r[5]) : ''}</li>`
      );
    }
  }

  // 2. Active Samsara Violations
  const sSheet = ss.getSheetByName('Samsara_Log');
  if (sSheet && sSheet.getLastRow() > 1) {
    const sData = sSheet.getDataRange().getValues();
    for (let i = sData.length - 1; i >= 1; i--) {
      const r = sData[i];
      if (
        !r[0] ||
        String(r[2] || '')
          .trim()
          .toLowerCase() !== 'active'
      )
        continue;
      items.push(
        `<li>🚨 <strong>Active Samsara Violation</strong> — ${techLinkHtml(r[1])}: ${escapeEmailHtml_(r[4] || '—')}</li>`
      );
    }
  }

  // 3. Active Driving Restrictions
  const rSheet = ss.getSheetByName('Restriction_Log');
  if (rSheet && rSheet.getLastRow() > 1) {
    const rData = rSheet.getDataRange().getValues();
    for (let i = rData.length - 1; i >= 1; i--) {
      const r = rData[i];
      if (
        !r[0] ||
        String(r[2] || '')
          .trim()
          .toLowerCase() !== 'active'
      )
        continue;
      items.push(
        `<li>🛑 <strong>Driving Restriction</strong> — ${techLinkHtml(r[1])}: ${escapeEmailHtml_(r[4] || '—')}</li>`
      );
    }
  }

  // 4. Recent Deactivations from Audit_Log within window
  const audSheet = ss.getSheetByName('Audit_Log');
  if (audSheet && audSheet.getLastRow() > 1) {
    const audData = audSheet.getDataRange().getValues();
    for (let i = audData.length - 1; i >= 1; i--) {
      const r = audData[i];
      if (String(r[3] || '').trim() !== 'DEACTIVATE_TECH') continue;
      const ts = r[1] instanceof Date ? r[1].getTime() : 0;
      if (cutoffMs && ts && ts < cutoffMs) continue;
      items.push(
        `<li>🚫 <strong>Deactivated</strong> — ${techLinkHtml(r[5] || 'Tech')}: ${escapeEmailHtml_(r[6] || '')}</li>`
      );
    }
  }

  return items;
}

/**
 * Evaluates and dispatches scheduled PM, Cleaning, Expirations, Idle Rental, and Technician Compliance emails.
 * Consolidates all due topics into 1 email per recipient. Also updates `_HQ_Snapshot` if enabled.
 *
 * @param {Object=} options { forceSend: false, weekdayOverride: '' }
 * @returns {Object} { emailsSent, snapshotUpdated }
 */
function sendScheduledFleetReports(options) {
  const opts = options || {};
  const forceSend = !!opts.forceSend;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getNotificationConfig_();
  const sched = cfg.scheduled;
  const baseUrl = getDashboardBaseUrl_(cfg);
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
  register(sched.tech, 'tech');

  const recipients = Object.values(recipientMap);
  if (recipients.length === 0) return { emailsSent: 0, snapshotUpdated: snapshotUpdated };

  const vanLabelHtml = (v, tab) => {
    const label = `${escapeEmailHtml_(v.cleanName)} (${escapeEmailHtml_(v.rentalId)})`;
    const url = buildDeepLinkUrl_(baseUrl, tab ? { openVan: v.rentalId, tab } : { openVan: v.rentalId });
    return url
      ? `<a href="${escapeEmailHtml_(url)}" style="color:#008299; font-weight:bold; text-decoration:none;">${label}</a>`
      : `<strong>${label}</strong>`;
  };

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
        `<li>${vanLabelHtml(v, 'service')} [${escapeEmailHtml_(v.powertrain)}] — ${dueParts.join(' | ')}</li>`
      );
    }
  });

  // 2. Cleaning & Detailing Schedule
  const cleanItems = vehicles
    .filter((v) => ['Overdue', 'Due Soon', 'Not Logged'].includes(v.pm.cleaning.status))
    .map(
      (v) =>
        `<li>${vanLabelHtml(v, 'service')} — Last Cleaned: ${escapeEmailHtml_(v.pm.cleaning.lastDate)} (<strong>${escapeEmailHtml_(v.pm.cleaning.status)}</strong>)</li>`
    );

  // 3. Expiring Plates & Leases (<= 30 days)
  const expiryItems = [];
  vehicles.forEach((v) => {
    const expParts = [];
    if (v.plateExpiringSoon)
      expParts.push(`Plate expires <strong>${escapeEmailHtml_(v.plateExpDate)}</strong> (${v.plateDaysLeft}d)`);
    if (v.contractExpiringSoon)
      expParts.push(
        `Lease/Contract ends <strong>${escapeEmailHtml_(v.contractEndDate)}</strong> (${v.contractDaysLeft}d)`
      );
    if (expParts.length > 0) {
      expiryItems.push(
        `<li>${vanLabelHtml(v, '')} [${escapeEmailHtml_(v.ownershipType)} / ${escapeEmailHtml_(v.agency)}] — ${expParts.join(' | ')}</li>`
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
        `<li>${vanLabelHtml(v, 'service')} [${escapeEmailHtml_(v.agency)}] — ${flagParts.join(' | ')}</li>`
      );
    }
  });

  // 5. Technician Compliance & Attendance (7-day window for weekly, 24h for daily)
  const techCutoffMs =
    sched.tech && sched.tech.cadence === 'daily'
      ? now.getTime() - 24 * 60 * 60 * 1000
      : now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const techItems = collectTechComplianceItems_(ss, techCutoffMs, baseUrl);

  let emailsSent = 0;

  recipients.forEach((rec) => {
    const blocks = [];
    let actionableCount = 0;

    if (rec.sections.has('pm')) {
      actionableCount += pmItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#00B8CC;">🔧 Preventive Maintenance Due / Overdue (${pmItems.length})</h3>
        ${pmItems.length ? `<ul style="margin:0; padding-left:18px;">${pmItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">All tracked vehicles are current on oil &amp; tire rotations.</p>'}
      `);
    }
    if (rec.sections.has('clean')) {
      actionableCount += cleanItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#00B8CC;">🧼 Cleaning &amp; Detailing Schedule (${cleanItems.length})</h3>
        ${cleanItems.length ? `<ul style="margin:0; padding-left:18px;">${cleanItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">All active vehicles are clean and within schedule.</p>'}
      `);
    }
    if (rec.sections.has('expiry')) {
      actionableCount += expiryItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#FF3B30;">⏰ Expiring Plates &amp; Contracts ≤ 30 Days (${expiryItems.length})</h3>
        ${expiryItems.length ? `<ul style="margin:0; padding-left:18px;">${expiryItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No plates or contracts expiring in the next 30 days.</p>'}
      `);
    }
    if (rec.sections.has('idle')) {
      actionableCount += idleItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#d97706;">💸 Idle Rentals &amp; Repeat-Issue Radar (${idleItems.length})</h3>
        ${idleItems.length ? `<ul style="margin:0; padding-left:18px;">${idleItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No underutilized rentals or repeat-issue vehicles flagged.</p>'}
      `);
    }
    if (rec.sections.has('tech')) {
      actionableCount += techItems.length;
      blocks.push(`
        <h3 style="margin:14px 0 6px; color:#d97706;">👤 Technician Attendance &amp; Compliance (${techItems.length})</h3>
        ${techItems.length ? `<ul style="margin:0; padding-left:18px;">${techItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No active violations, restrictions, or recent attendance/deactivation events.</p>'}
      `);
    }

    if (actionableCount === 0 && !forceSend) return;

    const s = metrics.summary;
    const subtitle = `${dateLabel} • Active Fleet: ${s.activeFleet} • Health: ${s.fleetHealthPct}% • 30d Util: ${s.avgUtilizationPct}% • PM Compliance: ${s.pmCompliancePct}%`;
    const htmlBody = buildEmailChrome_(
      cfg,
      `${cfg.marketName} — Scheduled Fleet Action Report`,
      '#00B8CC',
      subtitle,
      blocks.join('')
    );

    try {
      MailApp.sendEmail({
        to: rec.email,
        subject: `[${cfg.marketName}] Scheduled Fleet Report (${actionableCount} item${actionableCount === 1 ? '' : 's'}) — ${dateLabel}`,
        body: 'View this email in an HTML-capable client for your scheduled fleet action report.',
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
 * Scheduled Daily Digest — combines enabled categories per recipient so each person gets 1 email.
 * Also runs sendScheduledFleetReports() for PM, Cleaning, Expirations, Idle Rentals, Tech Compliance & HQ Snapshot.
 */
function sendDailyDigestEmail() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = getNotificationConfig_();
  const baseUrl = getDashboardBaseUrl_(cfg);
  const now = new Date();
  const cutoffMs = now.getTime() - 24 * 60 * 60 * 1000;
  const dateLabel = Utilities.formatDate(now, cfg.timezone, 'EEE, MMM d, yyyy');

  const wantService = cfg.serviceMode === 'digest' || cfg.serviceMode === 'both';
  const wantFleet = cfg.fleetMode === 'digest' || cfg.fleetMode === 'both';
  const wantAccident = cfg.accidentMode === 'digest' || cfg.accidentMode === 'both';
  const wantTech = cfg.techMode === 'digest' || cfg.techMode === 'both';

  if (wantService || wantFleet || wantAccident || wantTech) {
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
    if (wantTech) register(cfg.techEmails, 'tech');

    const vanLink = (label, rentalId, tab, ticketId) => {
      const url = buildDeepLinkUrl_(baseUrl, { openVan: rentalId, tab: tab || '', ticketId: ticketId || '' });
      return url
        ? `<a href="${escapeEmailHtml_(url)}" style="color:#008299; font-weight:bold; text-decoration:none;">${escapeEmailHtml_(label)}</a>`
        : `<strong>${escapeEmailHtml_(label)}</strong>`;
    };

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
            `<li>${vanLink(`${r[2]} (${r[3]})`, r[3], 'service', r[0])} [${escapeEmailHtml_(r[13] || 'Minor')}]: ${escapeEmailHtml_(r[4])} — ${escapeEmailHtml_(r[7] || r[5])}</li>`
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
            fleetChanges.push(
              `<li><strong>${escapeEmailHtml_(act.replace('_', ' '))}</strong> — ${vanLink(r[5], r[5], '')}: ${escapeEmailHtml_(r[6])}</li>`
            );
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
            `<li>${vanLink(`${r[2]} (${r[3]})`, r[3], 'service')} — Driver: ${escapeEmailHtml_(r[4])} | Damage: ${escapeEmailHtml_(r[7])} | Report: ${escapeEmailHtml_(r[5])} ${escapeEmailHtml_(r[6] || '')}</li>`
          );
        }
      }

      const techComplianceItems = wantTech ? collectTechComplianceItems_(ss, cutoffMs, baseUrl) : [];

      recipients.forEach((rec) => {
        const blocks = [];
        if (rec.sections.has('service')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#00B8CC;">🔧 Open Service Tickets (${openTickets.length})</h3>
            ${openTickets.length ? `<ul style="margin:0; padding-left:18px;">${openTickets.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No open service tickets.</p>'}
          `);
        }
        if (rec.sections.has('fleet')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#00B8CC;">🚐 Fleet Additions &amp; Retirements (Last 24h: ${fleetChanges.length})</h3>
            ${fleetChanges.length ? `<ul style="margin:0; padding-left:18px;">${fleetChanges.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No vehicles added or retired in the last 24 hours.</p>'}
          `);
        }
        if (rec.sections.has('accident')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#FF3B30;">🚨 Accidents Reported (Last 24h: ${recentAccidents.length})</h3>
            ${recentAccidents.length ? `<ul style="margin:0; padding-left:18px;">${recentAccidents.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No accidents reported in the last 24 hours.</p>'}
          `);
        }
        if (rec.sections.has('tech')) {
          blocks.push(`
            <h3 style="margin:14px 0 6px; color:#d97706;">👤 Technician Attendance &amp; Compliance (${techComplianceItems.length})</h3>
            ${techComplianceItems.length ? `<ul style="margin:0; padding-left:18px;">${techComplianceItems.join('')}</ul>` : '<p style="margin:0; color:#5f6368;">No technician attendance, violation, restriction, or deactivation events.</p>'}
          `);
        }

        const htmlBody = buildEmailChrome_(
          cfg,
          `${cfg.marketName} — Daily Operations Digest`,
          '#00B8CC',
          `${dateLabel} (${cfg.timezone})`,
          blocks.join('')
        );

        try {
          MailApp.sendEmail({
            to: rec.email,
            subject: `[${cfg.marketName}] Daily Fleet Digest — ${dateLabel}`,
            body: 'View this email in an HTML-capable client for the full daily fleet digest.',
            htmlBody: htmlBody
          });
        } catch (err) {
          console.error('Digest failed for ' + rec.email + ': ' + err.message);
        }
      });
    }
  }

  // Run scheduled PM, Cleaning, Expirations, Idle Rentals, Tech Compliance & HQ Snapshot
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

/**
 * Admin RPC: Send a test email for any single notification type or all notifications.
 */
function sendTestNotification(payload) {
  if (typeof checkSettingsAuth_ === 'function') {
    const auth = checkSettingsAuth_(payload && payload.adminPin);
    if (!auth.authorized) {
      throw new Error('Authorization failed. Valid Sheet Editor access or Admin PIN is required.');
    }
  }

  const baseCfg = getNotificationConfig_();
  const ov = (payload && payload.brandingOverride) || {};
  const cfg = {
    ...baseCfg,
    emailHeaderTitle: ov.emailHeaderTitle !== undefined ? String(ov.emailHeaderTitle).trim() : baseCfg.emailHeaderTitle,
    emailLogoUrl: ov.emailLogoUrl !== undefined ? String(ov.emailLogoUrl).trim() : baseCfg.emailLogoUrl,
    dashboardUrl: ov.dashboardUrl !== undefined ? String(ov.dashboardUrl).trim() : baseCfg.dashboardUrl,
    emailIntroText: ov.emailIntroText !== undefined ? String(ov.emailIntroText).trim() : baseCfg.emailIntroText,
    emailFooterText: ov.emailFooterText !== undefined ? String(ov.emailFooterText).trim() : baseCfg.emailFooterText
  };

  const baseUrl = getDashboardBaseUrl_(cfg);
  const dashLink = buildDeepLinkUrl_(baseUrl, { view: 'dashboard' });
  const overrideEmails = parseEmailList_(payload && payload.testEmail);
  let fallbackUser = '';
  try {
    fallbackUser = String((Session.getActiveUser && Session.getActiveUser().getEmail()) || '').trim();
  } catch (e) {}

  const resolveRecipients = (configuredRaw) => {
    if (overrideEmails.length > 0) return overrideEmails;
    const cfgList = parseEmailList_(configuredRaw);
    if (cfgList.length > 0) return cfgList;
    return fallbackUser && fallbackUser.includes('@') ? [fallbackUser] : [];
  };

  const reqType = String((payload && payload.type) || 'all')
    .trim()
    .toLowerCase();
  const allTypes = [
    'service',
    'fleet',
    'accident',
    'tech',
    'digest',
    'sched_pm',
    'sched_clean',
    'sched_expiry',
    'sched_idle',
    'sched_tech'
  ];
  const targets = reqType === 'all' ? allTypes : [reqType];

  const dateLabel = Utilities.formatDate(new Date(), cfg.timezone, 'EEE, MMM d, yyyy');
  const sentDetails = [];
  const skipped = [];

  targets.forEach((t) => {
    let recipients = [];
    let subject = '';
    let defaultTitle = `${cfg.marketName} — Notification Test`;
    let accent = '#00B8CC';
    let subtitle = `[TEST EMAIL] ${dateLabel} (${cfg.timezone})`;
    let bodyHtml = '';

    if (t === 'service') {
      recipients = resolveRecipients(cfg.serviceEmails);
      subject = `[TEST] 🚨 OOS: Sample Van #11 (P91032846) — Brake Inspection`;
      defaultTitle = `${cfg.marketName} — Service Alert`;
      accent = '#FF3B30';
      bodyHtml = `
        <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
          <div style="background:#FF3B30; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">OUT OF SERVICE (OOS) — Sample Van #11 (P91032846)</div>
          <div style="padding:16px;">
            <p style="margin:0 0 8px;"><strong>Ticket ID:</strong> INC-TEST-001</p>
            <p style="margin:0 0 8px;"><strong>Category:</strong> Brakes / Safety | <strong>Impact Weight:</strong> -10 pts</p>
            <p style="margin:0 0 8px;"><strong>Details:</strong> Sample test notification to verify Service Alert formatting and branding.</p>
            ${dashLink ? `<div style="margin-top:12px;"><a href="${escapeEmailHtml_(dashLink)}" style="display:inline-block; background:#00B8CC; color:#ffffff; text-decoration:none; padding:7px 12px; border-radius:6px; font-size:12px; font-weight:bold;">Open Vehicle Service Record →</a></div>` : ''}
          </div>
        </div>`;
    } else if (t === 'fleet') {
      recipients = resolveRecipients(cfg.fleetEmails);
      subject = `[TEST] ➕ New Vehicle Added: Sample Van #11 (P91032846)`;
      defaultTitle = `${cfg.marketName} — Fleet Update`;
      accent = '#34C759';
      bodyHtml = `
        <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
          <div style="background:#34C759; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">➕ New Vehicle Added</div>
          <div style="padding:16px;">
            <p style="margin:0 0 8px;"><strong>Vehicle:</strong> Sample Van #11 (P91032846)</p>
            <p style="margin:0 0 8px;"><strong>Model / Type:</strong> Ford Transit (EV)</p>
            <p style="margin:0;">Sample test notification for Fleet Add/Retire alerts.</p>
          </div>
        </div>`;
    } else if (t === 'accident') {
      recipients = resolveRecipients(cfg.accidentEmails);
      subject = `[TEST] 🚨 ACCIDENT REPORTED: Sample Van #11 — Driver: Sample Driver`;
      defaultTitle = `${cfg.marketName} — Accident Report`;
      accent = '#FF3B30';
      bodyHtml = `
        <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
          <div style="background:#FF3B30; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">🚨 Vehicle Accident Report (ACC-TEST-001)</div>
          <div style="padding:16px;">
            <p style="margin:0 0 8px;"><strong>Vehicle:</strong> Sample Van #11 (P91032846)</p>
            <p style="margin:0 0 8px;"><strong>Driver:</strong> Sample Driver</p>
            <p style="margin:0;">Sample test notification for Accident alerts.</p>
          </div>
        </div>`;
    } else if (t === 'tech') {
      recipients = resolveRecipients(cfg.techEmails);
      subject = `[TEST] 🩺 Attendance: Sick — Sample Tech`;
      defaultTitle = `${cfg.marketName} — Technician Alert`;
      accent = '#d97706';
      bodyHtml = `
        <div style="border:1px solid #e2e8f0; border-radius:8px; overflow:hidden;">
          <div style="background:#d97706; color:#ffffff; padding:12px 16px; font-weight:bold; font-size:15px;">🩺 Attendance: Sick</div>
          <div style="padding:16px;">
            <p style="margin:0 0 8px;"><strong>Technician:</strong> Sample Tech</p>
            <p style="margin:0 0 8px;"><strong>Shift:</strong> First Shift</p>
            <p style="margin:0;">Sample test notification for Technician Attendance, Violations, and Restrictions.</p>
          </div>
        </div>`;
    } else if (t === 'digest') {
      const digestPool = [cfg.serviceEmails, cfg.fleetEmails, cfg.accidentEmails, cfg.techEmails]
        .filter(Boolean)
        .join(',');
      recipients = resolveRecipients(digestPool);
      subject = `[TEST] Daily Fleet Digest — ${dateLabel}`;
      defaultTitle = `${cfg.marketName} — Daily Operations Digest`;
      bodyHtml = `
        <h3 style="margin:0 0 6px; color:#00B8CC;">🔧 Open Service Tickets (1)</h3>
        <ul style="margin:0 0 12px; padding-left:18px;"><li><strong>Sample Van #11</strong> — Brake Inspection (OOS)</li></ul>
        <h3 style="margin:0 0 6px; color:#00B8CC;">🚐 Fleet Additions &amp; Retirements (1)</h3>
        <ul style="margin:0 0 12px; padding-left:18px;"><li>Sample Van #11 added to Warehouse (Ready)</li></ul>
        <h3 style="margin:0 0 6px; color:#d97706;">👤 Technician Attendance &amp; Compliance (1)</h3>
        <ul style="margin:0; padding-left:18px;"><li>🩺 Sick — Sample Tech (First Shift)</li></ul>`;
    } else if (t === 'sched_pm') {
      recipients = resolveRecipients(cfg.scheduled.pm.emails);
      subject = `[TEST] Scheduled Report: PM Due / Overdue — ${dateLabel}`;
      defaultTitle = `${cfg.marketName} — Scheduled Fleet Action Report`;
      bodyHtml = `<h3 style="margin:0 0 6px; color:#00B8CC;">🔧 Preventive Maintenance Due / Overdue (1)</h3><ul style="margin:0; padding-left:18px;"><li><strong>Sample Van #11</strong> — Tire Rotation overdue by 5 days (EV 60d interval)</li></ul>`;
    } else if (t === 'sched_clean') {
      recipients = resolveRecipients(cfg.scheduled.clean.emails);
      subject = `[TEST] Scheduled Report: Cleaning & Detailing — ${dateLabel}`;
      defaultTitle = `${cfg.marketName} — Scheduled Fleet Action Report`;
      bodyHtml = `<h3 style="margin:0 0 6px; color:#00B8CC;">🧼 Cleaning &amp; Detailing Schedule (1)</h3><ul style="margin:0; padding-left:18px;"><li><strong>Sample Van #11</strong> — Last cleaned 18 days ago (14d interval)</li></ul>`;
    } else if (t === 'sched_expiry') {
      recipients = resolveRecipients(cfg.scheduled.expiry.emails);
      subject = `[TEST] Scheduled Report: Expiring Plates & Leases — ${dateLabel}`;
      defaultTitle = `${cfg.marketName} — Scheduled Fleet Action Report`;
      accent = '#FF3B30';
      bodyHtml = `<h3 style="margin:0 0 6px; color:#FF3B30;">⏰ Expiring Plates &amp; Contracts &le; 30 Days (1)</h3><ul style="margin:0; padding-left:18px;"><li><strong>Sample Van #11</strong> — Plate expires in 14 days</li></ul>`;
    } else if (t === 'sched_idle') {
      recipients = resolveRecipients(cfg.scheduled.idle.emails);
      subject = `[TEST] Scheduled Report: Idle Rentals & Repeat Issues — ${dateLabel}`;
      defaultTitle = `${cfg.marketName} — Scheduled Fleet Action Report`;
      accent = '#d97706';
      bodyHtml = `<h3 style="margin:0 0 6px; color:#d97706;">💸 Idle Rentals &amp; Repeat-Issue Radar (1)</h3><ul style="margin:0; padding-left:18px;"><li><strong>Sample Van #11</strong> [Enterprise] — Rental utilization 18% (&lt;30% threshold)</li></ul>`;
    } else if (t === 'sched_tech') {
      recipients = resolveRecipients(cfg.scheduled.tech.emails);
      subject = `[TEST] Scheduled Report: Tech Attendance & Compliance — ${dateLabel}`;
      defaultTitle = `${cfg.marketName} — Scheduled Fleet Action Report`;
      accent = '#d97706';
      bodyHtml = `<h3 style="margin:0 0 6px; color:#d97706;">👤 Technician Attendance &amp; Compliance (1)</h3><ul style="margin:0; padding-left:18px;"><li>🚨 Active Samsara Violation — Sample Tech (Hard Braking)</li></ul>`;
    } else {
      skipped.push(t + ' (unknown type)');
      return;
    }

    if (recipients.length === 0) {
      skipped.push(t + ' (no recipient)');
      return;
    }

    const htmlBody = buildEmailChrome_(cfg, defaultTitle, accent, subtitle, bodyHtml);
    MailApp.sendEmail({
      to: recipients.join(','),
      subject: subject,
      body: `[TEST EMAIL] ${subject}

Open this email in an HTML-capable client to preview ${cfg.brandName || 'FleetTracking'} branding.`,
      htmlBody: htmlBody
    });
    sentDetails.push({ type: t, to: recipients.join(', ') });
  });

  if (typeof logAudit === 'function' && sentDetails.length > 0) {
    logAudit(
      'TEST_NOTIFICATION',
      'Settings',
      reqType,
      `By: ${(payload && payload.triggeredBy) || 'Admin'} | Sent: ${sentDetails.length}`
    );
  }

  return {
    success: sentDetails.length > 0,
    sentCount: sentDetails.length,
    sentDetails: sentDetails,
    skipped: skipped
  };
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = {
    getNotificationConfig_,
    buildEmailChrome_,
    getDashboardBaseUrl_,
    buildDeepLinkUrl_,
    parseEmailList_,
    shouldRunSchedule_,
    sendImmediateAlert_,
    notifyServiceEvent,
    notifyFleetEvent,
    notifyAccidentEvent,
    notifyTechEvent,
    collectTechComplianceItems_,
    sendScheduledFleetReports,
    triggerScheduledReportsNow,
    sendTestNotification,
    sendDailyDigestEmail,
    setupDailyDigestTrigger,
    ensureDailyDigestTrigger_
  };
}
