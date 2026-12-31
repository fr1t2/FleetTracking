/**
 * Loads all 7 Google Apps Script modules and binds their exports to `global`
 * so cross-file calls mirror the GAS runtime.
 */
const buildInfo = require('../../src/BuildInfo.gs');
const webApp = require('../../src/WebApp.gs');
const dispatch = require('../../src/DispatchManager.gs');
const fleet = require('../../src/FleetManager.gs');
const hqPush = require('../../src/HQPushBridge.gs');
const schema = require('../../src/SchemaManager.gs');
const settings = require('../../src/SettingsManager.gs');
const notifications = require('../../src/NotificationManager.gs');
const analytics = require('../../src/AnalyticsManager.gs');

function loadAllGasGlobals() {
  Object.assign(global, buildInfo, hqPush, webApp, dispatch, fleet, schema, settings, notifications, analytics);
  return { hqPush, webApp, dispatch, fleet, schema, settings, notifications, analytics };
}

module.exports = { loadAllGasGlobals, webApp, dispatch, fleet, schema, settings, notifications, analytics };
