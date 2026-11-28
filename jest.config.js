module.exports = {
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'gs', 'json'],
  testMatch: ['**/tests/integration/**/*.test.js'],
  collectCoverageFrom: ['src/**/*.gs'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThreshold: {
    global: {
      branches: 75,
      functions: 98,
      lines: 98,
      statements: 97
    }
  }
};
