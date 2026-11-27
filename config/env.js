// ---------------------------------------------------------------------------
// Central settings for the REGULATOR-side automation.
//
// Override WITHOUT touching code:
//   1. .env file in the project root (copied from .env.example), or
//   2. a real environment variable (PowerShell: $env:HSMS_URL = '...').
// The real environment variable wins over .env.
// ---------------------------------------------------------------------------

(function loadDotEnv() {
  const fs = require('fs');
  const path = require('path');

  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return;

  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);

  for (const line of lines) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;

    const key = match[1];
    let value = match[2].trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) process.env[key] = value;
  }
})();

function read(name, fallback) {
  const value = process.env[name];
  return value !== undefined && value !== '' ? value : fallback;
}

function readNumber(name, fallback) {
  const raw = read(name, undefined);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

const baseUrl = read('HSMS_URL', 'https://hsms-uat.punjab-zameen.gov.pk').replace(/\/+$/, '');

// Regulator users is admin portal par login karte hain.
const adminBaseUrl = read('HSMS_ADMIN_URL', 'https://hsms-uat-admin.punjab-zameen.gov.pk').replace(/\/+$/, '');

module.exports = {
  read,
  readNumber,

  baseUrl,
  hostname: new URL(baseUrl).hostname,

  // Admin portal (regulator login + dashboard)
  adminBaseUrl,
  adminHost: new URL(adminBaseUrl).hostname,
  adminLoginPath: read('HSMS_ADMIN_LOGIN_PATH', '/login'),

  cimsHost: read('CIMS_HOST', 'auth-cims-uat.punjab-zameen.gov.pk'),

  // Regulator dashboard (login ke baad).
  regulatorDashboardPattern: new RegExp(
    read('HSMS_REGULATOR_DASHBOARD', '/regulator/dashboard') + '(?:/|$)',
    'i'
  ),

  // Minimum settle time after ANY action (milliseconds)
  minActionDelayMs: readNumber('HSMS_MIN_ACTION_DELAY_MS', 3000),

  // Whole-run time limit per regulator role (milliseconds)
  regulatorTimeoutMs: readNumber('HSMS_REGULATOR_TIMEOUT_MS', 600000),

  // Headless mode (1 = headless, 0 = headed). Default headed for debugging.
  headless: read('HSMS_HEADLESS', '0') === '1'
};