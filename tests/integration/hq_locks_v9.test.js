const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { schema, webApp, fleet } = loadAllGasGlobals();

describe('Schema v9 — HQ_Locked_Fields Governance Enforcement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('ensureSchemaUpToDate_ upgrades to v9 and seeds HQ_Locked_Fields default', () => {
    const { sheets, propsStore } = setupGasMocks(
      {
        _Config: [
          ['Key', 'Value'],
          ['Market_ID', 'DEN-01']
        ],
        Vehicles: [new Array(33).fill('H')],
        Tech_Profiles: [new Array(21).fill('H')],
        Deployments: [new Array(33).fill('H')],
        Incidents_Service: [new Array(16).fill('H')],
        Audit_Log: [['Log ID', 'Timestamp', 'User Email', 'Action Type', 'Target Entity', 'Record ID', 'Details']]
      },
      { activeUserEmail: 'editor@example.com' }
    );

    schema.ensureSchemaUpToDate_();
    expect(propsStore.SCHEMA_VERSION).toBe('14');

    const lockRow = sheets._Config.data.find((r) => r[0] === 'HQ_Locked_Fields');
    expect(lockRow).toBeDefined();
    expect(lockRow[1]).toBe('[]');
  });

  test('getDashboardState exposes parsed config.hqLockedFields and handles malformed JSON safely', () => {
    const { sheets } = setupGasMocks(
      {
        _Config: [
          ['Key', 'Value'],
          ['Market_ID', 'DEN-01'],
          ['HQ_Locked_Fields', '["vin","agency","contractEndDate"]']
        ],
        Vehicles: [new Array(33).fill('H')],
        Tech_Profiles: [new Array(21).fill('H')],
        Deployments: [new Array(33).fill('H')],
        Incidents_Service: [new Array(16).fill('H')],
        Audit_Log: [['Log ID', 'Timestamp', 'User Email', 'Action Type', 'Target Entity', 'Record ID', 'Details']]
      },
      { activeUserEmail: 'editor@example.com' }
    );

    const state = JSON.parse(webApp.getDashboardState());
    expect(state.config.hqLockedFields).toEqual(['vin', 'agency', 'contractEndDate']);

    // Malformed JSON falls back to []
    sheets._Config.data[2][1] = '{bad-json';
    const fallbackState = JSON.parse(webApp.getDashboardState());
    expect(fallbackState.config.hqLockedFields).toEqual([]);
  });

  test('updateVehicleDetails blocks edits to locked HQ fields while allowing unlocked fields', () => {
    const vehRow = new Array(33).fill('');
    vehRow[0] = 'Van 1';
    vehRow[1] = 'EP001';
    vehRow[2] = 'Enterprise';
    vehRow[3] = 'Ford Transit';
    vehRow[4] = 'LOCKED_VIN_123';
    vehRow[5] = 'OLD_PLT';
    vehRow[6] = '2026-12-01';
    vehRow[9] = 'Warehouse (Ready)';
    vehRow[25] = 'EV';
    vehRow[26] = 'Leased';
    vehRow[27] = '2027-06-30';
    vehRow[28] = '15000';

    const { sheets } = setupGasMocks({
      _Config: [
        ['Key', 'Value'],
        ['HQ_Locked_Fields', '["vin","agency","powertrain","contractEndDate"]']
      ],
      Vehicles: [new Array(33).fill('H'), vehRow],
      Audit_Log: [['Log ID', 'Timestamp', 'User Email', 'Action Type', 'Target Entity', 'Record ID', 'Details']]
    });

    const res = fleet.updateVehicleDetails({
      rentalId: 'EP001',
      vanName: 'Van 1 Updated',
      owner: 'Attempted Agency Change',
      vin: 'ATTEMPTED_VIN_CHANGE',
      licensePlate: 'NEW_PLT',
      powertrain: 'ICE',
      contractEndDate: '2025-01-01',
      odometer: '16200'
    });

    expect(res.success).toBe(true);
    // Locked fields MUST remain unchanged
    expect(sheets.Vehicles.data[1][2]).toBe('Enterprise');
    expect(sheets.Vehicles.data[1][4]).toBe('LOCKED_VIN_123');
    expect(sheets.Vehicles.data[1][25]).toBe('EV');
    expect(sheets.Vehicles.data[1][27]).toBe('2027-06-30');
    // Unlocked fields MUST update normally
    expect(sheets.Vehicles.data[1][0]).toBe('Van 1 Updated');
    expect(sheets.Vehicles.data[1][5]).toBe('NEW_PLT');
    expect(sheets.Vehicles.data[1][28]).toBe('16200');
  });
});
