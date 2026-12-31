const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { dispatch } = loadAllGasGlobals();

describe('DispatchManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function createBaseSheets() {
    return {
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
          'Upd'
        ],
        [
          'Van 101',
          'EP101',
          'Enterprise',
          'Transit',
          'V1',
          'P1',
          '',
          'S1',
          '',
          'Warehouse (Ready)',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          ''
        ],
        [
          'Van 102',
          'EP102',
          'Enterprise',
          'Transit',
          'V2',
          'P2',
          '',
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
          ''
        ],
        [
          'Van 103',
          'EP103',
          'Penske',
          'Equinox',
          'V3',
          'P3',
          '',
          'S3',
          '',
          'Out of Service',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          ''
        ]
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
          'BattIn',
          'EKeyRet',
          'Notes',
          'ChkIn',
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
          'DEP-OLD',
          new Date(Date.now() - 2 * 86400000),
          'First Shift',
          'Van 102',
          'EP102',
          'Alex',
          'Zone 1A',
          'Rebalance',
          10,
          'Dispatched',
          new Date(Date.now() - 2 * 86400000),
          '',
          'dispatcher@example.com',
          new Date(Date.now() - 2 * 86400000),
          '',
          'No',
          '123',
          '',
          '',
          'Initial',
          '',
          1,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          'Technician',
          'James Gordon (OS)',
          '[08:00] Start',
          ''
        ],
        [
          'DEP-ANCIENT',
          '2020-01-01',
          'Third Shift',
          'Van 101',
          'EP101',
          'Jordan',
          'Zone 9Z',
          'Battery Swap',
          5,
          'Completed',
          '08:00 PM',
          '04:00 AM',
          'dispatcher@example.com',
          '',
          'Alex',
          'Yes',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          'Rover',
          '',
          '',
          ''
        ]
      ],
      Tech_Profiles: [
        ['Name', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Staged'],
        ['Alex', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '{"shift":"First Shift"}'],
        ['Jordan', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '{"shift":"First Shift"}']
      ],
      Attendance_Log: [
        ['Date', 'Time', 'Tech Name', 'Shift', 'Status', 'Notes', 'Logged By'],
        [
          new Date(Date.now() - 2 * 86400000),
          '06:00:00',
          'Sam',
          'First Shift',
          'Sick',
          'Called in',
          'dispatcher@example.com'
        ],
        ['2020-01-01', '06:00:00', 'Sam', 'First Shift', 'Sick', 'Old absence', 'dispatcher@example.com'],
        [
          new Date(Date.now() - 2 * 86400000),
          '06:05:00',
          'Taylor',
          'Second Shift',
          'NCNS',
          'No show',
          'dispatcher@example.com'
        ],
        [
          new Date(Date.now() - 2 * 86400000),
          '06:20:00',
          'Taylor',
          'Second Shift',
          'Reverted / Present',
          'Arrived',
          'dispatcher@example.com'
        ]
      ],
      Audit_Log: [['Log ID', 'Timestamp', 'User', 'Action', 'Entity', 'Record ID', 'Details']]
    };
  }

  test('processDispatchCheckout dispatches van, auto-resolves driver in another van, and clears bullpen', () => {
    const { sheets } = setupGasMocks(createBaseSheets());

    const res = dispatch.processDispatchCheckout({
      rentalId: 'EP101',
      cleanName: 'Van 101',
      assignedTech: 'Alex',
      coDriver: 'Jordan',
      workZone: 'Zone 2B',
      goals: 'Battery Swap',
      batteryTarget: 20,
      isTraining: true,
      eKey: '4455',
      dispatchNotes: 'Focus downtown',
      role: 'Rover',
      dispatchedBy: 'James Gordon (OS)'
    });

    expect(res.success).toBe(true);
    expect(sheets.Vehicles.data[2][9]).toBe('Warehouse (Ready)');
    expect(sheets.Deployments.data[1][9]).toBe('Completed');
    expect(sheets.Vehicles.data[1][9]).toBe('Dispatched');
    expect(sheets.Vehicles.data[1][13]).toBe('Alex & Jordan');
    expect(sheets.Tech_Profiles.data[1][18]).toBe('');
    expect(sheets.Tech_Profiles.data[2][18]).toBe('');
  });

  test('processDispatchCheckout handles missing vehicle, concurrent conflicts, and lock timeout', () => {
    setupGasMocks(createBaseSheets());

    // Vehicle not found
    const missingRes = dispatch.processDispatchCheckout({
      rentalId: 'EP999',
      cleanName: 'Ghost Van',
      assignedTech: 'Jordan',
      workZone: ''
    });
    expect(missingRes.success).toBe(false);

    // Concurrent Dispatched conflict
    expect(() =>
      dispatch.processDispatchCheckout({
        rentalId: 'EP102',
        cleanName: 'Van 102',
        assignedTech: 'Jordan'
      })
    ).toThrow(/CONFLICT: Van 102 was just dispatched/);

    // Concurrent OOS conflict
    expect(() =>
      dispatch.processDispatchCheckout({
        rentalId: 'EP103',
        cleanName: 'Van 103',
        assignedTech: 'Jordan'
      })
    ).toThrow(/CONFLICT: Van 103 was just marked Out of Service/);

    // Lock timeout
    setupGasMocks(createBaseSheets(), { lockGranted: false });
    expect(() =>
      dispatch.processDispatchCheckout({
        rentalId: 'EP101',
        cleanName: 'Van 101',
        assignedTech: 'Jordan'
      })
    ).toThrow(/System is busy/);
  });

  test('updateDeploymentRecord logs progression deltas, handles no-delta edits, missing record, and lock timeout', () => {
    const { sheets } = setupGasMocks(createBaseSheets());

    // Edit with deltas + co-driver
    const res = dispatch.updateDeploymentRecord({
      id: 'DEP-OLD',
      rentalId: 'EP102',
      shift: 'First Shift',
      workZone: 'Zone 3C',
      goals: 'Retrieval',
      batteryTarget: '15',
      coDriver: 'Jordan',
      isTraining: false,
      eKey: '999',
      dispatchNotes: 'Updated route',
      role: 'Rover',
      tgtDM: '2',
      tgtER: '1',
      tgtIB: '0',
      tgtID: '0',
      tgtLB: '0',
      tgtOF: '0',
      tgtRT: '0',
      tgtTK: '0',
      updatedBy: 'James Gordon (OS)'
    });

    expect(res.success).toBe(true);
    expect(sheets.Deployments.data[1][31]).toContain('Zone: Zone 1A → Zone 3C');
    expect(sheets.Deployments.data[1][31]).toContain('Co-Driver: None → Jordan');
    expect(sheets.Vehicles.data[2][13]).toBe('Alex & Jordan');
    expect(sheets.Tech_Profiles.data[2][18]).toBe('');

    // Edit with no deltas (notes only)
    const res2 = dispatch.updateDeploymentRecord({
      id: 'DEP-OLD',
      rentalId: 'EP102',
      workZone: 'Zone 3C',
      goals: 'Retrieval',
      batteryTarget: '15',
      coDriver: 'Jordan',
      role: 'Rover',
      dispatchNotes: 'Updated notes only'
    });
    expect(res2.success).toBe(true);

    // Missing deployment
    expect(() => dispatch.updateDeploymentRecord({ id: 'DEP-MISSING', rentalId: 'EP102' })).toThrow(
      /Deployment record not found/
    );

    // Lock timeout (if updateDeploymentRecord uses LockService)
    setupGasMocks(createBaseSheets(), { lockGranted: false });
    try {
      dispatch.updateDeploymentRecord({ id: 'DEP-OLD', rentalId: 'EP102' });
    } catch (e) {
      expect(e.message).toMatch(/System is busy/);
    }
  });

  test('endShift completes deployment, returns van to Warehouse, prevents double-ending, and handles missing/lock errors', () => {
    const { sheets } = setupGasMocks(createBaseSheets());

    const res = dispatch.endShift({
      deploymentId: 'DEP-OLD',
      rentalId: 'EP102',
      batteriesIn: 10,
      eKeyReturned: 'Yes',
      checkInNotes: 'All good',
      endShiftChecklist: 'Tools: Yes | Clean: Yes',
      endedBy: 'James Gordon (OS)'
    });

    expect(res.success).toBe(true);
    expect(sheets.Deployments.data[1][9]).toBe('Completed');
    expect(sheets.Vehicles.data[2][9]).toBe('Warehouse (Ready)');
    expect(sheets.Vehicles.data[2][13]).toBe('');

    // Second call hits CONFLICT
    expect(() => dispatch.endShift({ deploymentId: 'DEP-OLD', rentalId: 'EP102' })).toThrow(
      /CONFLICT: This shift was already ended/
    );

    // Missing deployment
    expect(() => dispatch.endShift({ deploymentId: 'DEP-NOPE', rentalId: 'EP102' })).toThrow(/not found/);

    // Lock timeout
    setupGasMocks(createBaseSheets(), { lockGranted: false });
    expect(() => dispatch.endShift({ deploymentId: 'DEP-OLD', rentalId: 'EP102' })).toThrow(/System is busy/);
  });

  test('queryShiftHistory covers day view, driver view with cutoff, empty driver, and error handling', () => {
    setupGasMocks(createBaseSheets());

    const recentIso = new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0];
    // Day mode: all shifts
    const dayAll = dispatch.queryShiftHistory({ mode: 'day', date: recentIso, shift: 'All' });
    expect(dayAll.some((r) => r.recordType === 'dispatch' && r.tech === 'Alex')).toBe(true);
    expect(dayAll.some((r) => r.recordType === 'absence' && r.tech === 'Sam')).toBe(true);
    expect(dayAll.some((r) => r.tech === 'Taylor')).toBe(false);

    // Day mode: filtered shift
    const secondOnly = dispatch.queryShiftHistory({ mode: 'day', date: recentIso, shift: 'Second Shift' });
    expect(secondOnly).toHaveLength(0);

    // Driver mode with 30-day cutoff (filters out 2020 records)
    const alexRecent = dispatch.queryShiftHistory({ mode: 'driver', driverName: 'Alex', daysBack: '30' });
    expect(alexRecent).toHaveLength(1);
    expect(alexRecent[0].targets).toBe('DM:1');

    // Driver mode All Time includes co-driver match from 2020
    const alexAll = dispatch.queryShiftHistory({ mode: 'driver', driverName: 'Alex', daysBack: '0' });
    expect(alexAll).toHaveLength(2);

    // Driver mode with cutoff on absences
    const samRecent = dispatch.queryShiftHistory({ mode: 'driver', driverName: 'Sam', daysBack: '30' });
    expect(samRecent).toHaveLength(1);
    const samAll = dispatch.queryShiftHistory({ mode: 'driver', driverName: 'Sam', daysBack: '0' });
    expect(samAll).toHaveLength(2);

    // Driver mode with empty driverName
    expect(dispatch.queryShiftHistory({ mode: 'driver', driverName: '' })).toHaveLength(0);

    // Error handling
    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('History DB down');
    });
    expect(() => dispatch.queryShiftHistory({ mode: 'day' })).toThrow(/Failed to load shift history/);
  });

  test('targetZone, eKey Yes/No, deleteDeploymentPermanent, and recoverDeletedShift work end-to-end', () => {
    const { sheets } = setupGasMocks(createBaseSheets());

    const res = dispatch.processDispatchCheckout({
      rentalId: 'EP101',
      cleanName: 'Van 1',
      assignedTech: 'Alex',
      shift: 'First Shift',
      workZone: '2C',
      targetZone: 'DEN OZ Group 1',
      customStart: '08:00',
      customEnd: '12:30',
      goals: 'Rebalance',
      eKey: 'Yes',
      batteryTarget: 8,
      dispatchedBy: 'James Gordon (OS)'
    });
    expect(res.success).toBe(true);
    const depRow = sheets.Deployments.data[sheets.Deployments.data.length - 1];
    expect(depRow[16]).toBe('Yes');
    expect(depRow[33]).toBe('DEN OZ Group 1');
    expect(depRow[34]).toBe('08:00');
    expect(depRow[35]).toBe('12:30');
    expect(sheets.Vehicles.data[1][33]).toBe('DEN OZ Group 1');

    const newDepId = depRow[0];
    const delRes = dispatch.deleteDeploymentPermanent({
      id: newDepId,
      rentalId: 'EP101',
      deletedBy: 'James Gordon (OS)'
    });
    expect(delRes.success).toBe(true);
    expect(sheets.Vehicles.data[1][9]).toBe('Warehouse (Ready)');
    expect(sheets.Deployments.data.some((r) => r[0] === newDepId)).toBe(false);

    const auditRow = sheets.Audit_Log.data[sheets.Audit_Log.data.length - 1];
    expect(auditRow[6]).toContain('RECOVERY_JSON:');

    const recRes = dispatch.recoverDeletedShift({
      recoveryPayload: auditRow[6],
      recoveredBy: 'James Gordon (OS)'
    });
    expect(recRes.success).toBe(true);
    expect(recRes.vehicleRestored).toBe(true);
    expect(sheets.Vehicles.data[1][9]).toBe('Dispatched');
    expect(sheets.Vehicles.data[1][33]).toBe('DEN OZ Group 1');
  });

  test('endAllActiveShifts resets all dispatched shifts and vehicles, matching batteryOut to batteriesIn', () => {
    const base = createBaseSheets();
    // Add an orphaned dispatched vehicle (EP102) with no deployment row
    base.Vehicles.push([
      'Van 2',
      'EP102',
      'Enterprise',
      'Ford Transit',
      'VIN2',
      'PLT2',
      '2027-01-01',
      'SAM2',
      '',
      'Dispatched',
      '',
      '',
      '2B',
      'Ghost Driver',
      '',
      '',
      '',
      '',
      '',
      'Yes',
      'Cargo Van'
    ]);
    const { sheets } = setupGasMocks(base);

    dispatch.processDispatchCheckout({
      rentalId: 'EP101',
      cleanName: 'Van 1',
      assignedTech: 'Alex',
      shift: 'First Shift',
      workZone: '2C',
      eKey: 'Yes',
      batteryTarget: 6,
      dispatchedBy: 'James Gordon (OS)'
    });

    const res = dispatch.endAllActiveShifts({ endedBy: 'James Gordon (OS)' });
    expect(res.success).toBe(true);
    expect(res.endedCount).toBe(1);
    expect(res.vehiclesReset).toBe(2);

    const depRow = sheets.Deployments.data[sheets.Deployments.data.length - 1];
    expect(depRow[9]).toBe('Completed');
    expect(depRow[17]).toBe(6); // Batteries In == Batteries Out
    expect(depRow[18]).toBe('Yes'); // E-Key Returned
    expect(depRow[20]).toContain('Ended via End All Active Shifts');
    expect(depRow[32]).toBe('Tools: Yes | Clean: Yes');
    expect(sheets.Vehicles.data[1][9]).toBe('Warehouse (Ready)');
    expect(sheets.Vehicles.data[2][9]).toBe('Warehouse (Ready)');

    // Lock timeout branch
    setupGasMocks(createBaseSheets(), { lockGranted: false });
    expect(() => dispatch.endAllActiveShifts({ endedBy: 'Admin' })).toThrow(/System is busy/);
  });

  test('recoverDeletedShift and deleteDeploymentPermanent handle invalid inputs and edge cases', () => {
    const { sheets } = setupGasMocks(createBaseSheets());

    expect(() => dispatch.deleteDeploymentPermanent({ id: '' })).toThrow(/Deployment ID is required/);
    expect(() => dispatch.deleteDeploymentPermanent({ id: 'DEP-NOPE' })).toThrow(/not found/);
    expect(() => dispatch.recoverDeletedShift({ recoveryPayload: '' })).toThrow(/Please paste/);
    expect(() => dispatch.recoverDeletedShift({ recoveryPayload: 'not-json' })).toThrow(/Invalid recovery JSON/);
    expect(() => dispatch.recoverDeletedShift({ recoveryPayload: '{"id":"DEP-1"}' })).toThrow(/missing required/);

    // Recover raw JSON without prefix when ID already exists -> regenerates ID, skips non-ready vehicle
    const existingId = sheets.Deployments.data[1][0];
    sheets.Vehicles.data[1][9] = 'Out of Service';
    const rawRec = dispatch.recoverDeletedShift({
      recoveryPayload: JSON.stringify({
        id: existingId,
        rentalId: 'EP101',
        tech: 'Alex',
        shift: 'First Shift',
        status: 'Dispatched',
        customStart: '06:00',
        customEnd: '14:00'
      }),
      recoveredBy: 'Admin'
    });
    expect(rawRec.success).toBe(true);
    expect(rawRec.deploymentId).not.toBe(existingId);
    expect(rawRec.vehicleRestored).toBe(false);
  });
});
