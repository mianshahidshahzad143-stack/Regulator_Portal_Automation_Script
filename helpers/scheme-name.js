// Readable scheme names that are NEVER duplicated across runs.
// counter (persistent) + timestamp suffix.
// counter lives in .scheme-counter.json (project root).

'use strict';

const fs   = require('fs');
const path = require('path');

const STATE_FILE = path.join(__dirname, '..', '.scheme-counter.json');

function readCounter() {
  try {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    const value = Number(state && state.last);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function nextNumber() {
  const next = readCounter() + 1;
  fs.writeFileSync(STATE_FILE, `${JSON.stringify({ last: next }, null, 2)}\n`);
  return next;
}

function stamp() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const HH = String(d.getHours()).padStart(2, '0');
  const mn = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${mm}${dd}-${HH}${mn}${ss}`;
}

function schemeName(prefix) {
  const base = String(prefix || 'QA Regulator Flow Test').trim();
  const num  = nextNumber();
  return `${base} ${num}-${stamp()}`;
}

function resetCounter(value = 0) {
  fs.writeFileSync(STATE_FILE, `${JSON.stringify({ last: value }, null, 2)}\n`);
}

module.exports = { schemeName, nextNumber, resetCounter, STATE_FILE };