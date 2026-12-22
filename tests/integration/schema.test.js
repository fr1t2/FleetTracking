const { setupGasMocks, MockSheet } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { schema } = loadAllGasGlobals();

describe('SchemaManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('ensureSchemaUpToDate_ migrates a fresh v0 sheet to v8 idempotently without overwriting existing values', () => {
    const { sheets, propsStore } = setupGasMocks({
      _Config: new MockSheet(
        '_Config',
        [
          ['Key', 'Value'],
          ['Market_ID', 'CUSTOM-99'],
          ['', '']
        ],
        { maxCols: 10 }
      ),
      Vehicles: new MockSheet('Vehicles', [['Name']], { maxCols: 20 }),
      Tech_Profiles: new MockSheet('Tech_Profiles', [['Name']], { maxCols: 19 }),
      Deployments: new MockSheet('Deployments', [['ID']], { maxCols: 25 }),
      Incidents_Service: new MockSheet('Incidents_Service', [['ID']], { maxCols: 12 })
    });

    schema.ensureSchemaUpToDate_();

    // v1-v3 checks
    expect(sheets.Attendance_Log).toBeDefined();
    expect(sheets.Restriction_Log).toBeDefined();
    expect(sheets.Accidents_Log).toBeDefined();
    expect(sheets.Vehicles.data[0][24]).toBe('Lifecycle / Retired Notes');
    expect(sheets.Vehicles.data[0][25]).toBe('Powertrain');
    expect(sheets._Config.data[1][1]).toBe('CUSTOM-99');

    // v4 checks (Employment Type + Shift Target Positions)
    expect(sheets.Tech_Profiles.data[0][19]).toBe('Employment Type');
    const cfgKeys = sheets._Config.data.map((r) => r[0]);
    expect(cfgKeys).toContain('Shift_1_Positions');
    expect(cfgKeys).toContain('Shift_2_Positions');
    expect(cfgKeys).toContain('Shift_3_Positions');
    expect(cfgKeys).toContain('Shift_1_Enabled');
    expect(cfgKeys).toContain('Shift_1_Presets');
    expect(cfgKeys).toContain('Shift_3_Enabled');
    expect(cfgKeys).toContain('Shift_3_Presets');
    expect(sheets.Audit_Log).toBeDefined();
    expect(sheets.Audit_Log.data[0][7]).toBe('Actor');
    expect(sheets.Audit_Log.data[0][8]).toBe('Target Name');
    expect(sheets.Audit_Log.data[0][9]).toBe('Changes JSON');
    expect(sheets.Vehicles.data[0][32]).toBe('Util Baseline Date');
    expect(cfgKeys).toContain('Util_Mode');
    expect(cfgKeys).toContain('Util_Target_Shifts_Per_Day');
    expect(cfgKeys).toContain('Util_Target_Hours_Per_Day');
    expect(cfgKeys).toContain('Util_Idle_Threshold_Pct');
    expect(cfgKeys).toContain('Util_Baseline_Date');
    expect(sheets.Tech_Profiles.data[0][20]).toBe('Roster Role');
    expect(sheets.Samsara_Log).toBeDefined();
    expect(sheets.Tech_Notes_Log).toBeDefined();
    expect(sheets._Config.data[0][13]).toBe('Roster Roles');
    expect(propsStore.SCHEMA_VERSION).toBe('12');

    // Fast-exit on second run
    LockService.getScriptLock.mockClear();
    schema.ensureSchemaUpToDate_();
    expect(LockService.getScriptLock).not.toHaveBeenCalled();

    // resetSchemaVersion re-runs idempotently
    schema.resetSchemaVersion();
    expect(propsStore.SCHEMA_VERSION).toBe('12');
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
      getProperty: () => {
        calls += 1;
        return calls === 1 ? '0' : String(schema.CURRENT_SCHEMA_VERSION);
      },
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
    SpreadsheetApp.getActiveSpreadsheet.mockImplementationOnce(() => {
      throw new Error('Migration boom');
    });
    schema.ensureSchemaUpToDate_();
    expect(spyErr).toHaveBeenCalledWith(expect.stringContaining('Schema migration failed'));
    spyErr.mockRestore();
  });
});
