const { setupGasMocks, MockSheet } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { schema } = loadAllGasGlobals();

describe('SchemaManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('ensureSchemaUpToDate_ migrates a fresh v0 sheet to v2 idempotently without overwriting existing values', () => {
    const { sheets, propsStore } = setupGasMocks({
      _Config: new MockSheet('_Config', [
        ['Key', 'Value'],
        ['Market_ID', 'CUSTOM-99'],
        ['', '']
      ], { maxCols: 10 }),
      Vehicles: new MockSheet('Vehicles', [['Name']], { maxCols: 20 }),
      Deployments: new MockSheet('Deployments', [['ID']], { maxCols: 25 }),
      Incidents_Service: new MockSheet('Incidents_Service', [['ID']], { maxCols: 12 })
    });

    schema.ensureSchemaUpToDate_();

    // v1 checks
    expect(sheets.Attendance_Log).toBeDefined();
    expect(sheets.Restriction_Log).toBeDefined();
    expect(sheets.Accidents_Log).toBeDefined();
    expect(sheets.Vehicles.data[0][24]).toBe('Lifecycle / Retired Notes');
    expect(sheets.Deployments.data[0][29]).toBe('Role');
    expect(sheets.Incidents_Service.data[0][15]).toBe('Progress Notes');
    expect(sheets._Config.data[1][1]).toBe('CUSTOM-99');
    expect(sheets._Config.data[0][12]).toBe('Roles');

    // v2 checks (Powertrain, Ownership, Contract End, Odometer, Tire Rotation, Cleaning, PM config)
    expect(sheets.Vehicles.data[0][25]).toBe('Powertrain');
    expect(sheets.Vehicles.data[0][26]).toBe('Ownership Type');
    expect(sheets.Vehicles.data[0][27]).toBe('Contract End Date');
    expect(sheets.Vehicles.data[0][28]).toBe('Odometer');
    expect(sheets.Vehicles.data[0][29]).toBe('Last Tire Rotation');
    expect(sheets.Vehicles.data[0][30]).toBe('Last Cleaned Date');
    expect(sheets.Vehicles.data[0][31]).toBe('Last Cleaned By');

    const cfgKeys = sheets._Config.data.map(r => r[0]);
    expect(cfgKeys).toContain('PM_Oil_Days');
    expect(cfgKeys).toContain('PM_TireRot_EV_Days');
    expect(cfgKeys).toContain('PM_Clean_Days');
    expect(propsStore.SCHEMA_VERSION).toBe('2');

    // Fast-exit on second run
    LockService.getScriptLock.mockClear();
    schema.ensureSchemaUpToDate_();
    expect(LockService.getScriptLock).not.toHaveBeenCalled();

    // resetSchemaVersion re-runs idempotently
    schema.resetSchemaVersion();
    expect(propsStore.SCHEMA_VERSION).toBe('2');
  });

  test('helpers handle missing sheets, empty defaults, double-checked lock, and error paths', () => {
    const { mockSpreadsheet } = setupGasMocks({});
    schema.ensureColumnHeader_(mockSpreadsheet, 'MissingTab', 5, 'Col');
    schema.ensureConfigKey_(mockSpreadsheet, 'Key1', 'Val1');
    schema.ensureConfigListColumn_(mockSpreadsheet, 13, 'Roles', []);
    schema.ensureTab_(mockSpreadsheet, 'EmptyTab', []);

    // Double-check inside lock
    setupGasMocks({});
    let calls = 0;
    PropertiesService.getScriptProperties.mockReturnValue({
      getProperty: () => { calls += 1; return calls === 1 ? '1' : '2'; },
      setProperty: jest.fn(),
      deleteProperty: jest.fn()
    });
    schema.ensureSchemaUpToDate_();
    expect(SpreadsheetApp.getActiveSpreadsheet).not.toHaveBeenCalled();

    // Lock unavailable
    setupGasMocks({}, { lockGranted: false });
    schema.ensureSchemaUpToDate_();
    expect(SpreadsheetApp.getActiveSpreadsheet).not.toHaveBeenCalled();

    // Error caught cleanly
    setupGasMocks({});
    const spyErr = jest.spyOn(console, 'error').mockImplementation(() => {});
    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => { throw new Error('Migration boom'); });
    schema.ensureSchemaUpToDate_();
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Schema migration failed'));
    spyErr.mockRestore();
  });
});
