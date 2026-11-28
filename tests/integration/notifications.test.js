const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { notifications } = loadAllGasGlobals();

describe('NotificationManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function baseNotifySheets(mode = 'Both', emptyLogs = false) {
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
        ['Notify_Digest_Hour', '7']
      ],
      Incidents_Service: emptyLogs ? [['ID']] : [
        ['ID', 'Date', 'Van', 'Rental ID', 'Cat', 'Desc', 'OOS', 'Impact', 'Res', 'DateRes', 'ResBy', 'By', 'TS', 'Sev'],
        ['INC-1', recentTs, 'Van 1', 'EP001', 'Tires', 'Flat', 'NO', 'Flat tire', '', '', '', 'owner@example.com', recentTs, 'Minor'],
        ['INC-2', oldTs, 'Van 2', 'EP002', 'Brakes', 'Fixed', 'NO', 'Brakes', 'Done', oldTs, 'owner@example.com', 'owner@example.com', oldTs, 'Minor']
      ],
      Audit_Log: emptyLogs ? [['ID']] : [
        ['ID', 'TS', 'User', 'Action', 'Entity', 'RecID', 'Details'],
        ['LOG-1', recentTs, 'owner@example.com', 'ADD_VEHICLE', 'Vehicle', 'EP005', 'Added Van 5'],
        ['LOG-2', oldTs, 'owner@example.com', 'RETIRE_VEHICLE', 'Vehicle', 'EP009', 'Old retire']
      ],
      Accidents_Log: emptyLogs ? [['ID']] : [
        ['ID', 'Date', 'Van', 'Rental ID', 'Driver', 'Filed', 'Num', 'Loc', 'Desc', 'SvcID', 'By', 'TS'],
        ['ACC-1', recentTs, 'Van 1', 'EP001', 'Alex', 'Yes', 'PD-7', 'Bumper', 'Scrape', 'INC-1', 'owner@example.com', recentTs]
      ]
    };
  }

  test('notifyServiceEvent, notifyFleetEvent, and notifyAccidentEvent send immediate alerts when enabled', () => {
    const { sentEmails } = setupGasMocks(baseNotifySheets('Immediate'));

    notifications.notifyServiceEvent({ rentalId: 'EP001', cleanName: 'Van 1', category: 'Brakes', statusImpact: 'Grinding', isOos: true, loggedBy: 'James Gordon (OS)' }, 'INC-10');
    notifications.notifyServiceEvent({ rentalId: 'EP002', cleanName: 'Van 2', category: 'Body', statusImpact: 'Scratch', isOos: false }, 'INC-11');
    notifications.notifyFleetEvent('ADDED', { rentalId: 'EP005', vanName: 'Van 5', makeModel: 'Transit', plate: 'ABC', loggedBy: 'James Gordon (OS)' });
    notifications.notifyFleetEvent('RETIRED', { rentalId: 'EP005', cleanName: 'Van 5', reason: 'Lease end' });
    notifications.notifyFleetEvent('REACTIVATED', { rentalId: 'EP005', cleanName: 'Van 5', reason: 'Renewed' });
    notifications.notifyFleetEvent('OTHER', { rentalId: 'EP005' });
    notifications.notifyAccidentEvent({ rentalId: 'EP001', cleanName: 'Van 1', driver: 'Alex', reportFiled: 'Yes', reportNumber: 'PD-1', damageLocation: 'Front', isOos: true }, 'ACC-1', 'INC-10');
    notifications.notifyAccidentEvent({ rentalId: 'EP002', cleanName: 'Van 2', driver: 'Jordan', reportFiled: 'No', damageLocation: 'Rear', isOos: false }, 'ACC-2', '');

    expect(sentEmails).toHaveLength(8);
  });

  test('sendImmediateAlert_ skips when Off and catches MailApp errors', () => {
    const { sentEmails } = setupGasMocks(baseNotifySheets('Off'));
    notifications.notifyServiceEvent({ rentalId: 'EP001', isOos: false }, 'INC-1');
    expect(sentEmails).toHaveLength(0);

    setupGasMocks(baseNotifySheets('Immediate'));
    const spyErr = jest.spyOn(console, 'error').mockImplementation(() => {});
    MailApp.sendEmail.mockImplementationOnce(() => { throw new Error('Quota exceeded'); });
    notifications.notifyServiceEvent({ rentalId: 'EP001', isOos: true }, 'INC-2');
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Notification send failed'));
    spyErr.mockRestore();
  });

  test('sendDailyDigestEmail handles populated logs, empty logs, no recipients, and MailApp errors', () => {
    // 1. Populated logs
    const { sentEmails } = setupGasMocks(baseNotifySheets('Both', false));
    notifications.sendDailyDigestEmail();
    expect(sentEmails).toHaveLength(4);
    const sharedMail = sentEmails.find(e => e.to === 'shared@example.com');
    expect(sharedMail.htmlBody).toContain('Open Service Tickets (1)');

    // 2. Empty logs (covers "No open service tickets / No vehicles / No accidents" branches)
    const emptyRun = setupGasMocks(baseNotifySheets('Digest', true));
    notifications.sendDailyDigestEmail();
    expect(emptyRun.sentEmails).toHaveLength(4);
    expect(emptyRun.sentEmails[0].htmlBody).toContain('No open service tickets');

    // 3. MailApp failure during digest caught gracefully
    setupGasMocks(baseNotifySheets('Digest', true));
    const spyErr = jest.spyOn(console, 'error').mockImplementation(() => {});
    MailApp.sendEmail.mockImplementationOnce(() => { throw new Error('Digest fail'); });
    notifications.sendDailyDigestEmail();
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Digest failed'));
    spyErr.mockRestore();

    // 4. Off mode and empty recipient list
    const offRun = setupGasMocks(baseNotifySheets('Off'));
    notifications.sendDailyDigestEmail();
    expect(offRun.sentEmails).toHaveLength(0);

    const noRecip = setupGasMocks({ _Config: [['Key', 'Value'], ['Notify_Service_Mode', 'Digest'], ['Notify_Service_Emails', '']] });
    notifications.sendDailyDigestEmail();
    expect(noRecip.sentEmails).toHaveLength(0);
  });

  test('setupDailyDigestTrigger and ensureDailyDigestTrigger_ handle install, replace, fast-exit, and errors', () => {
    const otherTrigger = { getHandlerFunction: () => 'unrelatedJob' };
    const oldDigest = { getHandlerFunction: () => 'sendDailyDigestEmail' };
    const { triggers } = setupGasMocks(baseNotifySheets('Digest'), { triggers: [otherTrigger, oldDigest] });

    const res = notifications.setupDailyDigestTrigger();
    expect(res.success).toBe(true);
    expect(ScriptApp.deleteTrigger).toHaveBeenCalledWith(oldDigest);
    expect(triggers).toHaveLength(2);

    if (typeof notifications.ensureDailyDigestTrigger_ === 'function') {
      // Fresh install
      const run1 = setupGasMocks(baseNotifySheets('Digest'));
      notifications.ensureDailyDigestTrigger_();
      expect(run1.triggers).toHaveLength(1);
      expect(run1.propsStore.DIGEST_TRIGGER_INSTALLED).toBe('true');

      // Fast-exit
      ScriptApp.newTrigger.mockClear();
      notifications.ensureDailyDigestTrigger_();
      expect(ScriptApp.newTrigger).not.toHaveBeenCalled();

      // Existing trigger detected without creating duplicate
      const existingTrig = { getHandlerFunction: () => 'sendDailyDigestEmail' };
      const run2 = setupGasMocks(baseNotifySheets('Digest'), { triggers: [existingTrig] });
      notifications.ensureDailyDigestTrigger_();
      expect(run2.propsStore.DIGEST_TRIGGER_INSTALLED).toBe('true');

      // Error caught cleanly
      setupGasMocks(baseNotifySheets('Digest'));
      ScriptApp.getProjectTriggers.mockImplementationOnce(() => { throw new Error('No trigger scope'); });
      
      // Error caught cleanly
      setupGasMocks(baseNotifySheets('Digest'));
      const spyWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      ScriptApp.getProjectTriggers.mockImplementationOnce(() => { throw new Error('No trigger scope'); });
      expect(() => notifications.ensureDailyDigestTrigger_()).not.toThrow();
      expect(spyWarn).toHaveBeenCalledWith(expect.stringContaining('Auto-trigger check skipped'));
      spyWarn.mockRestore();
      
    }
  });
});
