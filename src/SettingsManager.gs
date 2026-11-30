/**
 * @fileoverview Enterprise Settings & _Config Manager with Audit Trail
 */

function checkSettingsAuth_(pin) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cSheet = ss.getSheetByName('_Config');

  try {
    const email = String(Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (email) {
      const owner = String(ss.getOwner()?.getEmail() || '')
        .trim()
        .toLowerCase();
      const editors = (ss.getEditors() || []).map((u) =>
        String(u.getEmail() || '')
          .trim()
          .toLowerCase()
      );
      if (email === owner || editors.includes(email)) {
        return { authorized: true, method: 'workspace', email: email };
      }
    }
  } catch (e) {
    // Ignore Workspace email read failures in restricted contexts
  }

  let storedPin = '';
  if (cSheet && cSheet.getLastRow() > 1) {
    const rows = cSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === 'Settings_Admin_PIN') {
        storedPin = String(rows[i][1] || '').trim();
        break;
      }
    }
  }

  if (!storedPin) {
    return { authorized: true, method: 'open', email: '' };
  }
  if (String(pin || '').trim() === storedPin) {
    return { authorized: true, method: 'pin', email: '' };
  }
  return { authorized: false, method: 'pin_required', email: '' };
}

function verifySettingsPin(pin) {
  const res = checkSettingsAuth_(pin);
  return { authorized: res.authorized };
}

function saveEnterpriseSettings(payload) {
  try {
    const auth = checkSettingsAuth_(payload.adminPin);
    if (!auth.authorized) {
      throw new Error('Authorization failed. Valid Sheet Editor access or Admin PIN is required.');
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cSheet = ss.getSheetByName('_Config');
    if (!cSheet) throw new Error('_Config sheet not found.');

    const user = auth.email || Session.getActiveUser().getEmail() || 'local-user';
    const actor = payload.updatedBy || user;
    const changes = [];

    const kvUpdates = payload.kv || {};
    const cData = cSheet.getDataRange().getValues();
    const keyRowMap = {};

    for (let i = 1; i < cData.length; i++) {
      const k = String(cData[i][0] || '').trim();
      if (k) keyRowMap[k] = { row: i + 1, oldVal: String(cData[i][1] !== undefined ? cData[i][1] : '').trim() };
    }

    Object.keys(kvUpdates).forEach((key) => {
      if (key === 'Settings_Admin_PIN' && String(kvUpdates[key] || '').trim() === '') return;

      const newVal = String(kvUpdates[key] !== undefined && kvUpdates[key] !== null ? kvUpdates[key] : '').trim();
      if (keyRowMap[key]) {
        if (keyRowMap[key].oldVal !== newVal) {
          cSheet.getRange(keyRowMap[key].row, 2).setValue(newVal);
          const safeLogVal = key === 'Settings_Admin_PIN' ? '****' : newVal;
          changes.push(`${key}: '${keyRowMap[key].oldVal}' -> '${safeLogVal}'`);
        }
      } else if (newVal !== '') {
        let insertRow = cData.length + 1;
        for (let r = 1; r < cData.length; r++) {
          if (!String(cData[r][0] || '').trim() && !String(cData[r][1] || '').trim()) {
            insertRow = r + 1;
            break;
          }
        }
        cSheet.getRange(insertRow, 1, 1, 2).setValues([[key, newVal]]);
        cData[insertRow - 1] = [key, newVal];
        changes.push(`${key}: added '${key === 'Settings_Admin_PIN' ? '****' : newVal}'`);
      }
    });

    const lists = payload.lists || {};
    const headers = cData[0].map((h) =>
      String(h || '')
        .trim()
        .toLowerCase()
    );
    const findCol1Based = (patterns, fallback1Based, excludePatterns) => {
      const excl = excludePatterns || [];
      const idx = headers.findIndex((h) => patterns.some((p) => h.includes(p)) && !excl.some((ex) => h.includes(ex)));
      return idx > -1 ? idx + 1 : fallback1Based;
    };

    const listColSpecs = [
      { key: 'zones', patterns: ['zone'], fallback: 5, header: 'Zones' },
      { key: 'issueCategories', patterns: ['oos reason', 'issue cat'], fallback: 6, header: 'Issue Categories' },
      {
        key: 'dispatchFocusOptions',
        patterns: ['dispatch focus', 'shift focus'],
        fallback: 8,
        header: 'Dispatch Focus'
      },
      { key: 'rentalAgencies', patterns: ['rental agenc', 'owner', 'agency'], fallback: 9, header: 'Rental Agencies' },
      { key: 'vehicleTypes', patterns: ['vehicle type'], fallback: 11, header: 'Vehicle Types' },
      { key: 'dispatchers', patterns: ['dispatcher', 'manager'], fallback: 12, header: 'Dispatchers' },
      { key: 'roleOptions', patterns: ['role'], fallback: 13, header: 'Roles', exclude: ['roster', 'employee'] },
      { key: 'rosterRoles', patterns: ['roster role', 'employee role'], fallback: 14, header: 'Roster Roles' }
    ];

    const maxRows = Math.max(cSheet.getLastRow(), 2);

    listColSpecs.forEach((spec) => {
      if (!Array.isArray(lists[spec.key])) return;
      const col = findCol1Based(spec.patterns, spec.fallback, spec.exclude);

      if (cSheet.getMaxColumns() < col) {
        cSheet.insertColumnsAfter(cSheet.getMaxColumns(), col - cSheet.getMaxColumns());
      }
      if (!String(cSheet.getRange(1, col).getValue() || '').trim()) {
        cSheet.getRange(1, col).setValue(spec.header);
      }

      const cleaned = lists[spec.key]
        .map((v) => String(v || '').trim())
        .filter((v, idx, arr) => v && arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx);

      const oldVals = cSheet
        .getRange(2, col, Math.max(1, maxRows - 1), 1)
        .getValues()
        .map((r) => String(r[0] || '').trim())
        .filter(Boolean);

      if (JSON.stringify(oldVals) !== JSON.stringify(cleaned)) {
        if (maxRows > 1) {
          cSheet.getRange(2, col, maxRows - 1, 1).clearContent();
        }
        if (cleaned.length > 0) {
          cSheet.getRange(2, col, cleaned.length, 1).setValues(cleaned.map((v) => [v]));
        }
        changes.push(`List[${spec.header}]: ${oldVals.length} -> ${cleaned.length} items`);
      }
    });

    if (
      typeof setupDailyDigestTrigger === 'function' &&
      (changes.some((c) => c.startsWith('Notify_Digest_Hour:')) || changes.some((c) => c.startsWith('Timezone:')))
    ) {
      try {
        setupDailyDigestTrigger();
      } catch (e) {
        // Trigger sync is best-effort
      }
    }

    SpreadsheetApp.flush();
    const auditMsg = changes.length > 0 ? `By: ${actor} | ${changes.join(' ; ')}` : `By: ${actor} | No changes`;
    logAudit('UPDATE_SETTINGS', 'Config', '_Config', auditMsg, { actor: actor, targetName: '_Config' });

    return { success: true, changesCount: changes.length };
  } catch (err) {
    throw new Error('Failed to save settings: ' + err.message);
  }
}

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = { checkSettingsAuth_, verifySettingsPin, saveEnterpriseSettings };
}
