const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { notifications } = loadAllGasGlobals();

describe('NotificationManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function isoDaysFromNow(offsetDays) {
    return new Date(Date.now() + offsetDays * 86400000).toISOString().split('T')[0];
  }

  function baseNotifySheets(mode = 'Both', emptyLogs = false, schedCadence = 'Off') {
    const recentTs = new Date();
    const oldTs = new Date(Date.now() - 48 * 3600 * 1000);
    return {
      _Config: [
        ['Key', 'Value'],
        ['Market_ID', 'DEN-01'],
        ['Market_Name', 'Denver Ops'],
        ['Timezone', 'America/Denver'],
        ['Notify_Service_Mode', mode],
        ['Notify_Service_Emails', 'fleet@example.com; shared@example.com'],
        ['Notify_Fleet_Mode', mode],
        ['Notify_Fleet_Emails', 'ops@example.com, shared@example.com'],
        ['Notify_Accident_Mode', mode],
        ['Notify_Accident_Emails', 'safety@example.com, shared@example.com'],
        ['Notify_Digest_Hour', '7'],
        ['Sched_PM_Cadence', schedCadence],
        ['Sched_PM_Day', 'Monday'],
        ['Sched_PM_Emails', 'pm@example.com, lead@example.com'],
        ['Sched_Clean_Cadence', schedCadence],
        ['Sched_Clean_Day', 'Monday'],
        ['Sched_Clean_Emails', 'clean@example.com, lead@example.com'],
        ['Sched_Expiry_Cadence', schedCadence],
        ['Sched_Expiry_Day', 'Monday'],
        ['Sched_Expiry_Emails', 'lead@example.com'],
        ['Sched_Idle_Cadence', schedCadence],
        ['Sched_Idle_Day', 'Monday'],
        ['Sched_Idle_Emails', 'lead@example.com'],
        ['HQ_Auto_Snapshot', 'TRUE']
      ],
      Vehicles: emptyLogs
        ? [['Name', 'Rental ID']]
        : [
            [
              'Name',
              'Rental ID',
              'Agency',
              'Model',
              'VIN',
              'Plate',
              'Exp',
              'Sam',
              'Link',
              'Status',
              'Pickup',
              'Svc',
              'Zone',
              'Driver',
              'LastSvc',
              'Notes',
              'By',
              'Upd',
              'Addons',
              'Coast',
              'Type',
              'Oil',
              'OilMi',
              'Tires',
              'RetNotes',
              'Powertrain',
              'Ownership',
              'ContractEnd',
              'Odometer',
              'LastTireRot',
              'LastCleaned',
              'CleanedBy'
            ],
            [
              'Van 1',
              'EP001',
              'Enterprise',
              'Transit',
              'V1',
              'P1',
              isoDaysFromNow(10),
              'S1',
              '',
              'Warehouse (Ready)',
              '',
              '',
              '—',
              '—',
              '',
              '',
              '',
              '',
              '',
              'Yes',
              'Van',
              isoDaysFromNow(-100),
              '45000',
              '',
              '',
              'ICE',
              'Rental',
              isoDaysFromNow(12),
              '50000',
              isoDaysFromNow(-95),
              isoDaysFromNow(-20),
              'Alex'
            ]
          ],
      Incidents_Service: emptyLogs
        ? [['ID']]
        : [
            [
              'ID',
              'Date',
              'Van',
              'Rental ID',
              'Cat',
              'Desc',
              'OOS',
              'Impact',
              'Res',
              'DateRes',
              'ResBy',
              'By',
              'TS',
              'Sev'
            ],
            [
              'INC-1',
              recentTs,
              'Van 1',
              'EP001',
              'Tires',
              'Flat',
              'NO',
              'Flat tire',
              '',
              '',
              '',
              'owner@example.com',
              recentTs,
              'Minor'
            ],
            [
              'INC-2',
              oldTs,
              'Van 2',
              'EP002',
              'Brakes',
              'Fixed',
              'NO',
              'Brakes',
              'Done',
              oldTs,
              'owner@example.com',
              'owner@example.com',
              oldTs,
              'Minor'
            ]
          ],
      Audit_Log: emptyLogs
        ? [['ID']]
        : [
            ['ID', 'TS', 'User', 'Action', 'Entity', 'RecID', 'Details'],
            ['LOG-1', recentTs, 'owner@example.com', 'ADD_VEHICLE', 'Vehicle', 'EP005', 'Added Van 5'],
            ['LOG-2', oldTs, 'owner@example.com', 'RETIRE_VEHICLE', 'Vehicle', 'EP009', 'Old retire']
          ],
      Accidents_Log: emptyLogs
        ? [['ID']]
        : [
            ['ID', 'Date', 'Van', 'Rental ID', 'Driver', 'Filed', 'Num', 'Loc', 'Desc', 'SvcID', 'By', 'TS'],
            [
              'ACC-1',
              recentTs,
              'Van 1',
              'EP001',
              'Alex',
              'Yes',
              'PD-7',
              'Bumper',
              'Scrape',
              'INC-1',
              'owner@example.com',
              recentTs
            ]
          ]
    };
  }

  test('notifyServiceEvent, notifyFleetEvent, and notifyAccidentEvent send immediate alerts when enabled', () => {
    const { sentEmails } = setupGasMocks(baseNotifySheets('Immediate'));

    notifications.notifyServiceEvent(
      {
        rentalId: 'EP001',
        cleanName: 'Van 1',
        category: 'Brakes',
        statusImpact: 'Grinding',
        isOos: true,
        loggedBy: 'James Gordon (OS)'
      },
      'INC-10'
    );
    notifications.notifyServiceEvent(
      { rentalId: 'EP002', cleanName: 'Van 2', category: 'Body', statusImpact: 'Scratch', isOos: false },
      'INC-11'
    );
    notifications.notifyFleetEvent('ADDED', {
      rentalId: 'EP005',
      vanName: 'Van 5',
      makeModel: 'Transit',
      plate: 'ABC',
      loggedBy: 'James Gordon (OS)'
    });
    notifications.notifyFleetEvent('RETIRED', { rentalId: 'EP005', cleanName: 'Van 5', reason: 'Lease end' });
    notifications.notifyFleetEvent('REACTIVATED', { rentalId: 'EP005', cleanName: 'Van 5', reason: 'Renewed' });
    notifications.notifyFleetEvent('OTHER', { rentalId: 'EP005' });
    notifications.notifyAccidentEvent(
      {
        rentalId: 'EP001',
        cleanName: 'Van 1',
        driver: 'Alex',
        reportFiled: 'Yes',
        reportNumber: 'PD-1',
        damageLocation: 'Front',
        isOos: true
      },
      'ACC-1',
      'INC-10'
    );
    notifications.notifyAccidentEvent(
      {
        rentalId: 'EP002',
        cleanName: 'Van 2',
        driver: 'Jordan',
        reportFiled: 'No',
        damageLocation: 'Rear',
        isOos: false
      },
      'ACC-2',
      ''
    );

    expect(sentEmails).toHaveLength(8);
  });

  test('sendImmediateAlert_ skips when Off and catches MailApp errors', () => {
    const { sentEmails } = setupGasMocks(baseNotifySheets('Off'));
    notifications.notifyServiceEvent({ rentalId: 'EP001', isOos: false }, 'INC-1');
    expect(sentEmails).toHaveLength(0);

    setupGasMocks(baseNotifySheets('Immediate'));
    const spyErr = jest.spyOn(console, 'error').mockImplementation(() => {});
    MailApp.sendEmail.mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    notifications.notifyServiceEvent({ rentalId: 'EP001', isOos: true }, 'INC-2');
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Notification send failed'));
    spyErr.mockRestore();
  });

  test('sendDailyDigestEmail handles populated logs, empty logs, no recipients, and MailApp errors', () => {
    const { sentEmails } = setupGasMocks(baseNotifySheets('Both', false, 'Off'));
    notifications.sendDailyDigestEmail();
    expect(sentEmails).toHaveLength(4);
    const sharedMail = sentEmails.find((e) => e.to === 'shared@example.com');
    expect(sharedMail.htmlBody).toContain('Open Service Tickets (1)');

    const emptyRun = setupGasMocks(baseNotifySheets('Digest', true, 'Off'));
    notifications.sendDailyDigestEmail();
    expect(emptyRun.sentEmails).toHaveLength(4);
    expect(emptyRun.sentEmails[0].htmlBody).toContain('No open service tickets');

    setupGasMocks(baseNotifySheets('Digest', true, 'Off'));
    const spyErr = jest.spyOn(console, 'error').mockImplementation(() => {});
    MailApp.sendEmail.mockImplementationOnce(() => {
      throw new Error('Digest fail');
    });
    notifications.sendDailyDigestEmail();
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Digest failed'));
    spyErr.mockRestore();

    const offRun = setupGasMocks(baseNotifySheets('Off', false, 'Off'));
    notifications.sendDailyDigestEmail();
    expect(offRun.sentEmails).toHaveLength(0);
  });

  test('shouldRunSchedule_, sendScheduledFleetReports, and triggerScheduledReportsNow handle Daily/Weekly, consolidation, empty skip, forceSend, and auth', () => {
    expect(notifications.shouldRunSchedule_('Daily', 'Monday', 'Friday')).toBe(true);
    expect(notifications.shouldRunSchedule_('Weekly', 'Monday', 'Monday')).toBe(true);
    expect(notifications.shouldRunSchedule_('Weekly', 'Monday', 'Tuesday')).toBe(false);
    expect(notifications.shouldRunSchedule_('Off', 'Monday', 'Monday')).toBe(false);

    // Weekly on Monday: 3 unique recipients (pm@, clean@, lead@); lead@ gets all 4 sections consolidated
    const run1 = setupGasMocks(baseNotifySheets('Off', false, 'Weekly'));
    const res1 = notifications.sendScheduledFleetReports({ weekdayOverride: 'Monday' });
    expect(res1.emailsSent).toBe(3);
    expect(res1.snapshotUpdated).toBe(true);
    expect(run1.sheets._HQ_Snapshot).toBeDefined();
    const leadMail = run1.sentEmails.find((e) => e.to === 'lead@example.com');
    expect(leadMail.htmlBody).toContain('Preventive Maintenance Due');
    expect(leadMail.htmlBody).toContain('Cleaning &amp; Detailing');
    expect(leadMail.htmlBody).toContain('Expiring Plates');
    expect(leadMail.htmlBody).toContain('Idle Rentals');

    // Weekly on Tuesday -> 0 emails sent
    const run2 = setupGasMocks(baseNotifySheets('Off', false, 'Weekly'));
    const res2 = notifications.sendScheduledFleetReports({ weekdayOverride: 'Tuesday' });
    expect(res2.emailsSent).toBe(0);

    // Empty fleet with forceSend: false -> skips sending; forceSend: true -> sends All Clear
    setupGasMocks(baseNotifySheets('Off', true, 'Daily'));
    expect(notifications.sendScheduledFleetReports({ forceSend: false }).emailsSent).toBe(0);
    expect(notifications.sendScheduledFleetReports({ forceSend: true }).emailsSent).toBe(3);

    // MailApp error caught cleanly
    setupGasMocks(baseNotifySheets('Off', false, 'Daily'));
    const spyErr = jest.spyOn(console, 'error').mockImplementation(() => {});
    MailApp.sendEmail.mockImplementationOnce(() => {
      throw new Error('SMTP down');
    });
    notifications.sendScheduledFleetReports({ forceSend: true });
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Scheduled fleet report failed'));
    spyErr.mockRestore();

    // triggerScheduledReportsNow enforces auth & logs audit
    setupGasMocks(baseNotifySheets('Off', false, 'Weekly'), {
      activeUserEmail: 'owner@example.com',
      ownerEmail: 'owner@example.com'
    });
    const trigRes = notifications.triggerScheduledReportsNow({ triggeredBy: 'James Gordon (OS)' });
    expect(trigRes.success).toBe(true);
    expect(trigRes.emailsSent).toBe(3);

    // Unauthorized PIN rejected
    const pinSheets = baseNotifySheets('Off', false, 'Weekly');
    pinSheets._Config.push(['Settings_Admin_PIN', '9999']);
    setupGasMocks(pinSheets, { activeUserEmail: 'guest@example.com' });
    expect(() => notifications.triggerScheduledReportsNow({ adminPin: '0000' })).toThrow(/Authorization failed/);
  });

  test('setupDailyDigestTrigger and ensureDailyDigestTrigger_ handle install, replace, fast-exit, and errors', () => {
    const otherTrigger = { getHandlerFunction: () => 'unrelatedJob' };
    const oldDigest = { getHandlerFunction: () => 'sendDailyDigestEmail' };
    const { triggers } = setupGasMocks(baseNotifySheets('Digest'), { triggers: [otherTrigger, oldDigest] });

    const res = notifications.setupDailyDigestTrigger();
    expect(res.success).toBe(true);
    expect(ScriptApp.deleteTrigger).toHaveBeenCalledWith(oldDigest);
    expect(triggers).toHaveLength(2);

    const run1 = setupGasMocks(baseNotifySheets('Digest'));
    notifications.ensureDailyDigestTrigger_();
    expect(run1.triggers).toHaveLength(1);
    expect(run1.propsStore.DIGEST_TRIGGER_INSTALLED).toBe('true');

    ScriptApp.newTrigger.mockClear();
    notifications.ensureDailyDigestTrigger_();
    expect(ScriptApp.newTrigger).not.toHaveBeenCalled();

    const existingTrig = { getHandlerFunction: () => 'sendDailyDigestEmail' };
    const run2 = setupGasMocks(baseNotifySheets('Digest'), { triggers: [existingTrig] });
    notifications.ensureDailyDigestTrigger_();
    expect(run2.propsStore.DIGEST_TRIGGER_INSTALLED).toBe('true');

    setupGasMocks(baseNotifySheets('Digest'));
    const spyWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    ScriptApp.getProjectTriggers.mockImplementationOnce(() => {
      throw new Error('No trigger scope');
    });
    expect(() => notifications.ensureDailyDigestTrigger_()).not.toThrow();
    expect(spyWarn).toHaveBeenCalledWith(expect.stringContaining('Auto-trigger check skipped'));
    spyWarn.mockRestore();
  });

  test('email branding, deep links, and notifyTechEvent work across immediate, digest, and scheduled reports', () => {
    const base = baseNotifySheets('Both', false, 'Off');
    base._Config.push(
      ['Notify_Dashboard_Url', 'https://example.com/fleet'],
      ['Notify_Email_Header_Title', 'Custom Brand Header'],
      ['Notify_Email_Logo_Url', 'https://example.com/logo.png'],
      ['Notify_Email_Intro_Text', 'Custom intro message'],
      ['Notify_Email_Footer_Text', 'Custom footer message'],
      ['Notify_Tech_Mode', 'Both'],
      ['Notify_Tech_Emails', 'hr@example.com'],
      ['Sched_Tech_Cadence', 'Weekly'],
      ['Sched_Tech_Day', 'Monday'],
      ['Sched_Tech_Emails', 'weekly-hr@example.com']
    );
    base.Attendance_Log = [
      ['Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By'],
      [new Date(), '08:00:00', 'Alex Tech', 'First Shift', 'Sick', 'Flu', 'admin@example.com']
    ];
    base.Samsara_Log = [
      [
        'Violation ID',
        'Tech Name',
        'Status',
        'Date Logged',
        'Violation Note',
        'Logged By',
        'Date Resolved',
        'Resolution Note',
        'Resolved By'
      ],
      ['SAM-1', 'Alex Tech', 'Active', new Date(), 'Speeding', 'admin@example.com', '', '', '']
    ];
    base.Restriction_Log = [
      [
        'Restriction ID',
        'Tech Name',
        'Status',
        'Date Restricted',
        'Reason',
        'Restricted By',
        'Date Lifted',
        'Lift Note',
        'Lifted By'
      ],
      ['RST-1', 'Alex Tech', 'Active', new Date(), 'Safety hold', 'admin@example.com', '', '', '']
    ];
    base.Audit_Log.push([
      'LOG-99',
      new Date(),
      '09:00',
      'DEACTIVATE_TECH',
      'Tech Profile',
      'Bob Tech',
      'Resigned',
      'admin@example.com',
      'admin',
      ''
    ]);

    const { sentEmails } = setupGasMocks(base);

    notifications.notifyTechEvent('ATTENDANCE', {
      techName: 'Alex Tech',
      shift: 'First Shift',
      status: 'Sick',
      notes: 'Flu',
      loggedBy: 'Admin'
    });
    notifications.notifyTechEvent('SAMSARA_VIOLATION', { techName: 'Alex Tech', note: 'Speeding', loggedBy: 'Admin' });
    notifications.notifyTechEvent('RESTRICTION', { techName: 'Alex Tech', reason: 'Hold', loggedBy: 'Admin' });
    notifications.notifyTechEvent('DEACTIVATION', { techName: 'Bob Tech', reason: 'Resigned', loggedBy: 'Admin' });

    expect(sentEmails).toHaveLength(4);
    expect(sentEmails[0].htmlBody).toContain('Custom Brand Header');
    expect(sentEmails[0].htmlBody).toContain('https://example.com/logo.png');
    expect(sentEmails[0].htmlBody).toContain('Custom intro message');
    expect(sentEmails[0].htmlBody).toContain('Custom footer message');
    expect(sentEmails[0].htmlBody).toContain('openTech=Alex%20Tech');

    notifications.sendDailyDigestEmail();
    const digestEmail = sentEmails.find((e) => e.to === 'hr@example.com' && e.subject.includes('Daily Fleet Digest'));
    expect(digestEmail).toBeDefined();
    expect(digestEmail.htmlBody).toContain('Technician Attendance &amp; Compliance');
    expect(digestEmail.htmlBody).toContain('openTech=Alex%20Tech');

    const schedRes = notifications.sendScheduledFleetReports({ forceSend: true, weekdayOverride: 'Monday' });
    expect(schedRes.emailsSent).toBeGreaterThanOrEqual(1);
    const weeklyTech = sentEmails.find((e) => e.to === 'weekly-hr@example.com');
    expect(weeklyTech).toBeDefined();
    expect(weeklyTech.htmlBody).toContain('openTech=Alex%20Tech');
  });

  test('sendTestNotification sends single or all branded test notifications with optional overrides and auth check', () => {
    const base = baseNotifySheets('Both', false, 'Daily');
    base._Config.push(['Settings_Admin_PIN', '9999']);
    const { sentEmails, sheets } = setupGasMocks(base, { activeUserEmail: 'tester@example.com' });

    // Invalid PIN blocked
    expect(() => notifications.sendTestNotification({ adminPin: '0000', type: 'service' })).toThrow(
      /Authorization failed/
    );

    // Single type with testEmail & brandingOverride
    const singleRes = notifications.sendTestNotification({
      adminPin: '9999',
      type: 'service',
      testEmail: 'preview@example.com',
      brandingOverride: { emailHeaderTitle: 'Preview Title', emailIntroText: 'Preview Intro' },
      triggeredBy: 'James Gordon (OS)'
    });
    expect(singleRes.success).toBe(true);
    expect(singleRes.sentCount).toBe(1);
    expect(sentEmails[0].to).toBe('preview@example.com');
    expect(sentEmails[0].htmlBody).toContain('Preview Title');
    expect(sentEmails[0].htmlBody).toContain('Preview Intro');

    // All 10 notification types
    sentEmails.length = 0;
    const allRes = notifications.sendTestNotification({
      adminPin: '9999',
      type: 'all',
      testEmail: 'all@example.com'
    });
    expect(allRes.success).toBe(true);
    expect(allRes.sentCount).toBe(10);
    expect(sentEmails).toHaveLength(10);

    // Unknown type skipped cleanly
    const unkRes = notifications.sendTestNotification({ adminPin: '9999', type: 'unknown_kind' });
    expect(unkRes.success).toBe(false);
    expect(unkRes.skipped).toHaveLength(1);
    expect(sheets.Audit_Log.data.some((r) => r[3] === 'TEST_NOTIFICATION')).toBe(true);
  });
});
