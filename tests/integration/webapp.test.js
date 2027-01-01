const { setupGasMocks, MockSheet } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { webApp } = loadAllGasGlobals();

describe('WebApp.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('doGet evaluates Dashboard_App template with viewport and ALLOWALL frame mode', () => {
    const { mockHtmlOutput } = setupGasMocks({}, { activeUserEmail: 'editor@example.com' });
    const res = webApp.doGet({});
    expect(HtmlService.createTemplateFromFile).toHaveBeenCalledWith('Dashboard_App');
    expect(mockHtmlOutput.setTitle).toHaveBeenCalledWith('FleetTracking');
    expect(mockHtmlOutput.addMetaTag).toHaveBeenCalledWith('viewport', expect.stringContaining('width=device-width'));
    expect(mockHtmlOutput.setXFrameOptionsMode).toHaveBeenCalledWith('ALLOWALL');
    expect(res).toBe(mockHtmlOutput);
  });

  test('include loads partial HTML content via HtmlService.createHtmlOutputFromFile', () => {
    setupGasMocks();
    const content = webApp.include('ui/Styles');
    expect(HtmlService.createHtmlOutputFromFile).toHaveBeenCalledWith('ui/Styles');
    expect(content).toContain('ui/Styles');
  });

  test('getDashboardState compiles full multi-sheet state, rich text/formula links, attendance, and health config', () => {
    const todayIso = new Date().toISOString().split('T')[0];
    const [yr, mo, dy] = todayIso.split('-').map(Number);
    const todayDate = new Date(Date.UTC(yr, mo - 1, dy, 12, 0, 0));
    const shiftDate = new Date(Date.UTC(1899, 11, 30, 13, 30, 0));

    const vSheet = new MockSheet(
      'Vehicles',
      [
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
          'Svc#',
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
          'RetNotes'
        ],
        [
          'Van 1',
          'EP001',
          'Enterprise',
          'Transit',
          'V1',
          'PLT1',
          todayDate,
          'SAM1',
          'cloud.samsara.com/v1',
          'Dispatched',
          todayDate,
          'S1',
          'Zone 1A',
          'Alex',
          todayDate,
          'Racks',
          '',
          '',
          '',
          'Yes',
          'Van',
          todayDate,
          '45000',
          todayDate,
          ''
        ],
        [
          'Van 2',
          'EP002',
          'Penske',
          'Equinox',
          'V2',
          'PLT2',
          '2027-01-01',
          '',
          '',
          'Out of Service',
          '2026-01-01',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          'No',
          'SUV',
          'N/A',
          'N/A',
          'N/A',
          ''
        ],
        [
          'Van 3',
          'EP003',
          'Penske',
          'Brightdrop',
          'V3',
          'PLT3',
          '',
          'SAM3',
          'https://cloud.samsara.com/v3',
          'Warehouse (Ready)',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          'Yes',
          'EV',
          '',
          '',
          '',
          '',
          'EV',
          'Leased',
          '2028-06-30',
          '14200',
          '2026-10-15',
          '2026-11-20',
          'Taylor Brooks (OS)'
        ],
        ['', '']
      ],
      {
        richTextMap: {
          '2:9': { getLinkUrl: () => 'https://cloud.samsara.com/rich1', getRuns: () => [] },
          '3:9': { getLinkUrl: () => '', getRuns: () => [{ getLinkUrl: () => 'https://cloud.samsara.com/run2' }] }
        },
        formulaMap: {
          '4:9': '=HYPERLINK("https://cloud.samsara.com/formula3", "Samsara")'
        }
      }
    );

    setupGasMocks(
      {
        _Config: [
          [
            'Key',
            'Value',
            '',
            'Shift Options',
            'Zones',
            'Issue Categories',
            'Vehicle Status',
            'Dispatch Focus',
            'Rental Agencies',
            '',
            'Vehicle Types',
            'Dispatchers',
            'Roles'
          ],
          [
            'Market_ID',
            'DEN-01',
            '',
            'First Shift',
            'Zone 10',
            'Mechanical',
            'Dispatched',
            'Battery Swap',
            'Enterprise',
            '',
            'Van',
            'Taylor Brooks | OS',
            'Technician'
          ],
          [
            'Market_Name',
            'Denver Ops',
            '',
            'Second Shift',
            'Zone 2',
            'Tires',
            'Warehouse (Ready)',
            'Rebalance',
            'Penske',
            '',
            'SUV',
            'Avery Morales',
            'Rover'
          ],
          ['Timezone', 'America/Denver', '', '', 'Denver OZ', '', '', '', '', '', '', '', ''],
          ['Require_Battery_Match', 'TRUE', '', '', 'All Zones', '', '', '', '', '', '', '', ''],
          ['Shift_1_End', shiftDate],
          ['Health_Default_Weight', '15'],
          ['Health_Green_Min', '85'],
          ['Health_Yellow_Min', '65'],
          ['Settings_Admin_PIN', '1234']
        ],
        Vehicles: vSheet,
        Attendance_Log: [
          ['Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By'],
          [todayDate, '06:00:00', 'Alex', 'First Shift', 'Sick', 'Flu', 'owner@example.com'],
          [todayDate, '06:05:00', 'Jordan', 'First Shift', 'NCNS', 'No show', 'owner@example.com'],
          [todayDate, '06:15:00', 'Jordan', 'First Shift', 'Reverted / Present', 'Arrived late', 'owner@example.com'],
          ['2020-01-01', '06:00:00', 'OldTech', 'First Shift', 'Sick', 'Old', 'owner@example.com'],
          ['', '', '']
        ],
        Tech_Profiles: [
          [
            'Name',
            'Phone',
            'Shift',
            'Start',
            'End',
            'Days',
            'Test',
            'GF',
            'Restr',
            'Status',
            'Notes',
            'HR',
            'Coast',
            'EVGo',
            'Trn',
            'SamVio',
            'Flag',
            'NeedTrn',
            'Staged',
            'Employment Type'
          ],
          [
            'Alex',
            '555-0100',
            'First Shift',
            shiftDate,
            shiftDate,
            'Mon-Fri',
            'Yes',
            'Yes',
            'No',
            'Available',
            'Solid',
            'Active',
            'Yes',
            'Yes',
            'Yes',
            'No',
            '',
            'Yes',
            '{"shift":"First Shift","status":"Active","zone":"Zone 2"}',
            'Part-Time'
          ],
          [
            'Jordan',
            '555-0101',
            'First Shift',
            '06:00',
            '14:30',
            'Mon-Fri',
            'No',
            'No',
            'Yes',
            'Available',
            '',
            'Active',
            'No',
            'No',
            'No',
            'Yes',
            'Speeding',
            'Yes',
            '{bad-json'
          ],
          [
            'Casey',
            '555-0102',
            'Second Shift',
            '',
            '',
            '',
            'Yes',
            'No',
            'No',
            'Available',
            '',
            'Active',
            'Yes',
            'No',
            'No',
            'No',
            '',
            'No',
            'Staged'
          ],
          ['']
        ],
        Deployments: [
          [
            'ID',
            'Date',
            'Shift',
            'Van',
            'Rental ID',
            'Tech',
            'Zone',
            'Goals',
            'Batt',
            'Status',
            'Out',
            'In',
            'By',
            'TS',
            'Co',
            'Trn',
            'EKey',
            '',
            '',
            'Notes',
            '',
            'DM',
            'ER',
            'IB',
            'ID',
            'LB',
            'OF',
            'RT',
            'TK',
            'Role',
            'DispBy',
            'Log',
            'Chk'
          ],
          [
            'DEP-1',
            todayDate,
            'First Shift',
            'Van 1',
            'EP001',
            'Alex',
            'Zone 1A',
            'Battery Swap',
            12,
            'Dispatched',
            todayDate,
            '',
            'owner@example.com',
            todayDate,
            '',
            'Yes',
            '101',
            '',
            '',
            'Note',
            '',
            1,
            2,
            3,
            4,
            5,
            6,
            7,
            8,
            'Rover',
            'Taylor Brooks (OS)',
            '[08:00] Start',
            ''
          ],
          ['']
        ],
        Incidents_Service: [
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
            'Sev',
            'Weight',
            'Notes'
          ],
          [
            'INC-1',
            todayDate,
            'Van 3',
            'EP003',
            'Mechanical',
            'Mirror cracked',
            'NO',
            'Mirror',
            '',
            '',
            '',
            'owner@example.com',
            todayDate,
            'Minor',
            10,
            'Ordered'
          ],
          [
            'INC-2',
            '2026-11-20',
            'Van 2',
            'EP002',
            'Engine',
            'Dead',
            'YES',
            'Engine',
            '',
            '',
            '',
            'owner@example.com',
            todayDate,
            'OOS',
            'bad',
            ''
          ],
          ['']
        ],
        Restriction_Log: [
          ['ID', 'Tech', 'Status', 'DateR', 'Reason', 'By', 'DateL', 'Note', 'LiftedBy'],
          ['RST-1', 'Jordan', 'Active', todayDate, 'Speeding', 'owner@example.com', '', '', ''],
          ['']
        ],
        Accidents_Log: [
          ['ID', 'Date', 'Van', 'Rental ID', 'Driver', 'Filed', 'Num', 'Loc', 'Desc', 'SvcID', 'By', 'TS'],
          [
            'ACC-1',
            todayDate,
            'Van 2',
            'EP002',
            'Alex',
            'Yes',
            'PD-99',
            'Bumper',
            'Backed into pole',
            'INC-2',
            'Taylor Brooks (OS)',
            todayDate
          ],
          ['']
        ],
        Samsara_Log: [
          ['ID', 'Tech', 'Status', 'Date', 'Note', 'By', 'ResDate', 'ResNote', 'ResBy'],
          ['SAM-1', 'Alex', 'Active', todayDate, 'Hard braking', 'Taylor Brooks (OS)', '', '', ''],
          [
            'SAM-2',
            'Jordan',
            'Resolved',
            '2026-11-20',
            'Speeding',
            'Taylor Brooks (OS)',
            todayDate,
            'Coached',
            'Taylor Brooks (OS)'
          ],
          ['']
        ],
        Tech_Notes_Log: [
          ['ID', 'TS', 'Tech', 'Note', 'By'],
          ['NOTE-1', todayDate, 'Alex', 'Strong swap pace', 'Taylor Brooks (OS)'],
          ['NOTE-2', '2026-11-20', 'Jordan', 'Requested Tue off', 'Taylor Brooks (OS)'],
          ['']
        ]
      },
      {
        ownerEmail: 'owner@example.com',
        activeUserEmail: 'editor@example.com',
        properties: { SCHEMA_VERSION: '8', DIGEST_TRIGGER_INSTALLED: 'true' }
      }
    );

    const state = JSON.parse(webApp.getDashboardState());

    expect(state.config.marketId).toBe('DEN-01');
    expect(state.config.canEditSettings).toBe(true);
    expect(state.config.requireBatteryMatch).toBe(true);
    expect(state.config.shifts[0].end).toBe('13:30');
    expect(state.config.shifts[0].positions).toBe(20);
    expect(state.config.shifts[0].enabled).toBe(true);
    expect(state.config.shifts[0].presets).toContain('05:00-13:00');
    expect(state.config.utilization.mode).toBe('daily');
    expect(state.config.utilization.targetShiftsPerDay).toBe('auto');
    expect(state.config.utilization.idleThresholdPct).toBe(30);
    expect(state.rosterRoles).toEqual(expect.arrayContaining(['Tech', 'OS', 'Pitmaster', 'OM', 'Lead']));
    expect(state.techs[0].rosterRole).toBe('Tech');
    expect(Array.isArray(state.samsaraLogs)).toBe(true);
    expect(Array.isArray(state.techNotes)).toBe(true);
    expect(state.techs[0].needsTraining).toBe(true);
    expect(state.techs[0].employmentType).toBe('Part-Time');
    expect(state.zones).toEqual(['All Zones', 'Zone 2', 'Zone 10', 'Denver OZ']);
    expect(state.vehicles[2].safeToDrive).toBe('true');
    expect(state.vehicles[1].safeToDrive).toBe('false');
    expect(state.techs[0].stagedInfo.status).toBe('Sick');
    expect(state.incidents[1].impactWeight).toBe(15);
    expect(state.config.pm.tireRotEvDays).toBe(60);
    expect(state.config.scheduledAlerts.pm.cadence).toBe('Off');
    expect(state.config.scheduledAlerts.hqAutoSnapshot).toBe(true);
    expect(state.vehicles[2].powertrain).toBe('EV');
    expect(state.vehicles[2].ownershipType).toBe('Leased');
    expect(state.vehicles[2].odometer).toBe('14200');
    expect(state.vehicles[2].lastTireRotation).toBe('2026-10-15');
    expect(state.vehicles[2].lastCleanedDate).toBe('2026-11-20');
  });

  test('getDashboardState handles missing email, getOwner error, raw URLs, and Backend Crash', () => {
    const { mockSpreadsheet } = setupGasMocks(
      {
        Vehicles: [
          ['Name', 'Rental ID', 'Agency', 'Model', 'VIN', 'Plate', 'Exp', 'Sam', 'Link', 'Status'],
          ['Van Raw', 'EP010', '', '', '', '', '', '', 'samsara.example.com/10', 'Warehouse (Ready)'],
          ['Van Empty', 'EP011', '', '', '', '', '', '', '', 'Warehouse (Ready)']
        ]
      },
      {
        activeUserEmail: 'guest@example.com',
        editorEmails: ['guest@example.com'],
        properties: { SCHEMA_VERSION: '8', DIGEST_TRIGGER_INSTALLED: 'true' }
      }
    );

    // Force getOwner() error -> caught gracefully (canEditSettings = false)
    mockSpreadsheet.getOwner.mockImplementation(() => {
      throw new Error('Perm denied');
    });
    const state = JSON.parse(webApp.getDashboardState());
    expect(state.vehicles[0].samsaraLink).toBe('https://samsara.example.com/10');
    expect(state.vehicles[1].samsaraLink).toBe('https://cloud.samsara.com/');
    expect(state.config.canEditSettings).toBe(false);

    // Force crash
    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('Sheet unavailable');
    });
    expect(() => webApp.getDashboardState()).toThrow(/Backend Crash: Sheet unavailable/);
  });

  test('getStateVersion reads cache, falls back to properties, or bumps version; logAudit creates sheet & handles errors', () => {
    const { sheets } = setupGasMocks();

    const v1 = webApp.getStateVersion();
    expect(v1).toBeTruthy();
    expect(webApp.getStateVersion()).toBe(v1);

    CacheService.getScriptCache.mockReturnValueOnce({ get: () => null, put: jest.fn() });
    expect(webApp.getStateVersion()).toBe(v1);

    webApp.logAudit('TEST_ACT', 'System', '', { ok: true });
    expect(sheets.Audit_Log.data).toHaveLength(2);
    expect(sheets.Audit_Log.data[1][5]).toBe('N/A');

    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('Audit fail');
    });
    webApp.logAudit('ERR', 'System', '1', 'msg');
    expect(Logger.log).toHaveBeenCalledWith(expect.stringContaining('Audit logger failure'));
  });

  test('logAudit writes structured Actor, Target Name & Changes JSON and queryAuditLog filters/parses legacy & new entries', () => {
    const { sheets } = setupGasMocks({});

    // Structured 5-arg call
    webApp.logAudit(
      'EDIT_TECH',
      'Tech Profile',
      'Morgan Reed',
      "Morgan Reed — Shift: 'First Shift' -> 'Second Shift'",
      {
        actor: 'Taylor Brooks (OS)',
        targetName: 'Morgan Reed',
        changes: [{ field: 'Shift', old: 'First Shift', new: 'Second Shift' }]
      }
    );

    // Legacy 4-arg call with embedded By: and old -> new delta
    webApp.logAudit('EDIT_VEHICLE', 'Vehicle', 'EP001', "By: Riley Chen (OS) | Plate: 'OLD1' -> 'NEW2'");

    // Plain 4-arg call without diffs
    webApp.logAudit('SYSTEM_NOTE', 'System', '', { note: 'ok' });

    expect(sheets.Audit_Log.data).toHaveLength(4);
    expect(sheets.Audit_Log.data[1][7]).toBe('Taylor Brooks (OS)');
    expect(sheets.Audit_Log.data[1][8]).toBe('Morgan Reed');
    expect(JSON.parse(sheets.Audit_Log.data[1][9])[0]).toEqual({
      field: 'Shift',
      old: 'First Shift',
      new: 'Second Shift'
    });
    expect(sheets.Audit_Log.data[2][7]).toBe('Riley Chen (OS)');

    // Simulate legacy 7-col rows, malformed JSON, blank row, and expired row
    const oldDate = new Date(Date.now() - 45 * 86400000);
    sheets.Audit_Log.data.push(
      ['', '', '', '', '', '', ''],
      ['LOG-OLD1', oldDate, 'old@example.com', 'EDIT_TECH', 'Tech Profile', 'OldTech', 'Expired row'],
      [
        'LOG-LEG1',
        new Date(),
        'legacy@example.com',
        'EDIT_VEHICLE',
        'Vehicle',
        'EP009',
        "By: Legacy Lead | Zone: '1A' -> '2B'"
      ],
      ['LOG-LEG2', new Date(), '', 'SYSTEM_NOTE', 'System', '', 'No actor or email', '', '', '[malformed-json']
    );

    // Query all entries (newest first)
    const allRes = webApp.queryAuditLog({ daysBack: 30, entity: 'All', search: '' });
    expect(allRes.totalMatched).toBe(5);
    expect(allRes.entries[4].targetName).toBe('Morgan Reed');
    expect(allRes.entries[4].changes[0].old).toBe('First Shift');
    expect(webApp.queryAuditLog({ daysBack: 30, entity: 'All', search: 'zzzz-no-match' }).entries).toHaveLength(0);

    // Filter by entity + search
    const techRes = webApp.queryAuditLog({ daysBack: 30, entity: 'Tech Profile', search: 'second shift' });
    expect(techRes.entries).toHaveLength(1);
    expect(techRes.entries[0].actor).toBe('Taylor Brooks (OS)');

    // Empty / missing sheet
    setupGasMocks({});
    expect(webApp.queryAuditLog().entries).toHaveLength(0);

    // Error handling
    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('Audit sheet down');
    });
    expect(() => webApp.queryAuditLog()).toThrow(/Failed to query audit log/);
  });

  test('doGet passes initialDeepLink parameters into Dashboard_App template', () => {
    setupGasMocks({}, { activeUserEmail: 'editor@example.com' });
    webApp.doGet({ parameter: { openVan: 'EP101', tab: 'service', openTech: 'Alex' } });
    const tpl = HtmlService.createTemplateFromFile.mock.calls.length > 0;
    expect(tpl).toBe(true);
  });

  test('Hybrid Sheet-Editor Auth Gate blocks unshared users and supports 6-digit OTP for cross-domain users', () => {
    setupGasMocks({}, { activeUserEmail: 'stranger@example.com', editorEmails: ['editor@example.com'] });
    webApp.doGet({});
    expect(HtmlService.createTemplateFromFile).toHaveBeenCalledWith('AuthGate');
    let tpl = HtmlService.createTemplateFromFile.mock.results[0].value;
    expect(JSON.parse(tpl.authConfigJson).mode).toBe('denied');
    expect(() => webApp.getDashboardState()).toThrow(/AUTH_REQUIRED/);

    const { sentEmails } = setupGasMocks(
      {
        _Config: [
          ['Key', 'Value'],
          ['Market_Name', 'Denver Ops']
        ]
      },
      { activeUserEmail: '', editorEmails: ['driver@gmail.com'] }
    );
    webApp.doGet({ parameter: { openVan: 'P100' } });
    expect(HtmlService.createTemplateFromFile).toHaveBeenCalledWith('Dashboard_App');
    tpl = HtmlService.createTemplateFromFile.mock.results[0].value;
    expect(JSON.parse(tpl.authRequired)).toBe(true);
    expect(JSON.parse(tpl.initialDeepLink).openVan).toBe('P100');

    const badReq = webApp.requestDashboardOtp('nope@gmail.com');
    expect(badReq.success).toBe(false);
    expect(badReq.message).toBe('Access Denied — Contact Administrator.');

    const okReq = webApp.requestDashboardOtp('driver@gmail.com');
    expect(okReq.success).toBe(true);
    expect(sentEmails).toHaveLength(1);
    const codeMatch = sentEmails[0].body.match(/(\d{6})/);
    expect(codeMatch).toBeTruthy();
    expect(sentEmails[0].htmlBody).toContain('Sign-In Code');

    const badVer = webApp.verifyDashboardOtp('driver@gmail.com', '000000');
    expect(badVer.success).toBe(false);

    const okVer = webApp.verifyDashboardOtp('driver@gmail.com', codeMatch[1]);
    expect(okVer.success).toBe(true);
    expect(okVer.token).toBeTruthy();

    webApp.doGet({ parameter: { auth: okVer.token } });
    expect(HtmlService.createTemplateFromFile).toHaveBeenLastCalledWith('Dashboard_App');
    const state = JSON.parse(webApp.getDashboardState(okVer.token));
    expect(state.config.marketName).toBe('Denver Ops');
  });

  test('OTP auth edge cases: viewer access, invalid email, expired/corrupt/locked OTP, and revoked token', () => {
    const { cacheStore } = setupGasMocks(
      {},
      { activeUserEmail: '', editorEmails: ['editor@example.com'], viewerEmails: ['viewer@gmail.com'] }
    );

    expect(webApp.requestDashboardOtp('invalid-email').success).toBe(false);
    expect(webApp.requestDashboardOtp('viewer@gmail.com').success).toBe(true);

    expect(webApp.verifyDashboardOtp('', '').success).toBe(false);
    expect(webApp.verifyDashboardOtp('nobody@gmail.com', '123456').success).toBe(false);

    cacheStore['AUTH_OTP_viewer@gmail.com'] = '{bad-json';
    expect(webApp.verifyDashboardOtp('viewer@gmail.com', '123456').success).toBe(false);

    cacheStore['AUTH_OTP_viewer@gmail.com'] = JSON.stringify({ code: '654321', attempts: 5 });
    expect(webApp.verifyDashboardOtp('viewer@gmail.com', '654321').message).toMatch(/Too many failed attempts/);

    cacheStore['AUTH_SESSION_revoked-tok'] = JSON.stringify({ email: 'removed@gmail.com' });
    const deniedRes = webApp.doGet({ parameter: { auth: 'revoked-tok' } });
    expect(deniedRes).toBeTruthy();

    const expiredRes = webApp.doGet({ parameter: { auth: 'missing-tok' } });
    expect(expiredRes).toBeTruthy();
  });

  test('Auth_Skip_2FA_Emails allows direct sign-in for shared users without sending OTP email', () => {
    const { sentEmails } = setupGasMocks(
      {
        _Config: [
          ['Key', 'Value'],
          ['Market_Name', 'Denver Ops'],
          ['Auth_Skip_2FA_Emails', 'fast@gmail.com, unshared@gmail.com']
        ]
      },
      { activeUserEmail: '', editorEmails: ['fast@gmail.com', 'standard@gmail.com'] }
    );

    const bypassRes = webApp.requestDashboardOtp('fast@gmail.com');
    expect(bypassRes.success).toBe(true);
    expect(bypassRes.bypass2fa).toBe(true);
    expect(bypassRes.token).toBeTruthy();
    expect(sentEmails).toHaveLength(0);

    const state = JSON.parse(webApp.getDashboardState(bypassRes.token));
    expect(state.config.skip2faEmails).toContain('fast@gmail.com');

    const unsharedRes = webApp.requestDashboardOtp('unshared@gmail.com');
    expect(unsharedRes.success).toBe(false);
    expect(sentEmails).toHaveLength(0);

    const stdRes = webApp.requestDashboardOtp('standard@gmail.com');
    expect(stdRes.success).toBe(true);
    expect(stdRes.bypass2fa).toBe(false);
    expect(sentEmails).toHaveLength(1);
  });
});
