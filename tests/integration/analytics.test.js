const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { analytics } = loadAllGasGlobals();

describe('AnalyticsManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function isoDaysFromNow(offsetDays) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    return d.toISOString().split('T')[0];
  }

  function dateDaysFromNow(offsetDays, hourUtc = 10) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hourUtc, 0, 0));
  }

  function createAnalyticsSheets() {
    const d5 = dateDaysFromNow(-5, 8);
    const d5End = dateDaysFromNow(-5, 16);
    const d2 = dateDaysFromNow(-2, 9);
    const d10 = dateDaysFromNow(-10, 10);
    const d7 = dateDaysFromNow(-7, 10);
    const d40 = dateDaysFromNow(-40, 10);

    return {
      _Config: [
        ['Key', 'Value'],
        ['Market_ID', 'DEN-01'],
        ['Market_Name', 'Denver Central'],
        ['Timezone', 'America/Denver'],
        ['Health_Default_Weight', '10'],
        ['PM_Oil_Days', '90'],
        ['PM_TireRot_ICE_Days', '90'],
        ['PM_TireRot_EV_Days', '60'],
        ['PM_Clean_Days', '14'],
        ['PM_Warn_Lead_Days', '7']
      ],
      Vehicles: [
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
        // 1. ICE Rental: overdue oil (100d ago), expiring plate (10d), low util -> Idle Rental + Lemon (3 tickets in 90d)
        [
          'Van ICE-1',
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
          isoDaysFromNow(-200),
          '',
          'ICE',
          'Rental',
          isoDaysFromNow(15),
          '50000',
          isoDaysFromNow(-20),
          isoDaysFromNow(-5),
          'Alex'
        ],
        // 2. EV Leased: oil N/A, tire rot due soon (56d ago on 60d EV interval), clean OK, dispatched
        [
          'Van EV-2',
          'EP002',
          'Penske',
          'BrightDrop',
          'V2',
          'P2',
          isoDaysFromNow(120),
          'S2',
          '',
          'Dispatched',
          '',
          '',
          'Zone 1A',
          'Alex',
          '',
          '',
          '',
          '',
          '',
          'No',
          'EV',
          '',
          '',
          '',
          '',
          'EV',
          'Leased',
          isoDaysFromNow(180),
          '14000',
          isoDaysFromNow(-56),
          isoDaysFromNow(-3),
          'Jordan'
        ],
        // 3. Owned OOS van: PM not logged
        [
          'Van OOS-3',
          'EP003',
          'Penske',
          'Sprinter',
          'V3',
          'P3',
          '',
          '',
          '',
          'Out of Service',
          '',
          '',
          '—',
          '—',
          '',
          '',
          '',
          '',
          '',
          'No',
          'Van',
          '',
          '',
          '',
          '',
          'ICE',
          'Owned',
          '',
          '',
          '',
          '',
          ''
        ],
        // 4. Retired van (excluded by default, included when includeRetired: true)
        [
          'Van RET-4',
          'EP004',
          'Enterprise',
          'Transit',
          'V4',
          'P4',
          '',
          '',
          '',
          'Decommissioned',
          '',
          '',
          '—',
          '—',
          '',
          '',
          '',
          '',
          '',
          'No',
          'Van',
          '',
          '',
          '',
          '',
          'ICE',
          'Rental',
          '',
          '',
          '',
          '',
          ''
        ],
        ['', ''] // skipped blank
      ],
      Deployments: [
        ['ID', 'Date', 'Shift', 'Van', 'Rental ID', 'Tech', 'Zone', 'Goals', 'Batt', 'Status', 'Out', 'In'],
        ['DEP-1', d5, 'First Shift', 'Van EV-2', 'EP002', 'Alex', 'Zone 1A', 'Swap', 20, 'Completed', d5, d5End],
        ['DEP-2', d2, 'First Shift', 'Van EV-2', 'EP002', 'Alex', 'Zone 1A', 'Swap', 15, 'Dispatched', d2, ''],
        [
          'DEP-3',
          isoDaysFromNow(-3),
          'Second Shift',
          'Van ICE-1',
          'EP001',
          'Jordan',
          'Zone 2',
          'Swap',
          10,
          'Completed',
          '',
          ''
        ],
        ['DEP-OLD', d40, 'First Shift', 'Van ICE-1', 'EP001', 'Jordan', 'Zone 2', 'Swap', 5, 'Completed', d40, d40],
        ['DEP-GHOST', d5, 'First Shift', 'Ghost', 'EP999', 'Jordan', 'Zone 2', 'Swap', 5, 'Completed', d5, d5End],
        [''] // skipped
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
          d10,
          'Van ICE-1',
          'EP001',
          'Brakes',
          'Pads',
          'NO',
          'Brakes',
          'Done',
          d7,
          'owner@example.com',
          'owner@example.com',
          d10,
          'Minor',
          10,
          ''
        ],
        [
          'INC-2',
          d5,
          'Van ICE-1',
          'EP001',
          'Tires',
          'Flat',
          'NO',
          'Flat',
          'Done',
          d2,
          'owner@example.com',
          'owner@example.com',
          d5,
          'Minor',
          15,
          ''
        ],
        [
          'INC-3',
          d2,
          'Van ICE-1',
          'EP001',
          'Body',
          'Mirror',
          'NO',
          'Mirror',
          '',
          '',
          '',
          'owner@example.com',
          d2,
          'Minor',
          'bad',
          ''
        ],
        [
          'INC-4',
          d5,
          'Van OOS-3',
          'EP003',
          'Engine',
          'Dead',
          'YES',
          'Engine',
          '',
          '',
          '',
          'owner@example.com',
          d5,
          'OOS',
          100,
          ''
        ],
        [
          'INC-GHOST',
          d5,
          'Ghost',
          'EP999',
          'Body',
          'Dent',
          'NO',
          'Dent',
          '',
          '',
          '',
          'owner@example.com',
          d5,
          'Minor',
          10,
          ''
        ],
        ['']
      ]
    };
  }

  test('parseAnalyticsDate_ and resolveAnalyticsWindow_ handle Dates, ISO strings, N/A, and swapped custom dates', () => {
    setupGasMocks();
    expect(analytics.parseAnalyticsDate_(null)).toBeNull();
    expect(analytics.parseAnalyticsDate_('N/A')).toBeNull();
    expect(analytics.parseAnalyticsDate_('invalid-date-xyz')).toBeNull();
    expect(analytics.parseAnalyticsDate_(new Date('2026-11-27T12:00:00Z'))).toBeInstanceOf(Date);
    expect(analytics.parseAnalyticsDate_('2026-11-27')).toBeInstanceOf(Date);
    expect(analytics.parseAnalyticsDate_('Nov 27, 2026')).toBeInstanceOf(Date);

    // Swapped start/end custom dates auto-correct
    const win = analytics.resolveAnalyticsWindow_({ startDate: '2026-11-27', endDate: '2026-11-20' }, 'America/Denver');
    expect(win.startStr).toBe('2026-11-20');
    expect(win.endStr).toBe('2026-11-27');
    expect(win.windowDays).toBe(8);
  });

  test('getMarketFleetMetrics computes utilization, EV vs ICE PM, MTTR by agency, idle rental, lemon, and expiring flags', () => {
    setupGasMocks(createAnalyticsSheets());

    const res = analytics.queryFleetReport({ windowDays: 30, includeRetired: false });
    expect(res.contractVersion).toBe('1.0');
    expect(res.marketId).toBe('DEN-01');
    expect(res.vehicles).toHaveLength(3); // Retired van excluded

    const ice1 = res.vehicles.find((v) => v.rentalId === 'EP001');
    const ev2 = res.vehicles.find((v) => v.rentalId === 'EP002');
    const oos3 = res.vehicles.find((v) => v.rentalId === 'EP003');

    // ICE-1 checks
    expect(ice1.pm.oil.status).toBe('Overdue');
    expect(ice1.pm.overall).toBe('Overdue');
    expect(ice1.idleRentalFlag).toBe(true);
    expect(ice1.lemonFlag).toBe(true);
    expect(ice1.plateExpiringSoon).toBe(true);
    expect(ice1.contractExpiringSoon).toBe(true);
    expect(ice1.healthScore).toBe(90); // 1 open minor ticket with default weight 10
    expect(ice1.mttrDays).toBe(3);

    // EV-2 checks (oil is N/A, tire rotation due soon on 60d EV cycle)
    expect(ev2.pm.oil.status).toBe('N/A');
    expect(ev2.pm.tireRotation.status).toBe('Due Soon');
    expect(ev2.pm.cleaning.status).toBe('OK');
    expect(ev2.pm.overall).toBe('Due Soon');
    expect(ev2.shiftsCount).toBe(2);
    expect(ev2.batteriesMoved).toBe(35);

    // OOS-3 checks
    expect(oos3.healthScore).toBe(0);
    expect(oos3.pm.overall).toBe('Not Logged');
    expect(oos3.downtimeDays).toBeGreaterThan(0);

    // Rollup summaries
    expect(res.summary.activeFleet).toBe(3);
    expect(res.summary.retired).toBe(1);
    expect(res.summary.idleRentalCount).toBe(1);
    expect(res.summary.lemonCount).toBe(1);
    expect(res.summary.expiringDocsCount).toBe(1);
    expect(res.mttrByAgency).toHaveLength(1);
    expect(res.mttrByAgency[0].agency).toBe('Enterprise');
    expect(res.byPowertrain.EV.count).toBe(1);
    expect(res.byOwnership.Rental.idleCount).toBe(1);

    // includeRetired: true includes Van RET-4
    const withRet = analytics.getMarketFleetMetrics({ windowDays: 30, includeRetired: true });
    expect(withRet.vehicles).toHaveLength(4);
  });

  test('writeHqSnapshot_ creates _HQ_Snapshot tab and writes normalized rollup row; handles empty sheets & errors', () => {
    const { sheets } = setupGasMocks(createAnalyticsSheets());
    const snap = analytics.writeHqSnapshot_({ windowDays: 30 });
    expect(snap.marketId).toBe('DEN-01');
    expect(sheets._HQ_Snapshot).toBeDefined();
    expect(sheets._HQ_Snapshot.data[1][0]).toBe('DEN-01');
    expect(JSON.parse(sheets._HQ_Snapshot.data[1][12]).contractVersion).toBe('1.0');

    // Empty sheets produce safe zeroed metrics
    setupGasMocks({});
    const emptyRes = analytics.getMarketFleetMetrics();
    expect(emptyRes.summary.activeFleet).toBe(0);
    expect(emptyRes.summary.fleetHealthPct).toBe(100);
    expect(emptyRes.summary.avgMttrDays).toBeNull();

    // Error handling
    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('Analytics DB down');
    });
    expect(() => analytics.getMarketFleetMetrics()).toThrow(/Failed to compute fleet metrics/);
  });

  test('getTechProfileMetrics aggregates employee shifts, hours, batteries, accidents, call-offs, and restrictions', () => {
    const base = createAnalyticsSheets();
    const d5 = dateDaysFromNow(-5, 8);
    const d5End = dateDaysFromNow(-5, 16);
    base.Deployments.push([
      'DEP-CO',
      d5,
      'First Shift',
      'Van ICE-1',
      'EP001',
      'Jordan',
      'Zone 1B',
      'Swap',
      12,
      'Completed',
      d5,
      d5End,
      'owner@example.com',
      d5,
      'Alex'
    ]);
    base.Accidents_Log = [
      ['ID', 'Date', 'Van', 'Rental ID', 'Driver', 'Filed', 'Num', 'Loc', 'Desc'],
      ['ACC-1', d5, 'Van EV-2', 'EP002', 'Alex', 'Yes', 'PD-10', 'Bumper', 'Backed into cone'],
      ['ACC-2', d5, 'Van ICE-1', 'EP001', 'Jordan', 'No', '', 'Door', 'Other driver'],
      ['']
    ];
    base.Attendance_Log = [
      ['Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By'],
      [d5, '06:00', 'Alex', 'First Shift', 'Sick', 'Flu', 'owner@example.com'],
      [d5, '06:05', 'Alex', 'First Shift', 'NCNS', 'No show', 'owner@example.com'],
      [d5, '06:10', 'Alex', 'First Shift', 'Reverted / Present', 'Arrived', 'owner@example.com'],
      ['', '', '']
    ];
    base.Restriction_Log = [
      [
        'ID',
        'Tech Name',
        'Status',
        'Date Restricted',
        'Reason',
        'Restricted By',
        'Date Lifted',
        'Lift Note',
        'Lifted By'
      ],
      ['RST-1', 'Alex', 'Lifted', d5, 'Speeding', 'owner@example.com', d5, 'Retrained', 'owner@example.com'],
      ['RST-2', 'Alex', 'Active', d5, 'Pending review', 'owner@example.com', '', '', ''],
      ['']
    ];
    base.Samsara_Log = [
      [
        'ID',
        'Tech Name',
        'Status',
        'Date Logged',
        'Violation Note',
        'Logged By',
        'Date Resolved',
        'Resolution Note',
        'Resolved By'
      ],
      ['SAM-1', 'Alex', 'Active', d5, 'Hard braking', 'Taylor Brooks (OS)', '', '', ''],
      [
        'SAM-2',
        'Alex',
        'Resolved',
        '2026-11-20',
        'Speeding',
        'Taylor Brooks (OS)',
        d5,
        'Coached',
        'Taylor Brooks (OS)'
      ],
      ['SAM-3', 'Jordan', 'Active', d5, 'Other driver', 'Taylor Brooks (OS)', '', '', ''],
      ['']
    ];
    base.Tech_Notes_Log = [
      ['ID', 'Timestamp', 'Tech Name', 'Note', 'Logged By'],
      ['NOTE-1', d5, 'Alex', 'Strong swap pace', 'Taylor Brooks (OS)'],
      ['NOTE-2', '2026-11-20', 'Jordan', 'Other tech note', 'Taylor Brooks (OS)'],
      ['']
    ];

    setupGasMocks(base);

    const m = analytics.getTechProfileMetrics('Alex');
    expect(m.techName).toBe('Alex');
    expect(Array.isArray(m.samsaraHistory)).toBe(true);
    expect(Array.isArray(m.runningNotes)).toBe(true);
    expect(m.summary.totalShifts).toBe(3); // 2 primary + 1 co-driver
    expect(m.summary.primaryShifts).toBe(2);
    expect(m.summary.coDriverShifts).toBe(1);
    expect(m.summary.totalBatteriesMoved).toBe(47);
    expect(m.summary.accidentsCount).toBe(1);
    expect(m.summary.sickCount).toBe(1);
    expect(m.summary.ncnsCount).toBe(1);
    expect(m.summary.restrictionsTotal).toBe(2);
    expect(m.summary.activeRestrictionsCount).toBe(1);
    expect(m.recentShifts).toHaveLength(3);

    // Missing techName throws
    expect(() => analytics.getTechProfileMetrics('')).toThrow(/Tech name is required/);

    // Empty sheets produce clean zero summary
    setupGasMocks({});
    const emptyM = analytics.getTechProfileMetrics('Ghost');
    expect(emptyM.summary.totalShifts).toBe(0);
    expect(emptyM.accidents).toHaveLength(0);
  });

  test('getMarketFleetMetrics supports daily, shift_slots (auto active shifts), hours modes and baseline resets', () => {
    const base = createAnalyticsSheets();
    // Configure a 2-shift market (Shift 3 disabled) and custom idle threshold
    base._Config.push(
      ['Shift_1_Enabled', 'TRUE'],
      ['Shift_2_Enabled', 'TRUE'],
      ['Shift_3_Enabled', 'FALSE'],
      ['Util_Mode', 'shift_slots'],
      ['Util_Target_Shifts_Per_Day', 'auto'],
      ['Util_Target_Hours_Per_Day', '16'],
      ['Util_Idle_Threshold_Pct', '25']
    );

    // Give Van EV-2 (row 2) a per-vehicle baseline date of 3 days ago so its 5-day-old shift is excluded
    const baseIso = isoDaysFromNow(-3);
    while (base.Vehicles[2].length < 33) base.Vehicles[2].push('');
    base.Vehicles[2][32] = baseIso;

    setupGasMocks(base);

    // 1. Default shift_slots mode (auto = 2 shifts/day) with baselines respected
    const slotMetrics = analytics.getMarketFleetMetrics({ windowDays: 10 });
    expect(slotMetrics.window.utilMode).toBe('shift_slots');
    expect(slotMetrics.window.targetShiftsPerDay).toBe(2);
    expect(slotMetrics.window.idleThresholdPct).toBe(25);
    const evClamped = slotMetrics.vehicles.find((v) => v.rentalId === 'EP002');
    expect(evClamped.baselineApplied).toBe(true);
    expect(evClamped.effectiveDays).toBe(4); // -3..0 inclusive
    expect(evClamped.shiftsCount).toBe(1); // only the -2d shift counts (not -5d)
    expect(evClamped.utilizationPct).toBe(Math.round((1 / (4 * 2)) * 100));

    // 2. Raw bypass (respectBaselines: false) includes both shifts over full 10d window
    const rawMetrics = analytics.getMarketFleetMetrics({ windowDays: 10, utilMode: 'daily', respectBaselines: false });
    const evRaw = rawMetrics.vehicles.find((v) => v.rentalId === 'EP002');
    expect(evRaw.baselineApplied).toBe(false);
    expect(evRaw.effectiveDays).toBe(10);
    expect(evRaw.shiftsCount).toBe(2);
    expect(evRaw.utilizationPct).toBe(20); // 2 active days / 10d

    // 3. Hours mode override
    const hoursMetrics = analytics.getMarketFleetMetrics({
      windowDays: 10,
      utilMode: 'hours',
      respectBaselines: false
    });
    expect(hoursMetrics.window.utilMode).toBe('hours');
    const evHours = hoursMetrics.vehicles.find((v) => v.rentalId === 'EP002');
    expect(evHours.utilizationPct).toBe(Math.round((evHours.totalHoursOut / (10 * 16)) * 100));

    // 4. Market-wide baseline floor clamps all vehicles
    base._Config.push(['Util_Baseline_Date', isoDaysFromNow(-2)]);
    setupGasMocks(base);
    const mktBaseMetrics = analytics.getMarketFleetMetrics({ windowDays: 30, utilMode: 'daily' });
    expect(mktBaseMetrics.window.marketBaselineDate).toBe(isoDaysFromNow(-2));
    const iceVan = mktBaseMetrics.vehicles.find((v) => v.rentalId === 'EP001');
    expect(iceVan.baselineApplied).toBe(true);
    expect(iceVan.effectiveDays).toBe(3);
  });

  test('queryServiceAuditReport returns cleaned active and all service records', () => {
    setupGasMocks({
      Vehicles: [
        ['Name', 'Rental ID', 'Agency', 'Model', 'VIN', 'Plate', 'Exp', 'Sam', 'Link', 'Status'],
        ['Van #11', 'P91032846', 'Enterprise', 'Transit', 'VIN11', 'PLT11', '', '', '', 'Out of Service']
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
          'INC-OPEN',
          '2026-12-01',
          'Van #11',
          'P91032846',
          'Brakes',
          'Line 1\nLine 2',
          'YES',
          'No brakes',
          '',
          '',
          '',
          'admin',
          '',
          'OOS',
          100,
          'Waiting on\nparts'
        ],
        [
          'INC-DONE',
          '2026-11-15',
          'Van #11',
          'P91032846',
          'Body',
          'Scratch',
          'NO',
          'Minor',
          'Buffed',
          '2026-11-16',
          'tech',
          'admin',
          '',
          'Minor',
          10,
          ''
        ]
      ]
    });

    const activeRep = analytics.queryServiceAuditReport({ statusFilter: 'active' });
    expect(activeRep.records).toHaveLength(1);
    expect(activeRep.records[0].id).toBe('INC-OPEN');
    expect(activeRep.records[0].description).toBe('Line 1 | Line 2');
    expect(activeRep.records[0].vin).toBe('VIN11');

    const allRep = analytics.queryServiceAuditReport({ statusFilter: 'all' });
    expect(allRep.records).toHaveLength(2);
    expect(allRep.summary.openCount).toBe(1);
    expect(allRep.summary.resolvedCount).toBe(1);
  });
});
