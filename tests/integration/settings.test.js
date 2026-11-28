const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { settings } = loadAllGasGlobals();

describe('SettingsManager.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function baseConfigSheet(pin = '4321') {
    return {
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
          ''
        ],
        [
          'Market_ID',
          'DEN-01',
          '',
          'First Shift',
          'Zone 1A',
          'Mechanical',
          'Dispatched',
          'Battery Swap',
          'Enterprise',
          '',
          'Van',
          'James Gordon | OS',
          ''
        ],
        ['Timezone', 'America/Denver'],
        ['Notify_Digest_Hour', '7'],
        ['Settings_Admin_PIN', pin],
        ['', '']
      ],
      Audit_Log: [['Log ID', 'Timestamp', 'User', 'Action', 'Entity', 'Record ID', 'Details']]
    };
  }

  test('verifySettingsPin authorizes workspace owner, editor, valid PIN, open mode, and blocks wrong PIN', () => {
    setupGasMocks(baseConfigSheet(), { activeUserEmail: 'owner@example.com', ownerEmail: 'owner@example.com' });
    expect(settings.verifySettingsPin('').authorized).toBe(true);

    setupGasMocks(baseConfigSheet(), { activeUserEmail: 'editor@example.com', editorEmails: ['editor@example.com'] });
    expect(settings.verifySettingsPin('').authorized).toBe(true);

    setupGasMocks(baseConfigSheet('4321'), { activeUserEmail: 'guest@example.com' });
    expect(settings.verifySettingsPin('0000').authorized).toBe(false);
    expect(settings.verifySettingsPin('4321').authorized).toBe(true);

    setupGasMocks(baseConfigSheet(''), { activeUserEmail: 'guest@example.com' });
    expect(settings.verifySettingsPin('').authorized).toBe(true);

    // Owner lookup throwing falls back to PIN check
    const { mockSpreadsheet } = setupGasMocks(baseConfigSheet('4321'), { activeUserEmail: 'guest@example.com' });
    mockSpreadsheet.getOwner.mockImplementationOnce(() => {
      throw new Error('No perm');
    });
    expect(settings.verifySettingsPin('4321').authorized).toBe(true);
  });

  test('saveEnterpriseSettings updates KV pairs, masks PIN, handles blank PIN/no changes/empty list, and re-syncs trigger', () => {
    const { sheets, triggers } = setupGasMocks(baseConfigSheet('4321'), {
      activeUserEmail: 'guest@example.com'
    });

    expect(() => settings.saveEnterpriseSettings({ adminPin: 'wrong', kv: {} })).toThrow(/Authorization failed/);

    // Save with changes + new key + blank header auto-fill + empty list clear
    const res = settings.saveEnterpriseSettings({
      adminPin: '4321',
      updatedBy: 'James Gordon (OS)',
      kv: {
        Market_ID: 'DEN-02',
        Notify_Digest_Hour: '8',
        Settings_Admin_PIN: '9999',
        New_Custom_Key: 'Enabled'
      },
      lists: {
        zones: ['Zone 1A', 'Zone 2B', 'zone 1a'],
        dispatchers: ['James Gordon | OS', 'Barbara Gordon | Lead'],
        issueCategories: [],
        roleOptions: ['Technician', 'Rover']
      }
    });

    expect(res.success).toBe(true);
    expect(res.changesCount).toBeGreaterThan(0);
    expect(sheets._Config.data[1][1]).toBe('DEN-02');
    expect(sheets.Audit_Log.data[1][6]).toContain("Settings_Admin_PIN: '4321' -> '****'");
    expect(triggers.some((t) => t.getHandlerFunction() === 'sendDailyDigestEmail')).toBe(true);

    // Save with blank PIN (preserves PIN) and zero changes -> logs "No changes"
    const resNoChange = settings.saveEnterpriseSettings({
      adminPin: '9999',
      kv: { Market_ID: 'DEN-02', Settings_Admin_PIN: '' },
      lists: {}
    });
    expect(resNoChange.changesCount).toBe(0);
    expect(sheets.Audit_Log.data[2][6]).toContain('No changes');

    // Trigger failure inside saveEnterpriseSettings is caught gracefully
    ScriptApp.newTrigger.mockImplementationOnce(() => {
      throw new Error('Trigger quota');
    });
    const resTz = settings.saveEnterpriseSettings({
      adminPin: '9999',
      kv: { Timezone: 'America/Chicago' }
    });
    expect(resTz.success).toBe(true);

    // Missing _Config throws
    setupGasMocks({}, { activeUserEmail: 'owner@example.com', ownerEmail: 'owner@example.com' });
    expect(() => settings.saveEnterpriseSettings({ kv: {} })).toThrow(/_Config sheet not found/);
  });
});
