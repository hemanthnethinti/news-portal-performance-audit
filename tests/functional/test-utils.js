/**
 * test-utils.js — Shared helpers for the functional test suite
 *
 * Provides a minimal assertion library, a console reporter, and shared
 * Puppeteer browser lifecycle management. No external test framework needed.
 */

'use strict';

const puppeteer = require('puppeteer');

// ── Assertion helpers ─────────────────────────────────────────────────────────

let _passed = 0;
let _failed = 0;
const _failures = [];

function assert(label, condition, detail = '') {
  if (condition) {
    console.log(`    ✅  ${label}`);
    _passed++;
  } else {
    const msg = detail ? `${label} — ${detail}` : label;
    console.log(`    ❌  ${msg}`);
    _failed++;
    _failures.push(msg);
  }
}

function assertEqual(label, actual, expected) {
  assert(label, actual === expected, `expected "${expected}", got "${actual}"`);
}

function assertGte(label, actual, min) {
  assert(label, actual >= min, `expected ≥ ${min}, got ${actual}`);
}

function assertContains(label, haystack, needle) {
  assert(label, (haystack || '').includes(needle), `"${needle}" not found in value`);
}

function assertNotEmpty(label, value) {
  assert(label, value !== null && value !== undefined && String(value).trim() !== '', `value is empty`);
}

// ── Reporter ──────────────────────────────────────────────────────────────────

function startSuite(name) {
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`  📋  ${name}`);
  console.log('─'.repeat(60));
}

function endSuite() {
  // no-op — summary printed by finalReport()
}

function finalReport() {
  const total = _passed + _failed;
  console.log(`\n${'═'.repeat(60)}`);
  console.log('  TEST RESULTS SUMMARY');
  console.log('═'.repeat(60));
  console.log(`  Total : ${total}`);
  console.log(`  Passed: ${_passed}`);
  console.log(`  Failed: ${_failed}`);

  if (_failures.length > 0) {
    console.log('\n  Failed assertions:');
    _failures.forEach(f => console.log(`    • ${f}`));
  }

  console.log('═'.repeat(60) + '\n');

  if (_failed > 0) {
    process.exitCode = 1;
  }

  return { passed: _passed, failed: _failed, failures: _failures };
}

// ── Browser factory ───────────────────────────────────────────────────────────

async function launchBrowser() {
  const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || undefined;

  return puppeteer.launch({
    headless: 'new',
    executablePath,                           // uses system Chromium in Docker
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  });
}

async function newPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  // Suppress console noise from the page itself
  page.on('console', () => {});
  return page;
}

module.exports = {
  assert,
  assertEqual,
  assertGte,
  assertContains,
  assertNotEmpty,
  startSuite,
  endSuite,
  finalReport,
  launchBrowser,
  newPage,
};
