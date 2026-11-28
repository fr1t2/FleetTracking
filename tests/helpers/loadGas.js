/**
 * Loads all 6 Google Apps Script modules and binds their exports to `global`
 * so cross-file calls (e.g., DispatchManager -> logAudit) mirror GAS runtime.
 */
const webApp = require('../../src/WebApp.gs');
const dispatch = require('../../src/DispatchManager.gs');
const fleet = require('../../src/FleetManager.gs');
const schema = require('../../src/SchemaManager.gs');
const settings = require('../../src/SettingsManager.gs');
const notifications = require('../../src/NotificationManager.gs');

function loadAllGasGlobals() {
  Object.assign(global, webApp, dispatch, fleet, schema, settings, notifications);
  return { webApp, dispatch, fleet, schema, settings, notifications };
}

module.exports = { loadAllGasGlobals, webApp, dispatch, fleet, schema, settings, notifications };
