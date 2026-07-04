/**
 * lighthouse-articles.test.js
 *
 * Launches a headless Chromium browser via Puppeteer, navigates to the
 * /articles page, and runs a full Lighthouse audit. The JSON report is
 * saved to /performance-reports/articles-lighthouse.json.
 *
 * Performance budget thresholds (verified against the saved report):
 *   - Performance score   >= 85
 *   - Accessibility score >= 90
 *   - FCP                 <= 2000ms
 *   - LCP                 <= 2500ms
 *   - CLS                 <= 0.1
 *   - TBT                 <= 300ms
 */

'use strict';

const puppeteer  = require('puppeteer');
// Lighthouse v10+ is ESM-only; use the CJS compatibility entry point
const lighthouse = require('lighthouse/core/index.cjs');
const fs         = require('fs');
const path       = require('path');

// ── Config ────────────────────────────────────────────────────────────────────

const APP_URL     = process.env.APP_URL || 'http://localhost:3000';
const PAGE_URL    = `${APP_URL}/articles`;
const REPORT_DIR  = path.resolve(__dirname, '../../performance-reports');
const REPORT_FILE = path.join(REPORT_DIR, 'articles-lighthouse.json');

// Thresholds — must match the spec
const BUDGET = {
  performance:   0.85,   // Lighthouse score 0–1
  accessibility: 0.90,
  fcp:           2000,   // ms
  lcp:           2500,   // ms
  cls:           0.1,
  tbt:           300,    // ms
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function pass(label) { console.log(`  ✅  PASS  ${label}`); }
function fail(label) { console.log(`  ❌  FAIL  ${label}`); process.exitCode = 1; }

function check(label, actual, threshold, lte = true) {
  const ok = lte ? actual <= threshold : actual >= threshold;
  if (ok) pass(`${label}: ${actual} (threshold ${lte ? '≤' : '≥'} ${threshold})`);
  else    fail(`${label}: ${actual} does NOT meet threshold ${lte ? '≤' : '≥'} ${threshold}`);
}

// ── Main ──────────────────────────────────────────────────────────────────────

(async () => {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  Lighthouse Audit — Articles Listing Page');
  console.log(`  URL: ${PAGE_URL}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  let browser;

  try {
    // 1. Launch headless Chrome via Puppeteer
    browser = await puppeteer.launch({
      headless: 'new',
      // ignoreDefaultArgs removes --enable-automation which can skew Lighthouse metrics
      ignoreDefaultArgs: ['--enable-automation'],
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });

    // 2. Warm the page so Lighthouse audits a live render
    const page = await browser.newPage();
    console.log(`Navigating to ${PAGE_URL} …`);
    await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 60000 });
    console.log('Page loaded. Starting Lighthouse audit…\n');

    // 3. Run Lighthouse on the same Chrome instance
    const { lhr } = await lighthouse(PAGE_URL, {
      port: new URL(browser.wsEndpoint()).port,
      output: 'json',
      logLevel: 'error',
      // Run a balanced desktop-like throttle for lab consistency
      formFactor: 'desktop',
      throttling: {
        rttMs:                  40,
        throughputKbps:         10240,
        cpuSlowdownMultiplier:  1,
      },
      screenEmulation: {
        mobile:    false,
        width:     1350,
        height:    940,
        deviceScaleFactor: 1,
        disabled:  false,
      },
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    });

    // 4. Ensure output directory exists
    if (!fs.existsSync(REPORT_DIR)) {
      fs.mkdirSync(REPORT_DIR, { recursive: true });
    }

    // 5. Save the full JSON report
    fs.writeFileSync(REPORT_FILE, JSON.stringify(lhr, null, 2), 'utf8');
    console.log(`Report saved → ${REPORT_FILE}\n`);

    // 6. Print category scores
    const perf  = lhr.categories.performance.score;
    const a11y  = lhr.categories.accessibility.score;
    const bp    = (lhr.categories['best-practices'] || {}).score || 0;
    const seo   = (lhr.categories.seo || {}).score || 0;

    console.log('Category Scores:');
    console.log(`  Performance   : ${Math.round(perf  * 100)}`);
    console.log(`  Accessibility : ${Math.round(a11y  * 100)}`);
    console.log(`  Best Practices: ${Math.round(bp    * 100)}`);
    console.log(`  SEO           : ${Math.round(seo   * 100)}`);
    console.log('');

    // 7. Core Web Vitals & metric values
    const fcpMs = lhr.audits['first-contentful-paint'].numericValue;
    const lcpMs = lhr.audits['largest-contentful-paint'].numericValue;
    const clsVal= lhr.audits['cumulative-layout-shift'].numericValue;
    const tbtMs = lhr.audits['total-blocking-time'].numericValue;

    console.log('Core Web Vitals:');
    console.log(`  FCP : ${Math.round(fcpMs)} ms`);
    console.log(`  LCP : ${Math.round(lcpMs)} ms`);
    console.log(`  CLS : ${clsVal.toFixed(3)}`);
    console.log(`  TBT : ${Math.round(tbtMs)} ms`);
    console.log('');

    // 8. Budget assertions
    console.log('Budget Check:');
    check('Performance score (×100)', Math.round(perf  * 100), BUDGET.performance   * 100, false);
    check('Accessibility score (×100)',Math.round(a11y  * 100), BUDGET.accessibility * 100, false);
    check('FCP (ms)',  Math.round(fcpMs), BUDGET.fcp);
    check('LCP (ms)',  Math.round(lcpMs), BUDGET.lcp);
    check('CLS',       parseFloat(clsVal.toFixed(4)), BUDGET.cls);
    check('TBT (ms)',  Math.round(tbtMs), BUDGET.tbt);

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    if (process.exitCode === 1) {
      console.log('  ⚠️  Some metrics are outside the performance budget.');
    } else {
      console.log('  🎉  All metrics are within the performance budget!');
    }
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  } catch (err) {
    console.error('\nLighthouse audit failed:', err.message);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
  }
})();
