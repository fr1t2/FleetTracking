/**
 * In-memory Google Apps Script Mock Harness for Jest Integration Tests.
 * Uses strictly dummy @example.com placeholders — never connects to Google.
 */

class MockSheet {
  constructor(name, initialRows = [], options = {}) {
    this.name = name;
    this.data = initialRows.map((r) => [...r]);
    this.maxCols = options.maxCols || Math.max(26, ...this.data.map((r) => r.length));
    this.richTextMap = options.richTextMap || {};
    this.formulaMap = options.formulaMap || {};
  }

  getName() {
    return this.name;
  }
  getLastRow() {
    return this.data.length;
  }
  getMaxColumns() {
    return Math.max(this.maxCols, ...this.data.map((r) => r.length));
  }
  insertColumnsAfter(afterPos, howMany) {
    this.maxCols = Math.max(this.maxCols, afterPos) + howMany;
  }

  appendRow(row) {
    this.data.push([...row]);
  }

  deleteRow(rowPosition) {
    if (rowPosition >= 1 && rowPosition <= this.data.length) {
      this.data.splice(rowPosition - 1, 1);
    }
  }

  getDataRange() {
    const rows = Math.max(this.data.length, 1);
    const cols = Math.max(1, ...this.data.map((r) => r.length));
    return this.getRange(1, 1, rows, cols);
  }

  _parseA1(a1) {
    const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/i.exec(String(a1).trim());
    if (!m) return { row: 1, col: 1, numRows: 1, numCols: 1 };
    const colToIdx = (letters) =>
      letters
        .toUpperCase()
        .split('')
        .reduce((acc, ch) => acc * 26 + (ch.charCodeAt(0) - 64), 0);
    const r1 = parseInt(m[2], 10);
    const c1 = colToIdx(m[1]);
    const r2 = m[4] ? parseInt(m[4], 10) : r1;
    const c2 = m[3] ? colToIdx(m[3]) : c1;
    return { row: r1, col: c1, numRows: r2 - r1 + 1, numCols: c2 - c1 + 1 };
  }

  getRange(rowOrA1, col = 1, numRows = 1, numCols = 1) {
    let row = rowOrA1;
    if (typeof rowOrA1 === 'string') {
      const parsed = this._parseA1(rowOrA1);
      row = parsed.row;
      col = parsed.col;
      numRows = parsed.numRows;
      numCols = parsed.numCols;
    }

    const sheet = this;
    const rangeObj = {
      getValue: () => {
        const r = sheet.data[row - 1];
        return r && r[col - 1] !== undefined ? r[col - 1] : '';
      },
      getValues: () =>
        Array.from({ length: numRows }, (_, rIdx) =>
          Array.from({ length: numCols }, (_, cIdx) => {
            const r = sheet.data[row - 1 + rIdx];
            return r && r[col - 1 + cIdx] !== undefined ? r[col - 1 + cIdx] : '';
          })
        ),
      setValue: (val) => {
        while (sheet.data.length < row) sheet.data.push([]);
        sheet.data[row - 1][col - 1] = val;
        return rangeObj;
      },
      setValues: (vals) => {
        vals.forEach((rVals, rIdx) => {
          while (sheet.data.length < row + rIdx) sheet.data.push([]);
          rVals.forEach((v, cIdx) => {
            sheet.data[row - 1 + rIdx][col - 1 + cIdx] = v;
          });
        });
        return rangeObj;
      },
      clearContent: () => {
        for (let rIdx = 0; rIdx < numRows; rIdx++) {
          if (!sheet.data[row - 1 + rIdx]) continue;
          for (let cIdx = 0; cIdx < numCols; cIdx++) {
            sheet.data[row - 1 + rIdx][col - 1 + cIdx] = '';
          }
        }
        return rangeObj;
      },
      setFontWeight: () => rangeObj,
      getRichTextValues: () =>
        Array.from({ length: numRows }, (_, rIdx) =>
          Array.from({ length: numCols }, (_, cIdx) => {
            const key = `${row + rIdx}:${col + cIdx}`;
            return sheet.richTextMap[key] || null;
          })
        ),
      getFormulas: () =>
        Array.from({ length: numRows }, (_, rIdx) =>
          Array.from({ length: numCols }, (_, cIdx) => {
            const key = `${row + rIdx}:${col + cIdx}`;
            return sheet.formulaMap[key] || '';
          })
        )
    };
    return rangeObj;
  }
}

