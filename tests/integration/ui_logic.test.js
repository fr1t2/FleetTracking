const fs = require('fs');
const path = require('path');
const vm = require('vm');

function extractScriptBody(htmlPath) {
  const raw = fs.readFileSync(htmlPath, 'utf8');
  return raw.replace(/^\s*<script[^>]*>/i, '').replace(/<\/script>\s*$/i, '');
}

function createUiContext(overrides = {}) {
  const elements = {};
  const makeEl = (id) => ({
    id,
    value: '',
    innerText: '',
    innerHTML: '',
    title: '',
    style: {},
    dataset: {},
    options: [],
    classList: {
      _set: new Set(),
      toggle(c, force) {
        if (force === undefined) {
          if (this._set.has(c)) this._set.delete(c);
          else this._set.add(c);
        } else if (force) this._set.add(c);
        else this._set.delete(c);
      },
      contains(c) {
        return this._set.has(c);
      }
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    click: jest.fn(),
    close: jest.fn(),
    showModal: jest.fn(),
    addEventListener: jest.fn()
  });

  const documentMock = {
    getElementById: (id) => {
      if (!elements[id]) elements[id] = makeEl(id);
      return elements[id];
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: jest.fn(),
    body: makeEl('body')
  };

  const ctx = vm.createContext({
    console,
    Date,
    Intl,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Set,
    Map,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    localStorage: { getItem: () => null, setItem: () => {} },
    document: documentMock,
    window: {},
    google: {
      script: {
        run: {
          withSuccessHandler: () => ctx.google.script.run,
          withFailureHandler: () => ctx.google.script.run,
          getDashboardState: jest.fn()
        }
      }
    },
    ...overrides
  });
  ctx.window = ctx;

  const coreJs = extractScriptBody(path.resolve(__dirname, '../../src/ui/JS_Core.html'));
  const dispJs = extractScriptBody(path.resolve(__dirname, '../../src/ui/JS_Dispatch.html'));
  vm.runInContext(coreJs, ctx);
  vm.runInContext(dispJs, ctx);
  return { ctx, elements };
}

describe('Client UI Logic (JS_Core & JS_Dispatch)', () => {
  test('formatZoneRouteDisplay_ formats origin --> target cleanly for Rebalance', () => {
    const { ctx } = createUiContext();
    expect(ctx.formatZoneRouteDisplay_('2C', 'DEN OZ Group 1')).toBe('Zone 2C --> DEN OZ Group 1');
    expect(ctx.formatZoneRouteDisplay_('2C', '')).toBe('Zone 2C');
    expect(ctx.formatZoneRouteDisplay_('All Zones', '2D')).toBe('All Zones --> Zone 2D');
  });

  test('getShiftStatusFlags_ prioritizes customEnd override and applies Blue / Yellow / Red states', () => {
    const { ctx } = createUiContext();
    ctx.globalState = {
      config: {
        timezone: 'America/Denver',
        shifts: [
          { name: 'First Shift', start: '05:00', end: '13:00', enabled: true },
          { name: 'Second Shift', start: '13:00', end: '21:00', enabled: true }
        ]
      },
      techs: [{ name: 'Alex', start: '05:00', end: '13:00' }],
      vehicles: [],
      deployments: []
    };

    // Mock market clock to 12:00 (720 mins)
    ctx.getMarketNowMinutes_ = () => 12 * 60;
    ctx.getMarketTodayDateStr_ = () => '2026-12-23';

    const v = { rentalId: 'EP101', cleanName: 'Van 1', driver: 'Alex', shift: 'First Shift' };

    // 1. Custom end 90m out (13:30) -> Blue (not incoming, not late)
    const blue = ctx.getShiftStatusFlags_(v, {
      date: '2026-12-23',
      tech: 'Alex',
      shift: 'First Shift',
      customEnd: '13:30'
    });
    expect(blue.isIncoming).toBe(false);
    expect(blue.isLate).toBe(false);
    expect(blue.cardClass).toBe('');

    // 2. Custom end 20m out (12:20) -> Yellow Incoming (overrides tech's 13:00)
    const yellow = ctx.getShiftStatusFlags_(v, {
      date: '2026-12-23',
      tech: 'Alex',
      shift: 'First Shift',
      customEnd: '12:20'
    });
    expect(yellow.isIncoming).toBe(true);
    expect(yellow.isLate).toBe(false);
    expect(yellow.cardClass).toBe('st-incoming');

    // 3. Custom end 10m out (12:10) -> Red Late
    const red = ctx.getShiftStatusFlags_(v, {
      date: '2026-12-23',
      tech: 'Alex',
      shift: 'First Shift',
      customEnd: '12:10'
    });
    expect(red.isIncoming).toBe(false);
    expect(red.isLate).toBe(true);
    expect(red.cardClass).toBe('st-late');
  });

  test('matchesGlobalSearch_ filters across van, driver, zone, targetZone, role, and goals', () => {
    const { ctx } = createUiContext();
    const v = { cleanName: 'Van #11', rentalId: 'P91032846', driver: 'Alex', zone: '2C', targetZone: 'DEN OZ Group 1' };
    const dep = {
      tech: 'Alex',
      coDriver: 'Sam',
      zone: '2C',
      targetZone: 'DEN OZ Group 1',
      goals: 'Rebalance',
      role: 'Rover'
    };
    expect(ctx.matchesGlobalSearch_(v, dep, 'p91032846')).toBe(true);
    expect(ctx.matchesGlobalSearch_(v, dep, 'den oz')).toBe(true);
    expect(ctx.matchesGlobalSearch_(v, dep, 'rebalance')).toBe(true);
    expect(ctx.matchesGlobalSearch_(v, dep, 'rover')).toBe(true);
    expect(ctx.matchesGlobalSearch_(v, dep, 'nonexistent')).toBe(false);
  });

  test('renderBuildBadge_ renders unobtrusive staging vs prod version pill', () => {
    const { ctx, elements } = createUiContext();
    ctx.renderBuildBadge_({ version: '1.0.0', branch: 'dev', env: 'staging', schemaVersion: 14, commit: 'abc1234' });
    expect(elements['build-env-badge'].innerText).toBe('v1.0.0 · STAGING');
    expect(elements['build-env-badge'].className).toContain('env-staging');

    ctx.renderBuildBadge_({ version: '1.0.0', branch: 'main', env: 'production', schemaVersion: 14 });
    expect(elements['build-env-badge'].innerText).toBe('v1.0.0 · PROD');
    expect(elements['build-env-badge'].className).toContain('env-prod');
  });
});
