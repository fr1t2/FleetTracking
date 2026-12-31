/**
 * @fileoverview Build & Deployment Environment Metadata (auto-stamped in CI)
 */

const BUILD_VERSION = '1.0.0';
const BUILD_BRANCH = 'dev';
const BUILD_ENV = 'staging';
const BUILD_COMMIT = 'local';
const BUILD_TIMESTAMP = '';

/* istanbul ignore next */
if (typeof module !== 'undefined') {
  module.exports = { BUILD_VERSION, BUILD_BRANCH, BUILD_ENV, BUILD_COMMIT, BUILD_TIMESTAMP };
}
