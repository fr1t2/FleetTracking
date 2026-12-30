const fs = require('fs');
const path = require('path');

module.exports = function stampBuildInfo(market) {
  const m = market || {};
  const isProd = String(m.env || '').toLowerCase() === 'production';
  const branchName = process.env.GITHUB_REF_NAME || (isProd ? 'main' : 'dev');
  const shortSha = (process.env.GITHUB_SHA || '').slice(0, 7) || 'ci';
  const buildTs = new Date().toISOString();
  const buildEnv = isProd ? 'production' : 'staging';

  const outPath = path.join(process.cwd(), 'src', 'BuildInfo.gs');
  const content =
    [
      "const BUILD_VERSION = 'v14';",
      `const BUILD_BRANCH = ${JSON.stringify(branchName)};`,
      `const BUILD_ENV = ${JSON.stringify(buildEnv)};`,
      `const BUILD_COMMIT = ${JSON.stringify(shortSha)};`,
      `const BUILD_TIMESTAMP = ${JSON.stringify(buildTs)};`,
      '/* istanbul ignore next */',
      "if (typeof module !== 'undefined') {",
      '  module.exports = { BUILD_VERSION, BUILD_BRANCH, BUILD_ENV, BUILD_COMMIT, BUILD_TIMESTAMP };',
      '}'
    ].join('\n') + '\n';

  fs.writeFileSync(outPath, content, 'utf8');
  console.log(`Stamped BuildInfo.gs: v14 | ${branchName} (${buildEnv}) | ${shortSha}`);
};
