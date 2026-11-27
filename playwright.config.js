const { defineConfig } = require('@playwright/test');
const env = require('./config/env.js');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 600000,
  expect: { timeout: 10000 },
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: env.baseUrl,
    headless: env.headless,
    actionTimeout: 15000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },

  outputDirectory: './test-results/run'
});