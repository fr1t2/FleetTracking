const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { fleet } = loadAllGasGlobals();

describe('FleetManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function baseFleetSheets() {
    return {
      _Config: [
        ['Key', 'Value'],
        ['Notify_Service_Mode', 'Immediate'],
        ['Notify_Service_Emails', 'fleet@example.com'],
        ['Notify_Fleet_Mode', 'Immediate'],
        ['Notify_Fleet_Emails', 'ops@example.com'],
        ['Notify_Accident_Mode', 'Immediate'],
        ['Notify_Accident_Emails', 'safety@example.com']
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
          'RetNotes'
        ],
        [
          'Van 1',
          'EP001',
          'Enterprise',
          'Transit',
          'V1',
          'PLT1',
          new Date(Date.UTC(2027, 0, 1)),
          'SAM1',
          '',
          'Out of Service',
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
          'Van',
          '',
          '',
          '',
          ''
        ],
        [
          'Van 2',
          'EP002',
          'Penske',
          'Equinox',
          'V2',
          'PLT2',
          '',
          'SAM2',
          '',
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
          'No',
          'SUV',
          '',
          '',
          '',
          ''
        ]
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
          '2026-11-20',
          'Van 1',
          'EP001',
          'Engine',
          'No start',
          'YES',
          'Engine',
          '',
          '',
          '',
          'owner@example.com',
          '',
          'OOS',
          100,
          ''
        ],
        [
          'INC-2',
          '2026-11-21',
          'Van 1',
          'EP001',
          'Brakes',
          'No brakes',
          'YES',
          'Brakes',
          '',
          '',
          '',
          'owner@example.com',
          '',
          'OOS',
          100,
          ''
        ]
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
          'Staged'
        ],
        [
          'Alex',
          '555-0100',
          'First Shift',
          new Date(Date.UTC(1899, 11, 30, 6, 0)),
          new Date(Date.UTC(1899, 11, 30, 14, 30)),
          'Mon-Fri',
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
          '{"shift":"First Shift","status":"Active","zone":""}'
        ],
        [
          'Jordan',
          '555-0101',
          'Second Shift',
          '',
          '',
          '',
          'Yes',
          'No',
          'Yes',
          'Available',
          '',
          'Active',
          'No',
          'No',
          'No',
          'No',
          '',
          'No',
          '{bad-json'
        ]
      ],
      Audit_Log: [['Log ID', 'Timestamp', 'User', 'Action', 'Entity', 'Record ID', 'Details']]
    };
  }

  test('processCheckInVehicle checks van into Warehouse, closes open ticket, and validates inputs', () => {
    const { sheets } = setupGasMocks(baseFleetSheets());
    const res = fleet.processCheckInVehicle({ rentalId: 'EP001', resolutionNotes: 'Fixed starter' });
    expect(res.success).toBe(true);
    expect(sheets.Vehicles.data[1][9]).toBe('Warehouse (Ready)');
    expect(sheets.Incidents_Service.data[2][8]).toBe('Fixed starter');

    expect(() => fleet.processCheckInVehicle({})).toThrow(/No vehicle identifier/);
    expect(() => fleet.processCheckInVehicle({ rentalId: 'MISSING' })).toThrow(/not found/);
  });

  test('logNewServiceNeed, appendServiceProgressNote, and closeServiceIssue handle OOS, multiple OOS, Minor, and errors', () => {
    const { sheets, sentEmails } = setupGasMocks(baseFleetSheets());

    // Closing INC-1 on Van 1 leaves Van 1 OOS because INC-2 is still open OOS
    fleet.closeServiceIssue({ incidentId: 'INC-1', rentalId: 'EP001', resolutionNotes: 'Starter fixed' });
    expect(sheets.Vehicles.data[1][9]).toBe('Out of Service');

    // Closing INC-2 returns Van 1 to Ready
    fleet.closeServiceIssue({ incidentId: 'INC-2', rentalId: 'EP001', resolutionNotes: 'Brakes fixed' });
    expect(sheets.Vehicles.data[1][9]).toBe('Warehouse (Ready)');

    // Log OOS on Van 2
    const svc = fleet.logNewServiceNeed({
      rentalId: 'EP002',
      cleanName: 'Van 2',
      category: 'Brakes',
      statusImpact: 'Brake pad worn',
      description: 'Needs pads',
      isOos: true,
      impactWeight: 50,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(svc.success).toBe(true);
    expect(sheets.Vehicles.data[2][9]).toBe('Out of Service');
    expect(sentEmails).toHaveLength(1);

    // Log Minor ticket (no OOS)
    const minor = fleet.logNewServiceNeed({
      rentalId: 'EP001',
      cleanName: 'Van 1',
      category: 'Body',
      statusImpact: 'Scratch',
      description: 'Door scratch',
      isOos: false
    });
    expect(minor.success).toBe(true);

    // Append progress notes
    fleet.appendServiceProgressNote({
      incidentId: svc.incidentId,
      note: 'Ordered parts',
      loggedBy: 'Taylor Brooks (OS)'
    });
    fleet.appendServiceProgressNote({
      incidentId: svc.incidentId,
      note: 'Parts arrived',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(sheets.Incidents_Service.data[3][15]).toContain('Ordered parts');

    expect(() => fleet.appendServiceProgressNote({ incidentId: svc.incidentId, note: '   ' })).toThrow(/empty/);
    expect(() => fleet.appendServiceProgressNote({ incidentId: 'NOPE', note: 'Hi' })).toThrow(/not found/);

    // Missing sheet error paths
    setupGasMocks({});
    expect(() => fleet.appendServiceProgressNote({ incidentId: 'INC-1', note: 'Test' })).toThrow(/not found/);
    expect(() => fleet.logNewServiceNeed({ rentalId: 'EP001' })).toThrow(/Log service failed/);
    expect(() => fleet.closeServiceIssue({ incidentId: 'INC-1', rentalId: 'EP001' })).toThrow(/Close ticket failed/);
  });

  test('processAddVehicle, updateVehicleDetails, logRoutineMaintenance, decommissionVehicle, unretireVehicle + error paths', () => {
    const { sheets, sentEmails } = setupGasMocks(baseFleetSheets());

    fleet.processAddVehicle({
      vanName: 'Van 3',
      rentalId: 'EP003',
      owner: 'Penske',
      makeModel: 'BrightDrop',
      plate: 'PLT3',
      coast: 'Yes',
      type: 'EV',
      powertrain: 'EV',
      ownershipType: 'Leased',
      contractEndDate: '2028-12-31',
      odometer: '5000',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(sheets.Vehicles.data).toHaveLength(4);

    // Update with changes and with no changes
    fleet.updateVehicleDetails({
      rentalId: 'EP001',
      vanName: 'Van 1 Updated',
      owner: 'Enterprise',
      makeModel: 'Transit',
      vin: 'V1',
      licensePlate: 'PLT1',
      plateExpDate: '2028-01-01',
      samsaraSerial: 'SAM1',
      samsaraLink: '',
      addons: 'Shelving',
      coast: 'Yes',
      type: 'Van',
      powertrain: 'Hybrid',
      ownershipType: 'Owned',
      contractEndDate: '',
      odometer: '22000'
    });
    fleet.updateVehicleDetails({
      rentalId: 'EP001',
      vanName: 'Van 1 Updated',
      owner: 'Enterprise',
      makeModel: 'Transit',
      vin: 'V1',
      licensePlate: 'PLT1',
      plateExpDate: '2028-01-01',
      samsaraSerial: 'SAM1',
      samsaraLink: '',
      addons: 'Shelving',
      coast: 'Yes',
      type: 'Van'
    });
    expect(() => fleet.updateVehicleDetails({ rentalId: 'NOPE' })).toThrow(/not found/);

    fleet.logRoutineMaintenance({ type: 'oil', rentalId: 'EP003', date: '2026-11-27', miles: '12000' });
    fleet.logRoutineMaintenance({ type: 'tires', rentalId: 'EP003', date: '2026-11-27' });
    fleet.logRoutineMaintenance({ type: 'tire_rotation', rentalId: 'EP003', date: '2026-11-27', miles: '12500' });
    fleet.logRoutineMaintenance({
      type: 'cleaning',
      rentalId: 'EP003',
      date: '2026-11-27',
      cleanedBy: 'Alex',
      notes: 'Full detail'
    });
    expect(sheets.Vehicles.data[3][28]).toBe(12500);
    expect(sheets.Vehicles.data[3][29]).toBe('2026-11-27');
    expect(sheets.Vehicles.data[3][30]).toBe('2026-11-27');
    expect(sheets.Vehicles.data[3][31]).toBe('Alex');
    expect(() => fleet.logRoutineMaintenance({ type: 'invalid', rentalId: 'EP003', date: '2026-11-27' })).toThrow(
      /Unsupported maintenance type/
    );
    expect(() => fleet.logRoutineMaintenance({ type: 'oil', rentalId: 'NOPE' })).toThrow(/not found/);

    fleet.decommissionVehicle({
      rentalId: 'EP003',
      reason: 'Lease ended',
      samRemoved: true,
      assetsRemoved: true,
      opsNotified: true,
      clean: true,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(sheets.Vehicles.data[3][9]).toBe('Decommissioned');
    expect(() => fleet.decommissionVehicle({ rentalId: 'NOPE', reason: 'x' })).toThrow(/not found/);

    fleet.unretireVehicle({
      rentalId: 'EP003',
      vanName: 'Van 3 Back',
      owner: 'Penske',
      makeModel: 'Sprinter',
      vin: 'V3',
      licensePlate: 'PLT3',
      plateExpDate: '2028-01-01',
      samsaraSerial: 'S3',
      samsaraLink: '',
      serviceNum: 'SV-3',
      addons: 'Clean',
      coast: 'Yes',
      type: 'Van',
      lastOil: '2026-11-27',
      lastOilMiles: '12000',
      lastTires: '2026-11-27',
      powertrain: 'EV',
      ownershipType: 'Leased',
      contractEndDate: '2029-01-01',
      odometer: '13000',
      reason: 'Lease renewed',
      samInstalled: true,
      assetsReady: true,
      safetyPassed: true,
      clean: true,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(sheets.Vehicles.data[3][9]).toBe('Warehouse (Ready)');
    expect(() => fleet.unretireVehicle({ rentalId: 'NOPE', reason: 'x' })).toThrow(/not found/);
    expect(sentEmails.length).toBeGreaterThanOrEqual(3);

    // Force add vehicle error
    setupGasMocks({});
    expect(() => fleet.processAddVehicle({ rentalId: 'X' })).toThrow(/Add vehicle failed/);
  });

  test('logAccidentReport creates Accidents_Log, linked service ticket, and handles error paths', () => {
    const { sheets, sentEmails } = setupGasMocks(baseFleetSheets());
    const res = fleet.logAccidentReport({
      rentalId: 'EP002',
      cleanName: 'Van 2',
      driver: 'Alex',
      reportFiled: 'Yes',
      reportNumber: 'PD-101',
      damageLocation: 'Rear door',
      description: 'Minor dent',
      createServiceTicket: true,
      isOos: true,
      impactWeight: 20,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(res.success).toBe(true);
    expect(res.serviceTicketId).toBeTruthy();
    expect(sheets.Accidents_Log.data).toHaveLength(2);
    expect(sentEmails).toHaveLength(1);

    // Without linked service ticket
    const res2 = fleet.logAccidentReport({
      rentalId: 'EP001',
      cleanName: 'Van 1',
      driver: 'Jordan',
      reportFiled: 'No',
      damageLocation: 'Bumper',
      createServiceTicket: false
    });
    expect(res2.serviceTicketId).toBe('');

    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('Acc fail');
    });
    expect(() => fleet.logAccidentReport({ rentalId: 'EP001' })).toThrow(/Accident report failed/);
  });

  test('tech profile editing, staging, attendance, restrictions, deactivation, and error paths', () => {
    const { sheets } = setupGasMocks(baseFleetSheets());

    // Edit existing (with Date start/end) & no-change edit & create new tech
    fleet.processEditTech({
      origName: 'Alex',
      name: 'Alex',
      phone: '555-9999',
      shift: 'First Shift',
      start: '06:00',
      end: '14:30',
      workDays: 'Mon-Fri',
      status: 'Available',
      hrStatus: 'Active',
      passedTest: true,
      goFast: true,
      coast: true,
      evgo: true,
      trainer: false,
      restricted: false,
      samsaraViolation: false,
      notes: 'Good',
      flagged: '',
      needsTraining: true,
      employmentType: 'Part-Time'
    });
    fleet.processEditTech({
      origName: '',
      name: 'NewTech',
      phone: '',
      shift: 'Second Shift',
      status: 'Available'
    });
    expect(sheets.Tech_Profiles.data).toHaveLength(4);
    expect(sheets.Tech_Profiles.data[1][17]).toBe('Yes');
    expect(sheets.Tech_Profiles.data[1][19]).toBe('Part-Time');
    const techEditAudit = sheets.Audit_Log.data.find((r) => r[3] === 'EDIT_TECH');
    expect(techEditAudit[8]).toBe('Alex');
    expect(techEditAudit[6]).toContain('Alex');
    expect(JSON.parse(techEditAudit[9]).some((c) => c.field === 'Employment Type' && c.new === 'Part-Time')).toBe(true);
    const techCreateAudit = sheets.Audit_Log.data.find((r) => r[3] === 'CREATE_TECH');
    expect(techCreateAudit[8]).toBe('NewTech');

    // Staging & stage actions (including invalid JSON row Jordan)
    fleet.saveStagedTechs({ techs: ['Alex', 'NewTech'], shift: 'First Shift' });
    fleet.updateTechStageAction({ techName: 'Alex', action: 'zone', zone: 'Zone 1A' });
    fleet.updateTechStageAction({ techName: 'Alex', action: 'absent', status: 'Sick', notes: 'Flu' });
    fleet.updateTechStageAction({ techName: 'Alex', action: 'revert' });
    fleet.updateTechStageAction({ techName: 'Jordan', action: 'absent', status: 'NCNS', notes: 'No show' });
    fleet.updateTechStageAction({ techName: 'NewTech', action: 'remove' });
    expect(() => fleet.updateTechStageAction({ techName: 'Ghost', action: 'remove' })).toThrow(/Tech not found/);

    fleet.clearStagedTechs();
    expect(sheets.Tech_Profiles.data[1][18]).toBe('');

    // Restrictions
    fleet.processRestrictionAction({ techName: 'Alex', action: 'restrict', reason: 'Mirror hit' });
    expect(sheets.Tech_Profiles.data[1][8]).toBe('Yes');
    fleet.processRestrictionAction({ techName: 'Alex', action: 'lift', liftNote: 'Retrained' });
    expect(sheets.Tech_Profiles.data[1][8]).toBe('No');
    fleet.processRestrictionAction({ techName: 'Jordan', action: 'lift', liftNote: 'Legacy cleared' });
    expect(sheets.Tech_Profiles.data[2][8]).toBe('No');
    expect(() => fleet.processRestrictionAction({ techName: 'Ghost', action: 'restrict' })).toThrow(/not found/);
    expect(() => fleet.processRestrictionAction({ techName: 'Alex', action: 'bad' })).toThrow(/Invalid/);

    // Deactivation (with existing notes and without)
    fleet.deactivateTech({
      techName: 'Alex',
      hrStatus: 'Terminated',
      reason: 'Resigned',
      loggedBy: 'Taylor Brooks (OS)'
    });
    fleet.deactivateTech({ techName: 'NewTech' });
    expect(sheets.Tech_Profiles.data[1][9]).toBe('Inactive');
    expect(() => fleet.deactivateTech({ techName: 'Ghost' })).toThrow(/not found/);

    // Missing Tech_Profiles sheet errors
    setupGasMocks({});
    expect(() => fleet.processEditTech({ origName: 'Alex', name: 'Alex' })).toThrow(/Tech update failed/);
    expect(() => fleet.saveStagedTechs({ techs: [] })).toThrow(/Failed to stage shift/);
    expect(() => fleet.clearStagedTechs()).toThrow(/Failed to clear bullpen/);
    expect(() => fleet.deactivateTech({ techName: 'Alex' })).toThrow(/Tech_Profiles sheet not found/);
  });

  test('resetVehicleUtilBaseline sets/clears Col AG and closeServiceIssue supports resetUtilBaseline', () => {
    const { sheets } = setupGasMocks(baseFleetSheets());

    // Set explicit baseline date
    const setRes = fleet.resetVehicleUtilBaseline({
      rentalId: 'EP001',
      baselineDate: '2026-11-15',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(setRes.success).toBe(true);
    expect(setRes.baselineDate).toBe('2026-11-15');
    expect(sheets.Vehicles.data[1][32]).toBe('2026-11-15');

    // Clear baseline date
    const clrRes = fleet.resetVehicleUtilBaseline({
      rentalId: 'EP001',
      clear: true,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(clrRes.baselineDate).toBe('');
    expect(sheets.Vehicles.data[1][32]).toBe('');

    // Closing OOS ticket with resetUtilBaseline stamps today's date in Col AG
    fleet.closeServiceIssue({
      incidentId: 'INC-1',
      rentalId: 'EP001',
      resolutionNotes: 'Engine replaced',
      resetUtilBaseline: true,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(String(sheets.Vehicles.data[1][32])).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // Missing vehicle & missing sheet errors
    expect(() => fleet.resetVehicleUtilBaseline({ rentalId: 'GHOST' })).toThrow(/not found/);
    setupGasMocks({});
    expect(() => fleet.resetVehicleUtilBaseline({ rentalId: 'EP001' })).toThrow(/Vehicles sheet not found/);
  });

  test('processSamsaraAction and addTechRunningNote maintain dedicated historical ledgers & audit logs', () => {
    const { sheets } = setupGasMocks(baseFleetSheets());

    const logRes = fleet.processSamsaraAction({
      techName: 'Alex',
      action: 'log',
      note: 'Speeding 12mph over on I-25',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(logRes.success).toBe(true);
    expect(sheets.Samsara_Log.data).toHaveLength(2);
    expect(sheets.Tech_Profiles.data[1][15]).toBe('Yes');
    expect(sheets.Tech_Profiles.data[1][16]).toBe('Speeding 12mph over on I-25');

    const resRes = fleet.processSamsaraAction({
      techName: 'Alex',
      action: 'resolve',
      resolutionNote: 'Coached on highway speed limits',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(resRes.success).toBe(true);
    expect(sheets.Samsara_Log.data[1][2]).toBe('Resolved');
    expect(sheets.Samsara_Log.data[1][7]).toBe('Coached on highway speed limits');
    expect(sheets.Tech_Profiles.data[1][15]).toBe('No');

    fleet.processSamsaraAction({
      techName: 'Jordan',
      action: 'resolve',
      resolutionNote: 'Legacy coaching completed',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(sheets.Samsara_Log.data).toHaveLength(3);

    const noteRes = fleet.addTechRunningNote({
      techName: 'Alex',
      note: 'Strong swap pace, mentored new hire',
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(noteRes.success).toBe(true);
    expect(sheets.Tech_Notes_Log.data).toHaveLength(2);
    expect(sheets.Tech_Notes_Log.data[1][3]).toBe('Strong swap pace, mentored new hire');

    expect(() => fleet.processSamsaraAction({ techName: 'Alex', action: 'log', note: '' })).toThrow(
      /violation note is required/
    );
    expect(() => fleet.processSamsaraAction({ techName: 'Alex', action: 'resolve', resolutionNote: '' })).toThrow(
      /resolution/
    );
    expect(() => fleet.processSamsaraAction({ techName: 'Alex', action: 'invalid' })).toThrow(/Invalid Samsara action/);
    expect(() => fleet.processSamsaraAction({ techName: 'Ghost', action: 'log', note: 'x' })).toThrow(/not found/);
    expect(() => fleet.addTechRunningNote({ techName: '', note: 'x' })).toThrow(/Tech name is required/);
    expect(() => fleet.addTechRunningNote({ techName: 'Alex', note: '' })).toThrow(/cannot be empty/);
  });

  test('processAddVehicle blocks duplicate rentalId/VIN and decommissionVehicle records unchecked items', () => {
    const { sheets } = setupGasMocks(baseFleetSheets());

    expect(() =>
      fleet.processAddVehicle({
        vanName: 'Van 1 Dup',
        rentalId: 'EP001',
        plate: 'PLT-X'
      })
    ).toThrow(/already exists/);

    const decRes = fleet.decommissionVehicle({
      rentalId: 'EP002',
      reason: 'Lease ended',
      samRemoved: true,
      assetsRemoved: false,
      opsNotified: true,
      clean: false,
      loggedBy: 'Taylor Brooks (OS)'
    });
    expect(decRes.success).toBe(true);
    expect(sheets.Vehicles.data[2][9]).toBe('Decommissioned');
    expect(sheets.Vehicles.data[2][24]).toContain('Missing Checklist: Assets Removed, Cleaned');
  });
});
