#!/usr/bin/env node
/**
 * VEO Dispatch (FleetTracking) -- Schema v10 HQ Real-Time Push Patcher
 *
 * Idempotent in-place patcher. Run once from your FleetTracking repo root:
 *   node scripts/apply_hq_realtime_push.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();

function readUtf8(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Expected file not found: ${relPath} (run from FleetTracking repo root)`);
  }
  return { full, content: fs.readFileSync(full, 'utf8') };
}

function writeUtf8(full, content) {
  fs.writeFileSync(full, content, 'utf8');
}

// 1. Patch src/SchemaManager.gs (v9 -> v10: seed HQ_Master_Sheet_ID)
function patchSchemaManager() {
  const rel = 'src/SchemaManager.gs';
  const { full, content } = readUtf8(rel);
  if (content.includes("ensureConfigKey_(ss, 'HQ_Master_Sheet_ID'")) {
    console.log(`[SKIP] ${rel} already has Schema v10 HQ_Master_Sheet_ID stanza.`);
    return;
  }

  let updated = content.replace(
    /const\s+CURRENT_SCHEMA_VERSION\s*=\s*\d+\s*;/,
    'const CURRENT_SCHEMA_VERSION = 10;'
  );
  const flushAnchor = '    SpreadsheetApp.flush();';
  const v10Stanza = [
    '    // ------------------------------------------------------------------------',
    '    // STANZA v10: VEO Command HQ Real-Time Push Bridge (Optional Master ID)',
    '    // ------------------------------------------------------------------------',
    '    if (lockedCurrent < 10) {',
    "      ensureConfigKey_(ss, 'HQ_Master_Sheet_ID', '');",
    '    }',
    '',
    flushAnchor
  ].join('\n');

  if (!updated.includes(flushAnchor)) {
    throw new Error(`Could not find SpreadsheetApp.flush() in ${rel}`);
  }
  updated = updated.replace(flushAnchor, v10Stanza);
  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> Schema v10`);
}

// 2. Patch src/FleetManager.gs (inject non-blocking pushVehicleStatusToHQ_ hooks)
function patchFleetManager() {
  const rel = 'src/FleetManager.gs';
  const { full, content } = readUtf8(rel);
  if (content.includes('pushVehicleStatusToHQ_')) {
    console.log(`[SKIP] ${rel} already invokes pushVehicleStatusToHQ_.`);
    return;
  }

  let updated = content;
  const hooks = [
    {
      fn: 'logNewServiceNeed',
      target: /return\s*\{\s*success:\s*true,\s*incidentId:\s*incidentId\s*\}\s*;/,
      inject: "if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);\n    "
    },
    {
      fn: 'closeServiceIssue',
      target: /logAudit\('SERVICE_RESOLVED'[^\n]+\n/,
      injectAfter: "    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);\n"
    },
    {
      fn: 'updateVehicleDetails',
      target: /return\s*\{\s*success:\s*true,\s*message:\s*`Vehicle \$\{formData\.rentalId\} updated successfully\.`\s*\}\s*;/,
      inject: "if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, formData.rentalId);\n    "
    },
    {
      fn: 'unretireVehicle',
      target: /logAudit\('UNRETIRE_VEHICLE'[^\n]+\n/,
      injectAfter: "    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);\n"
    },
    {
      fn: 'retireVehicle',
      target: /logAudit\('RETIRE_VEHICLE'[^\n]+\n/,
      injectAfter: "    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);\n"
    }
  ];

  let count = 0;
  hooks.forEach(h => {
    if (h.inject && h.target.test(updated)) {
      updated = updated.replace(h.target, m => h.inject + m);
      count += 1;
    } else if (h.injectAfter && h.target.test(updated)) {
      updated = updated.replace(h.target, m => m + h.injectAfter);
      count += 1;
    }
  });

  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> added ${count} instant HQ push hook(s)`);
}

// 3. Patch src/DispatchManager.gs (inject instant HQ push on Dispatch, End Shift & Edit Shift)
function patchDispatchManager() {
  const rel = 'src/DispatchManager.gs';
  const { full, content } = readUtf8(rel);
  if (content.includes('pushVehicleStatusToHQ_')) {
    console.log(`[SKIP] ${rel} already invokes pushVehicleStatusToHQ_.`);
    return;
  }

  let updated = content;
  let count = 0;
  const hooks = [
    {
      target: /logAudit\('DISPATCH'[^\n]+\n/,
      injectAfter: "    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);\n"
    },
    {
      target: /logAudit\('END_SHIFT'[^\n]+\n/,
      injectAfter: "    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, payload.rentalId);\n"
    },
    {
      target: /logAudit\('EDIT_SHIFT'[^\n]+\n/,
      injectAfter: "    if (typeof pushVehicleStatusToHQ_ === 'function') pushVehicleStatusToHQ_(ss, data.rentalId);\n"
    }
  ];

  hooks.forEach(h => {
    if (h.target.test(updated)) {
      updated = updated.replace(h.target, m => m + h.injectAfter);
      count += 1;
    }
  });

  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> added ${count} instant HQ push hook(s)`);
}

// 4. Patch tests/helpers/loadGas.js and tests/integration/schema.test.js (v9 -> v10)
function patchTests() {
  const loadGasPath = path.join(ROOT, 'tests/helpers/loadGas.js');
  if (fs.existsSync(loadGasPath)) {
    let lg = fs.readFileSync(loadGasPath, 'utf8');
    if (!lg.includes('HQPushBridge.gs')) {
      lg = lg.replace(
        "const fleet = require(path.resolve(__dirname, '../../src/FleetManager.gs'));",
        "const fleet = require(path.resolve(__dirname, '../../src/FleetManager.gs'));\n  const hqPush = require(path.resolve(__dirname, '../../src/HQPushBridge.gs'));"
      );
      lg = lg.replace('Object.assign(global, ', 'Object.assign(global, hqPush, ');
      lg = lg.replace('return { ', 'return { hqPush, ');
      fs.writeFileSync(loadGasPath, lg, 'utf8');
      console.log('[OK]   Updated tests/helpers/loadGas.js to load HQPushBridge.gs');
    }
  }

  const schemaTestPath = path.join(ROOT, 'tests/integration/schema.test.js');
  if (fs.existsSync(schemaTestPath)) {
    let st = fs.readFileSync(schemaTestPath, 'utf8');
    st = st.replace(/toBe\('9'\)/g, "toBe('10')").replace(/return '9'/g, "return '10'");
    fs.writeFileSync(schemaTestPath, st, 'utf8');
    console.log('[OK]   Updated tests/integration/schema.test.js expected version -> 10');
  }

  const v9TestPath = path.join(ROOT, 'tests/integration/hq_locks_v9.test.js');
  if (fs.existsSync(v9TestPath)) {
    let vt = fs.readFileSync(v9TestPath, 'utf8');
    vt = vt.replace("expect(propsStore.SCHEMA_VERSION).toBe('9');", "expect(propsStore.SCHEMA_VERSION).toBe('10');");
    fs.writeFileSync(v9TestPath, vt, 'utf8');
    console.log('[OK]   Updated tests/integration/hq_locks_v9.test.js expected version -> 10');
  }
}

// 5. Patch .eslintrc.json & cspell.json
function patchTooling() {
  const eslintPath = path.join(ROOT, '.eslintrc.json');
  if (fs.existsSync(eslintPath)) {
    const eslint = JSON.parse(fs.readFileSync(eslintPath, 'utf8'));
    eslint.globals = eslint.globals || {};
    eslint.globals.pushVehicleStatusToHQ_ = 'readonly';
    fs.writeFileSync(eslintPath, JSON.stringify(eslint, null, 2) + '\n', 'utf8');
    console.log('[OK]   Updated .eslintrc.json');
  }

  const cspellPath = path.join(ROOT, 'cspell.json');
  if (fs.existsSync(cspellPath)) {
    const cspell = JSON.parse(fs.readFileSync(cspellPath, 'utf8'));
    const addWords = [
      'HQPushBridge',
      'pushVehicleStatusToHQ_',
      'readLocalConfigKey_',
      'bumpMasterHQVersion_',
      'fmtPushDate_',
      'HQ_Master_Sheet_ID',
      'HQ_State_Version',
      'hqSheetId',
      'hqFleetRow',
      'hqSs',
      'cfRows',
      'clRows',
      'cacheLive',
      'sameMkt',
      'sameVan',
      'hqPush'
    ];
    cspell.words = Array.from(new Set([...(cspell.words || []), ...addWords])).sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase())
    );
    fs.writeFileSync(cspellPath, JSON.stringify(cspell, null, 2) + '\n', 'utf8');
    console.log('[OK]   Updated cspell.json');
  }
}

try {
  patchSchemaManager();
  patchFleetManager();
  patchDispatchManager();
  patchTests();
  patchTooling();
  console.log('\nSchema v10 HQ Real-Time Push patch applied cleanly.');
  console.log('Next: run `npm run format && npm run check` to verify ESLint, CSpell, Prettier & Jest.');
} catch (err) {
  console.error('\nPatch failed:', err.message);
  process.exit(1);
}
