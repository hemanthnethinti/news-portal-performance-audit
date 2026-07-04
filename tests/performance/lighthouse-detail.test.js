/**
 * lighthouse-detail.test.js
 *
 * Launches a headless Chromium browser via Puppeteer, navigates to the
 * /article/1 detail page, and runs a full Lighthouse audit. The JSON report
 * is saved to /performance-reports/article-detail-lighthouse.json.
 *
 * Performance budget thresholds:
 *   - Performance score   >= 85
 *   - Accessibility score >= 90
 */

'use strict';

const puppeteer  = require('puppeteer');
// Lighthouse v10+ is ESM-only; use the CJS compatibility entry point
const lighthouse = require('lighthouse/core/index.cjs');
const fs         = require('fs');
const path       = require('path');

// ── Config ────────────────────────────────────────────────────────────────────

const APP_URL     = process.env.APP_URL || 'http://localhost:3000';
const PAGE_URL    = `${APP_URL}/article/1`;
const REPORT_DIR  = path.resolve(__dirname, '../../performance-reports');
const REPORT_FILE = path.join(REPORT_DIR, 'article-detail-lighthouse.json');

const BUDGET = {
  performance:   0.85,
  accessibility: 0.90,
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function pass(label) { console.log(`  ✅  PASS  ${label}`); }
function fail(label) { console.log(`  ❌  FAIL  ${label}`); process.exitCode = 1; }

function checkMin(label, actual, min) {
  if (actual >= min) pass(`${label}: ${actual} (threshold ≥ ${min})`);
  else               fail(`${label}: ${actual} does NOT meet threshold ≥ ${min}`);
}

// ── Main ──────────────────────────────────────────────────────────────────────

(async () => {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  Lighthouse Audit — Article Detail Page');
  console.log(`  URL: ${PAGE_URL}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  let browser;

  try {
    // 1. Launch headless Chrome
    browser = await puppeteer.launch({
      headless: 'new',
      ignoreDefaultArgs: ['--enable-automation'],
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });

    // 2. Warm the page
    const page = await browser.newPage();
    console.log(`Navigating to ${PAGE_URL} …`);
    await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 60000 });

    // Wait for the article title to be populated by JS before auditing
    await page.waitForFunction(
      () => {
        const el = document.getElementById('article-title');
        return el && el.textContent && el.textContent !== 'Loading article…';
      },
      { timeout: 15000 }
    );
    console.log('Page loaded and article content rendered. Starting Lighthouse audit…\n');

    // 3. Lighthouse audit
    const { lhr } = await lighthouse(PAGE_URL, {
      port: new URL(browser.wsEndpoint()).port,
      output: 'json',
      logLevel: 'error',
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

    // 4. Ensure report directory exists
    if (!fs.existsSync(REPORT_DIR)) {
      fs.mkdirSync(REPORT_DIR, { recursive: true });
    }

    // 5. Save JSON report
    fs.writeFileSync(REPORT_FILE, JSON.stringify(lhr, null, 2), 'utf8');
    console.log(`Report saved → ${REPORT_FILE}\n`);

    // 6. Scores
    const perf = lhr.categories.performance.score;
    const a11y = lhr.categories.accessibility.score;
    const bp   = (lhr.categories['best-practices'] || {}).score || 0;
    const seo  = (lhr.categories.seo || {}).score || 0;

    console.log('Category Scores:');
    console.log(`  Performance   : ${Math.round(perf * 100)}`);
    console.log(`  Accessibility : ${Math.round(a11y * 100)}`);
    console.log(`  Best Practices: ${Math.round(bp   * 100)}`);
    console.log(`  SEO           : ${Math.round(seo  * 100)}`);
    console.log('');

    // 7. Web Vitals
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

    // 8. Budget check (detail page only requires scores per spec)
    console.log('Budget Check:');
    checkMin('Performance score (×100)',  Math.round(perf * 100), BUDGET.performance   * 100);
    checkMin('Accessibility score (×100)', Math.round(a11y * 100), BUDGET.accessibility * 100);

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
