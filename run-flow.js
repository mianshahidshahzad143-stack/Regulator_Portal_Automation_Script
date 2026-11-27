// Interactive regulator-side runner.
//
// Flow:
//   1. Scheme name (config/regulators.js -> SCHEME_NAME) — run par confirm/override.
//   2. Regulator list + credentials dikhao / confirm karo (config/regulators.js).
//   3. Har role ka same flow loop karo:
//        login -> application open -> docs check -> noting -> decision
//        -> forward (Director par skip)
//
// Run:  node run-flow.js
// ---------------------------------------------------------------------------

'use strict';

const readline = require('readline');
const { chromium } = require('@playwright/test');

const env = require('./config/env');
const { SCHEME_NAME, REGULATORS, NOTE } = require('./config/regulators');
const { loginRegulator } = require('./helpers/login');
const { logoutRegulator } = require('./helpers/logout');
const { RegulatorPage } = require('./pages/regulator.page');

// Single shared readline so piped/typed input is read line-by-line in order.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question) {
  return new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
}

// If stdin is piped (non-interactive), auto-answer prompts so the run
// never blocks: scheme = config, confirm = yes.
function isPiped() {
  return !process.stdin.isTTY;
}

function pause(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  const piped = isPiped();

  // 1) Scheme name (centralized config se; run par confirm/override)
  console.log(`\nScheme name (config): ${SCHEME_NAME}`);
  let schemeName = SCHEME_NAME;
  if (!piped) {
    const schemeInput = await ask('Scheme name par enter dabao (ya naya naam likho): ');
    schemeName = schemeInput || SCHEME_NAME;
  }
  if (!schemeName) {
    console.error('Scheme name zaroori hai. Aborted.');
    process.exit(1);
  }
  console.log(`Selected scheme: ${schemeName}`);

  // 2) Regulator list + creds
  if (!REGULATORS.length) {
    console.error(
      '\nNo regulators configured. Edit config/regulators.js (name, email, password, docCheckCount).'
    );
    process.exit(1);
  }

  // Optional: run only specific roles by 1-based number, e.g.
  //   node run-flow.js 1 2 3
  const only = process.argv.slice(2).map(Number).filter(n => Number.isInteger(n) && n >= 1);
  const selected = only.length
    ? only.map(n => ({ regulator: REGULATORS[n - 1], n })).filter(x => x.regulator)
    : REGULATORS.map((regulator, i) => ({ regulator, n: i + 1 }));

  console.log('\nRegulators (config/regulators.js):');
  selected.forEach(({ regulator, n }) => {
    console.log(
      `  ${n}. ${regulator.name} | ${regulator.email} | docs: ${regulator.docCheckCount || 'all'}`
    );
  });

  if (!piped) {
    const confirm = await ask('\nYeh regulators process karne hain? (y/n): ');
    if (!/^y(es)?$/i.test(confirm)) {
      console.log('Aborted.');
      process.exit(0);
    }
  }

  rl.close();

  // 3) Har role ka flow
  const browser = await chromium.launch({ headless: env.headless });

  for (const [index, { regulator }] of selected.entries()) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const regulatorPage = new RegulatorPage(page);

    // Chain ka aakhri role = Director (forward nahi karta).
    const isLast = index === selected.length - 1;

    console.log(
      `\n================ ${index + 1}/${selected.length}: ${regulator.name} ================`
    );

    try {
      await loginRegulator(page, { email: regulator.email, password: regulator.password });

      if (regulator.loginOnly) {
        // CMP: sirf login + dashboard — test complete.
        await regulatorPage.loginLogoutCheck();
        console.log(`[OK] ${regulator.name}: login + dashboard verified (test complete).`);
      } else {
        // login -> list -> scheme Detail -> 4 tabs docs check -> Noting -> logout
        await regulatorPage.runStage(
          schemeName,
          regulator.name,
          regulator.noteTo,
          NOTE,
          regulator.listTab
        );

        await logoutRegulator(page);
        console.log(`[OK] ${regulator.name} complete (noted to ${regulator.noteTo}).`);
      }
    } catch (error) {
      console.error(`[FAIL] ${regulator.name}: ${error.message}`);
      await page
        .screenshot({
          path: `test-results/${regulator.name.replace(/[^A-Za-z0-9]+/g, '_')}-failure.png`
        })
        .catch(() => {});
    } finally {
      await pause(env.minActionDelayMs);
      await context.close();
    }
  }

  await browser.close();
  console.log('\nAll regulator roles processed.');
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});