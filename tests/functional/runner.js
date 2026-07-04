/**
 * runner.js — Functional test suite runner
 *
 * Executes all functional tests in sequence:
 *   1. API tests     (no browser needed — fast)
 *   2. Articles page (Puppeteer)
 *   3. Article detail (Puppeteer)
 *   4. Search page   (Puppeteer)
 *
 * Usage:
 *   node tests/functional/runner.js
 *
 * Environment:
 *   APP_URL  — base URL of the running app (default: http://localhost:3000)
 */

'use strict';

const { launchBrowser, finalReport } = require('./test-utils');

const apiTest      = require('./api.test');
const articlesTest = require('./articles.test');
const articleTest  = require('./article.test');
const searchTest   = require('./search.test');

const APP_URL = process.env.APP_URL || 'http://localhost:3000';

// ── Helpers ───────────────────────────────────────────────────────────────────

async function waitForServer(url, retries = 10, delayMs = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${url}/api/articles`);
      if (res.ok) return true;
    } catch {
      // not ready yet
    }
    if (i < retries - 1) {
      process.stdout.write(`  ⏳  Waiting for server at ${url} … (attempt ${i + 1}/${retries})\n`);
      await new Promise(r => setTimeout(r, delayMs));
    }
  }
  return false;
}

// ── Main ──────────────────────────────────────────────────────────────────────

(async () => {
  const startTime = Date.now();

  console.log('\n');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║         NexusNews — Automated Functional Test Suite          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log(`  Target: ${APP_URL}`);
  console.log(`  Time  : ${new Date().toISOString()}\n`);

  // ── Wait for the server to be ready ─────────────────────────────────────────
  process.stdout.write(`\n  Checking server availability…\n`);
  const serverReady = await waitForServer(APP_URL);

  if (!serverReady) {
    console.error(`\n  ❌  Server at ${APP_URL} is not responding after multiple retries.`);
    console.error('     Make sure the app is running: npm start\n');
    process.exit(1);
  }

  console.log(`  ✅  Server is up and accepting requests.\n`);

  let browser = null;

  try {
    // ── 1. API tests (no browser) ──────────────────────────────────────────────
    await apiTest.run();

    // ── 2. Browser-based tests ─────────────────────────────────────────────────
    browser = await launchBrowser();

    await articlesTest.run(browser);
    await articleTest.run(browser);
    await searchTest.run(browser);

  } catch (err) {
    console.error('\n  💥  Unexpected error in test runner:', err.message);
    console.error(err.stack);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }

  // ── Final summary ─────────────────────────────────────────────────────────
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const { passed, failed } = finalReport();

  console.log(`  Elapsed: ${elapsed}s`);

  if (failed > 0) {
    console.log(`\n  🔴  ${failed} test(s) FAILED — see above for details.\n`);
    process.exit(1);
  } else {
    console.log(`\n  🟢  All ${passed} tests passed!\n`);
  }
})();
