#!/usr/bin/env node
/**
 * VEO Dispatch (FleetTracking) -- Schema v9 HQ Field Lock Enforcement Patcher
 *
 * Idempotent in-place patcher. Run once from your FleetTracking repo root:
 *   node scripts/apply_schema_v9_locks.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();

function readUtf8(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Expected file not found: ${relPath} (run this script from your FleetTracking repo root)`);
  }
  return { full, content: fs.readFileSync(full, 'utf8') };
}

function writeUtf8(full, content) {
  fs.writeFileSync(full, content, 'utf8');
}

// 1. Patch src/SchemaManager.gs (v8 -> v9)
function patchSchemaManager() {
  const rel = 'src/SchemaManager.gs';
  const { full, content } = readUtf8(rel);
  if (content.includes("ensureConfigKey_(ss, 'HQ_Locked_Fields'")) {
    console.log(`[SKIP] ${rel} already has Schema v9 HQ_Locked_Fields stanza.`);
    return;
  }

  let updated = content.replace(
    /const\s+CURRENT_SCHEMA_VERSION\s*=\s*\d+\s*;/,
    'const CURRENT_SCHEMA_VERSION = 9;'
  );
  if (updated === content) {
    throw new Error(`Could not find CURRENT_SCHEMA_VERSION in ${rel}`);
  }

  const flushAnchor = '    SpreadsheetApp.flush();';
  const v9Stanza = [
    '    // ------------------------------------------------------------------------',
    '    // STANZA v9: VEO Command HQ Remote Field Lockout Policy',
    '    // ------------------------------------------------------------------------',
    '    if (lockedCurrent < 9) {',
    "      ensureConfigKey_(ss, 'HQ_Locked_Fields', '[]');",
    '    }',
    '',
    flushAnchor
  ].join('\n');

  if (!updated.includes(flushAnchor)) {
    throw new Error(`Could not find SpreadsheetApp.flush() anchor in ${rel}`);
  }
  updated = updated.replace(flushAnchor, v9Stanza);
  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> Schema v9`);
}

// 2. Patch src/WebApp.gs (Expose config.hqLockedFields in getDashboardState)
function patchWebApp() {
  const rel = 'src/WebApp.gs';
  const { full, content } = readUtf8(rel);
  if (content.includes('hqLockedFields')) {
    console.log(`[SKIP] ${rel} already exposes hqLockedFields.`);
    return;
  }

  // Insert parser right before `const config = {`
  const cfgAnchor = /const\s+config\s*=\s*\{/;
  if (!cfgAnchor.test(content)) {
    throw new Error(`Could not find 'const config = {' in ${rel}`);
  }

  const parserBlock = [
    '    let hqLockedFields = [];',
    '    try {',
    "      const parsedLocks = JSON.parse(cfgStr('HQ_Locked_Fields', '[]'));",
    '      if (Array.isArray(parsedLocks)) {',
    '        hqLockedFields = parsedLocks.map(f => String(f || "").trim()).filter(Boolean);',
    '      }',
    '    } catch (e) {',
    '      hqLockedFields = [];',
    '    }',
    '',
    '    const config = {',
    '      hqLockedFields: hqLockedFields,'
  ].join('\n');

  const updated = content.replace(cfgAnchor, parserBlock);
  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> exposed config.hqLockedFields`);
}

// 3. Patch src/FleetManager.gs (Server-side enforcement in updateVehicleDetails)
function patchFleetManager() {
  const rel = 'src/FleetManager.gs';
  const { full, content } = readUtf8(rel);
  if (content.includes('getHqLockedFields_')) {
    console.log(`[SKIP] ${rel} already enforces HQ_Locked_Fields.`);
    return;
  }

  const helperFn = [
    '/**',
    ' * Reads `HQ_Locked_Fields` JSON array from `_Config` (written remotely by VEO Command HQ).',
    ' */',
    'function getHqLockedFields_(ss) {',
    "  const cSheet = ss.getSheetByName('_Config');",
    '  if (!cSheet || cSheet.getLastRow() < 2) return [];',
    '  const rows = cSheet.getDataRange().getValues();',
    '  for (let i = 1; i < rows.length; i++) {',
    "    if (String(rows[i][0] || '').trim() === 'HQ_Locked_Fields') {",
    '      try {',
    "        const parsed = JSON.parse(String(rows[i][1] || '[]'));",
    "        return Array.isArray(parsed) ? parsed.map(x => String(x || '').trim()).filter(Boolean) : [];",
    '      } catch (e) {',
    '        return [];',
    '      }',
    '    }',
    '  }',
    '  return [];',
    '}',
    ''
  ].join('\n');

  // Inject helper directly above `function updateVehicleDetails(formData)`
  const fnAnchor = /function\s+updateVehicleDetails\s*\(\s*formData\s*\)\s*\{/;
  if (!fnAnchor.test(content)) {
    throw new Error(`Could not find 'function updateVehicleDetails(formData)' in ${rel}`);
  }

  let updated = content.replace(fnAnchor, helperFn + 'function updateVehicleDetails(formData) {');

  // Inject lock stripping right after `const sheet = ss.getSheetByName('Vehicles');` inside updateVehicleDetails
  const fnStart = updated.indexOf('function updateVehicleDetails(formData)');
  const vSheetRegex = /const\s+sheet\s*=\s*ss\.getSheetByName\(['"]Vehicles['"]\)\s*;/;
  const tail = updated.slice(fnStart);
  const match = tail.match(vSheetRegex);
  if (!match) {
    throw new Error(`Could not find Vehicles sheet lookup inside updateVehicleDetails in ${rel}`);
  }

  const lockEnforcementBlock = [
    match[0],
    '    const lockedFields = getHqLockedFields_(ss);',
    '    if (lockedFields.length > 0 && formData && typeof formData === "object") {',
    '      const fieldKeyMap = {',
    "        vanName: 'vanName',",
    "        agency: 'owner',",
    "        makeModel: 'makeModel',",
    "        vin: 'vin',",
    "        licensePlate: 'licensePlate',",
    "        plateExpDate: 'plateExpDate',",
    "        powertrain: 'powertrain',",
    "        ownershipType: 'ownershipType',",
    "        contractEndDate: 'contractEndDate',",
    "        odometer: 'odometer'",
    '      };',
    '      lockedFields.forEach(lockKey => {',
    '        const formKey = fieldKeyMap[lockKey];',
    '        if (formKey && formData[formKey] !== undefined) {',
    '          delete formData[formKey];',
    '        }',
    '      });',
    '    }'
  ].join('\n');

  updated =
    updated.slice(0, fnStart) +
    tail.slice(0, match.index) +
    lockEnforcementBlock +
    tail.slice(match.index + match[0].length);

  // Export getHqLockedFields_ in guarded module.exports if present
  if (updated.includes('module.exports = {') && !updated.includes('getHqLockedFields_,')) {
    updated = updated.replace('module.exports = {', 'module.exports = {\n    getHqLockedFields_,');
  }

  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> server-side HQ_Locked_Fields enforcement`);
}

// 4. Patch src/ui/JS_Fleet_Roster.html (Disable locked fields + badge in Edit Vehicle Specs)
function patchFleetRosterUi() {
  const rel = 'src/ui/JS_Fleet_Roster.html';
  const { full, content } = readUtf8(rel);
  if (content.includes('applyHqVehicleFieldLocks_')) {
    console.log(`[SKIP] ${rel} already applies HQ field locks in Edit Vehicle Specs.`);
    return;
  }

  const openModalAnchor = /openStackModal\(['"]edit-vehicle-modal['"]\)\s*;/;
  if (!openModalAnchor.test(content)) {
    throw new Error(`Could not find openStackModal('edit-vehicle-modal') in ${rel}`);
  }

  const uiLockHelper = [
    '      applyHqVehicleFieldLocks_();',
    "      openStackModal('edit-vehicle-modal');"
  ].join('\n');

  const helperDef = [
    '',
    '    function applyHqVehicleFieldLocks_() {',
    '      const locked = new Set((globalState && globalState.config && globalState.config.hqLockedFields) || []);',
    '      const inputMap = {',
    "        vanName: 'ev_name',",
    "        agency: 'ev_owner',",
    "        makeModel: 'ev_model',",
    "        vin: 'ev_vin',",
    "        licensePlate: 'ev_plate',",
    "        plateExpDate: 'ev_plate_exp',",
    "        powertrain: 'ev_powertrain',",
    "        ownershipType: 'ev_ownership',",
    "        contractEndDate: 'ev_contract_end',",
    "        odometer: 'ev_odometer'",
    '      };',
    "      const modal = document.getElementById('edit-vehicle-modal');",
    '      if (modal) {',
    "        const oldBanner = document.getElementById('ev-hq-lock-banner');",
    '        if (oldBanner) oldBanner.remove();',
    '        if (locked.size > 0) {',
    "          const banner = document.createElement('div');",
    "          banner.id = 'ev-hq-lock-banner';",
    "          banner.style.cssText = 'margin:0 0 12px 0;padding:8px 10px;border-radius:6px;background:rgba(0,180,216,0.12);border:1px solid rgba(0,180,216,0.35);font-size:11.5px;font-weight:600;color:var(--text-main);';",
    "          banner.innerText = String.fromCodePoint(0x1f512) + ' ' + locked.size + ' field(s) are locked and managed centrally by VEO Command HQ.';",
    "          const form = modal.querySelector('form');",
    '          if (form) form.insertBefore(banner, form.firstChild);',
    '        }',
    '      }',
    '      Object.keys(inputMap).forEach(lockKey => {',
    '        const el = document.getElementById(inputMap[lockKey]);',
    '        if (!el) return;',
    '        const isLocked = locked.has(lockKey);',
    '        el.disabled = isLocked;',
    "        el.title = isLocked ? 'Locked \\u2014 Managed by Fleet Ops HQ' : '';",
    "        const group = el.closest('.form-group');",
    '        if (group) {',
    "          const oldBadge = group.querySelector('.hq-lock-badge');",
    '          if (oldBadge) oldBadge.remove();',
    '          if (isLocked) {',
    "            const lbl = group.querySelector('label');",
    '            if (lbl) {',
    "              const badge = document.createElement('span');",
    "              badge.className = 'hq-lock-badge';",
    "              badge.style.cssText = 'margin-left:6px;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:rgba(0,180,216,0.15);color:#0284c7;';",
    "              badge.innerText = String.fromCodePoint(0x1f512) + ' HQ Locked';",
    '              lbl.appendChild(badge);',
    '            }',
    '          }',
    '        }',
    '      });',
    '    }'
  ].join('\n');

  let updated = content.replace(openModalAnchor, uiLockHelper);
  const closeScriptIdx = updated.lastIndexOf('</script>');
  if (closeScriptIdx === -1) {
    throw new Error(`Could not find </script> in ${rel}`);
  }
  updated = updated.slice(0, closeScriptIdx) + helperDef + '\n</script>' + updated.slice(closeScriptIdx + 9);

  writeUtf8(full, updated);
  console.log(`[OK]   Patched ${rel} -> UI field lock disable + HQ Locked badges`);
}

// 5. Patch cspell.json & .eslintrc.json (if present)
function patchTooling() {
  const cspellPath = path.join(ROOT, 'cspell.json');
  if (fs.existsSync(cspellPath)) {
    const cspell = JSON.parse(fs.readFileSync(cspellPath, 'utf8'));
    const addWords = [
      'hqLockedFields',
      'getHqLockedFields_',
      'applyHqVehicleFieldLocks_',
      'parsedLocks',
      'lockKey',
      'formKey',
      'fieldKeyMap',
      'inputMap',
      'oldBanner',
      'oldBadge',
      'ev_owner',
      'ev_plate_exp',
      'ev_contract_end',
      'ev_powertrain',
      'ev_ownership',
      'ev_odometer',
      'HQ_Locked_Fields'
    ];
    cspell.words = Array.from(new Set([...(cspell.words || []), ...addWords])).sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase())
    );
    fs.writeFileSync(cspellPath, JSON.stringify(cspell, null, 2) + '\n', 'utf8');
    console.log('[OK]   Updated cspell.json');
  }

  const eslintPath = path.join(ROOT, '.eslintrc.json');
  if (fs.existsSync(eslintPath)) {
    const eslint = JSON.parse(fs.readFileSync(eslintPath, 'utf8'));
    eslint.globals = eslint.globals || {};
    eslint.globals.getHqLockedFields_ = 'readonly';
    eslint.globals.applyHqVehicleFieldLocks_ = 'readonly';
    fs.writeFileSync(eslintPath, JSON.stringify(eslint, null, 2) + '\n', 'utf8');
    console.log('[OK]   Updated .eslintrc.json');
  }
}

try {
  patchSchemaManager();
  patchWebApp();
  patchFleetManager();
  patchFleetRosterUi();
  patchTooling();
  console.log('\nSchema v9 HQ Lock Enforcement patch applied cleanly.');
  console.log('Next: run `npm run format && npm run check` to verify ESLint, CSpell, Prettier & Jest.');
} catch (err) {
  console.error('\nPatch failed:', err.message);
  process.exit(1);
}
