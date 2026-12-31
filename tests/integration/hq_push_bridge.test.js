const { setupGasMocks } = require('../mocks/gasMocks');
const { loadAllGasGlobals } = require('../helpers/loadGas');

const { hqPush } = loadAllGasGlobals();

function buildMockHQSpreadsheet() {
  const tabs = {
    _HQ_Config: [
      ['Key', 'Value'],
      ['HQ_State_Version', '1000']
    ],
    Cache_Fleet: [new Array(23).fill('H')],
    Cache_Live_Ops: [new Array(14).fill('H')]
  };

  const makeSheet = (name) => ({
    getLastRow: () => tabs[name].length,
    getDataRange: () => ({ getValues: () => tabs[name].map((r) => [...r]) }),
    appendRow: (row) => tabs[name].push([...row]),
    getRange: (r, c, nr = 1, nc = 1) => ({
      setValue: (v) => {
        while (tabs[name].length < r) tabs[name].push([]);
        tabs[name][r - 1][c - 1] = v;
      },
      setValues: (vals) => {
        vals.forEach((rv, ri) => {
          while (tabs[name].length < r + ri) tabs[name].push([]);
          rv.forEach((v, ci) => {
            tabs[name][r - 1 + ri][c - 1 + ci] = v;
          });
        });
      },
      clearContent: () => {
        for (let i = 0; i < nr; i++) {
          if (tabs[name][r - 1 + i]) {
            for (let j = 0; j < nc; j++) tabs[name][r - 1 + i][c - 1 + j] = '';
          }
        }
      }
    })
  });

  const sheetObjs = {
    _HQ_Config: makeSheet('_HQ_Config'),
    Cache_Fleet: makeSheet('Cache_Fleet'),
    Cache_Live_Ops: makeSheet('Cache_Live_Ops')
  };

  return {
    tabs,
    ss: { getSheetByName: (name) => sheetObjs[name] || null }
  };
}

describe('HQPushBridge.gs Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('fast-exits when HQ_Master_Sheet_ID is blank', () => {
    setupGasMocks({
      _Config: [
        ['Key', 'Value'],
        ['Market_ID', 'DEN-01'],
        ['HQ_Master_Sheet_ID', '']
      ]
    });
    const res = hqPush.pushVehicleStatusToHQ_(SpreadsheetApp.getActiveSpreadsheet(), 'EP001');
    expect(res).toBe(false);
  });

  test('pushes Dispatched and OOS changes directly to Master HQ Cache_Fleet, Cache_Live_Ops & bumps HQ_State_Version', () => {
    const vehRow = new Array(33).fill('');
    vehRow[0] = 'Van 1';
    vehRow[1] = 'EP001';
    vehRow[2] = 'Enterprise';
    vehRow[9] = 'Dispatched';
    vehRow[12] = 'Zone 1A';
    vehRow[13] = 'Morgan Reed';
    vehRow[25] = 'EV';
    vehRow[26] = 'Leased';

    const depRow = new Array(33).fill('');
    depRow[0] = 'DEP-100';
    depRow[2] = 'First Shift';
    depRow[3] = 'Van 1';
    depRow[4] = 'EP001';
    depRow[5] = 'Morgan Reed';
    depRow[6] = 'Zone 1A';
    depRow[7] = 'Swap';
    depRow[8] = 12;
    depRow[9] = 'Dispatched';
    depRow[10] = new Date('2026-11-30T14:00:00Z');
    depRow[29] = 'Technician';
    depRow[30] = 'Taylor Brooks';

    const { sheets } = setupGasMocks({
      _Config: [
        ['Key', 'Value'],
        ['Market_ID', 'DEN-01'],
        ['Market_Name', 'Denver Ops'],
        ['HQ_Master_Sheet_ID', 'MASTER_HQ_ID']
      ],
      Vehicles: [new Array(33).fill('H'), vehRow],
      Deployments: [new Array(33).fill('H'), depRow],
      Incidents_Service: [new Array(16).fill('H')]
    });

    const mockHQ = buildMockHQSpreadsheet();
    global.SpreadsheetApp.openById = jest.fn(() => mockHQ.ss);

    // 1. Push Dispatched state (appends Cache_Fleet & Cache_Live_Ops)
    const ok1 = hqPush.pushVehicleStatusToHQ_(SpreadsheetApp.getActiveSpreadsheet(), 'EP001');
    expect(ok1).toBe(true);
    expect(mockHQ.tabs.Cache_Fleet).toHaveLength(2);
    expect(mockHQ.tabs.Cache_Fleet[1][9]).toBe('Dispatched');
    expect(mockHQ.tabs.Cache_Live_Ops).toHaveLength(2);
    expect(mockHQ.tabs.Cache_Live_Ops[1][5]).toBe('EP001');
    expect(mockHQ.tabs._HQ_Config[1][1]).not.toBe('1000');

    // 2. Mark vehicle Out of Service + add open OOS incident -> updates existing Cache_Fleet row & clears Cache_Live_Ops
    sheets.Vehicles.data[1][9] = 'Out of Service';
    const incRow = new Array(16).fill('');
    incRow[0] = 'INC-1';
    incRow[3] = 'EP001';
    incRow[6] = 'YES';
    incRow[13] = 'OOS';
    incRow[14] = 50;
    sheets.Incidents_Service.data.push(incRow);

    const ok2 = hqPush.pushVehicleStatusToHQ_(SpreadsheetApp.getActiveSpreadsheet(), 'EP001');
    expect(ok2).toBe(true);
    expect(mockHQ.tabs.Cache_Fleet).toHaveLength(2);
    expect(mockHQ.tabs.Cache_Fleet[1][9]).toBe('Out of Service');
    expect(mockHQ.tabs.Cache_Fleet[1][20]).toBe(1);
    expect(mockHQ.tabs.Cache_Fleet[1][21]).toBe(50);
    expect(mockHQ.tabs.Cache_Live_Ops[1][0]).toBe('');
  });

  test('fails safely without throwing if Master HQ is unreachable', () => {
    const vehRow = new Array(33).fill('');
    vehRow[0] = 'Van 1';
    vehRow[1] = 'EP001';
    setupGasMocks({
      _Config: [
        ['Key', 'Value'],
        ['Market_ID', 'DEN-01'],
        ['HQ_Master_Sheet_ID', 'BROKEN_HQ_ID']
      ],
      Vehicles: [new Array(33).fill('H'), vehRow]
    });
    global.SpreadsheetApp.openById = jest.fn(() => {
      throw new Error('HQ offline');
    });
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const ok = hqPush.pushVehicleStatusToHQ_(SpreadsheetApp.getActiveSpreadsheet(), 'EP001');
    expect(ok).toBe(false);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