function setupGasMocks(initialSheets = {}, options = {}) {
  const sheets = {};
  Object.entries(initialSheets).forEach(([name, def]) => {
    if (def instanceof MockSheet) {
      sheets[name] = def;
    } else {
      sheets[name] = new MockSheet(name, def);
    }
  });

  const propsStore = { ...(options.properties || {}) };
  const cacheStore = { ...(options.cache || {}) };
  const triggers = [...(options.triggers || [])];
  const sentEmails = [];
  const activeEmail = options.activeUserEmail !== undefined ? options.activeUserEmail : 'dispatcher@example.com';
  const ownerEmail = options.ownerEmail !== undefined ? options.ownerEmail : 'owner@example.com';
  const editorEmails = options.editorEmails || ['editor@example.com'];
  const viewerEmails = options.viewerEmails || [];
  const lockGranted = options.lockGranted !== undefined ? options.lockGranted : true;

  const mockLock = {
    tryLock: jest.fn(() => lockGranted),
    releaseLock: jest.fn()
  };

  const mockSpreadsheet = {
    getSheetByName: jest.fn((name) => sheets[name] || null),
    insertSheet: jest.fn((name) => {
      sheets[name] = new MockSheet(name, []);
      return sheets[name];
    }),
    getOwner: jest.fn(() => ({ getEmail: () => ownerEmail })),
    getEditors: jest.fn(() => editorEmails.map((e) => ({ getEmail: () => e }))),
    getViewers: jest.fn(() => viewerEmails.map((e) => ({ getEmail: () => e }))),
    getUrl: jest.fn(() => options.spreadsheetUrl || 'https://docs.google.com/spreadsheets/d/mock-id/edit')
  };

  global.SpreadsheetApp = {
    getActiveSpreadsheet: jest.fn(() => mockSpreadsheet),
    flush: jest.fn()
  };

  global.LockService = {
    getScriptLock: jest.fn(() => mockLock)
  };

  global.PropertiesService = {
    getScriptProperties: jest.fn(() => ({
      getProperty: jest.fn((k) => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null)),
      setProperty: jest.fn((k, v) => {
        propsStore[k] = String(v);
      }),
      deleteProperty: jest.fn((k) => {
        delete propsStore[k];
      })
    }))
  };

  global.CacheService = {
    getScriptCache: jest.fn(() => ({
      get: jest.fn((k) => (Object.prototype.hasOwnProperty.call(cacheStore, k) ? cacheStore[k] : null)),
      put: jest.fn((k, v) => {
        cacheStore[k] = String(v);
      })
    }))
  };

  global.Session = {
    getActiveUser: jest.fn(() => ({ getEmail: () => activeEmail })),
    getScriptTimeZone: jest.fn(() => options.timeZone || 'America/Denver')
  };

  let uuidCounter = 0;
  global.Utilities = {
    getUuid: jest.fn(() => {
      uuidCounter += 1;
      const hex = uuidCounter.toString(16).padStart(8, '0').toUpperCase();
      return `${hex}-1111-2222-3333-444455556666`;
    }),
    formatDate: jest.fn((dateObj, tz, fmt) => {
      const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
      const pad = (n) => String(n).padStart(2, '0');
      const yyyy = d.getUTCFullYear();
      const mm = pad(d.getUTCMonth() + 1);
      const dd = pad(d.getUTCDate());
      const HH = pad(d.getUTCHours());
      const min = pad(d.getUTCMinutes());
      const sec = pad(d.getUTCSeconds());
      if (fmt === 'yyyy-MM-dd') return `${yyyy}-${mm}-${dd}`;
      if (fmt === 'HH:mm') return `${HH}:${min}`;
      if (fmt === 'HH:mm:ss') return `${HH}:${min}:${sec}`;
      if (fmt === 'MM/dd HH:mm') return `${mm}/${dd} ${HH}:${min}`;
      if (fmt === 'hh:mm a') {
        const h12 = d.getUTCHours() % 12 || 12;
        const ampm = d.getUTCHours() >= 12 ? 'PM' : 'AM';
        return `${pad(h12)}:${min} ${ampm}`;
      }
      if (fmt === 'EEE, MMM d, yyyy') return `Fri, Nov ${d.getUTCDate()}, ${yyyy}`;
      return `${yyyy}-${mm}-${dd} ${HH}:${min}`;
    })
  };

  global.MailApp = {
    sendEmail: jest.fn((msg) => {
      sentEmails.push(msg);
    })
  };

  global.ScriptApp = {
    getService: jest.fn(() => ({ getUrl: jest.fn(() => 'https://example.com/fleet-tracking/exec') })),
    getProjectTriggers: jest.fn(() => [...triggers]),
    deleteTrigger: jest.fn((t) => {
      const idx = triggers.indexOf(t);
      if (idx > -1) triggers.splice(idx, 1);
    }),
    newTrigger: jest.fn((handlerName) => {
      const created = {
        handlerName,
        everyDaysVal: null,
        atHourVal: null,
        timezoneVal: null,
        getHandlerFunction: () => handlerName
      };
      const builder = {
        timeBased: () => builder,
        everyDays: (n) => {
          created.everyDaysVal = n;
          return builder;
        },
        atHour: (h) => {
          created.atHourVal = h;
          return builder;
        },
        inTimezone: (tz) => {
          created.timezoneVal = tz;
          return builder;
        },
        create: () => {
          triggers.push(created);
          return created;
        }
      };
      return builder;
    })
  };

  const mockHtmlOutput = {
    setTitle: jest.fn().mockReturnThis(),
    addMetaTag: jest.fn().mockReturnThis(),
    setXFrameOptionsMode: jest.fn().mockReturnThis()
  };
  global.HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
    createTemplateFromFile: jest.fn(() => ({
      evaluate: jest.fn(() => mockHtmlOutput)
    })),
    createHtmlOutputFromFile: jest.fn((filename) => ({
      getContent: jest.fn(() => `<!-- included:${filename} -->`)
    }))
  };

  global.Logger = { log: jest.fn() };

  return { sheets, propsStore, cacheStore, triggers, sentEmails, mockLock, mockSpreadsheet, mockHtmlOutput };
}

module.exports = { setupGasMocks, MockSheet };
