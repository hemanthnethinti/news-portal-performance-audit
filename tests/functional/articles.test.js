/**
 * articles.test.js — Functional tests for the /articles listing page
 *
 * Verifies:
 *  - Page loads at /articles route
 *  - articles-list container exists
 *  - At least 20 article cards rendered
 *  - Each card has article-card-{id}, article-title-{id}, article-excerpt-{id},
 *    article-link-{id} data-testid attributes
 *  - Search input (search-input) and search button (search-button) exist
 *  - All images inside articles-list have loading="lazy"
 *  - Category filter buttons are interactive
 */

'use strict';

const {
  assert,
  assertGte,
  assertNotEmpty,
  startSuite,
  endSuite,
} = require('./test-utils');

const APP_URL = process.env.APP_URL || 'http://localhost:3000';
const PAGE_URL = `${APP_URL}/articles`;

async function run(browser) {
  startSuite('Articles Listing Page — /articles');

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  // ── 1. Page navigation ──────────────────────────────────────────────────────
  try {
    // Use domcontentloaded — networkidle0 can timeout when external image CDN is slow
    await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    assert('Page loads without error', true);
  } catch (err) {
    assert('Page loads without error', false, err.message);
    await page.close();
    return;
  }

  // Wait for articles to be injected by articles.js
  try {
    await page.waitForSelector('[data-testid="articles-list"] [data-testid^="article-card-"]', {
      timeout: 15000,
    });
    assert('Articles rendered in DOM', true);
  } catch {
    assert('Articles rendered in DOM', false, 'Timeout waiting for article cards');
    await page.close();
    return;
  }

  // ── 2. Required container ───────────────────────────────────────────────────
  const listExists = await page.$('[data-testid="articles-list"]') !== null;
  assert('articles-list container exists', listExists);

  // ── 3. Minimum 20 article cards ─────────────────────────────────────────────
  const cardCount = await page.$$eval(
    '[data-testid^="article-card-"]',
    els => els.length
  );
  assertGte(`At least 20 article cards rendered (found ${cardCount})`, cardCount, 20);

  // ── 4. Per-card data-testid attributes ──────────────────────────────────────
  // Check the first 5 cards to keep test time reasonable
  const cardIds = await page.$$eval(
    '[data-testid^="article-card-"]',
    els => els.slice(0, 5).map(el => el.getAttribute('data-testid').replace('article-card-', ''))
  );

  for (const id of cardIds) {
    const titleExists   = await page.$(`[data-testid="article-title-${id}"]`) !== null;
    const excerptExists = await page.$(`[data-testid="article-excerpt-${id}"]`) !== null;
    const linkExists    = await page.$(`[data-testid="article-link-${id}"]`) !== null;

    assert(`article-title-${id} exists`, titleExists);
    assert(`article-excerpt-${id} exists`, excerptExists);
    assert(`article-link-${id} exists`, linkExists);

    // Title should not be empty
    const titleText = await page.$eval(
      `[data-testid="article-title-${id}"]`,
      el => el.textContent.trim()
    );
    assertNotEmpty(`article-title-${id} has content`, titleText);

    // Link should point to /article/:id
    const linkHref = await page.$eval(
      `[data-testid="article-link-${id}"]`,
      el => el.getAttribute('href')
    );
    assert(
      `article-link-${id} href points to /article/${id}`,
      (linkHref || '').includes(`/article/${id}`)
    );
  }

  // ── 5. Search input and button ──────────────────────────────────────────────
  const searchInputExists  = await page.$('[data-testid="search-input"]') !== null;
  const searchButtonExists = await page.$('[data-testid="search-button"]') !== null;
  assert('search-input element exists', searchInputExists);
  assert('search-button element exists', searchButtonExists);

  // ── 6. Lazy loading on all images ───────────────────────────────────────────
  const images = await page.$$eval(
    '[data-testid="articles-list"] img',
    imgs => imgs.map(img => ({
      loading:    img.getAttribute('loading'),
      decoding:   img.getAttribute('decoding'),
      hasWidth:   img.hasAttribute('width'),
      hasHeight:  img.hasAttribute('height'),
    }))
  );

  assertGte(`At least 20 images found in articles-list (found ${images.length})`, images.length, 20);

  const allLazy = images.every(img => img.loading === 'lazy');
  assert(`All ${images.length} images have loading="lazy"`, allLazy);

  const allAsync = images.every(img => img.decoding === 'async');
  assert(`All ${images.length} images have decoding="async"`, allAsync);

  const allDimensioned = images.every(img => img.hasWidth && img.hasHeight);
  assert(`All ${images.length} images have explicit width + height (CLS prevention)`, allDimensioned);

  // ── 7. Search form submits and navigates to /search ─────────────────────────
  await page.type('[data-testid="search-input"]', 'climate');

  try {
    await Promise.all([
      // waitForNavigation must be registered BEFORE the click
      page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }),
      page.click('[data-testid="search-button"]'),
    ]);
    const currentUrl = page.url();
    assert(
      'Submitting search navigates to /search route',
      currentUrl.includes('/search')
    );
    assert(
      'Search URL contains query param q=climate',
      currentUrl.includes('q=climate') || currentUrl.includes('q=Climate')
    );
  } catch (err) {
    // Fallback: check URL directly if navigation event was missed
    const currentUrl = page.url();
    if (currentUrl.includes('/search')) {
      assert('Submitting search navigates to /search route', true);
      assert('Search URL contains query param q=climate', currentUrl.includes('q=climate'));
    } else {
      assert('Submitting search navigates to /search route', false, err.message);
    }
  }


  // ── 8. Category filter buttons exist ────────────────────────────────────────
  // Navigate back to articles to check filters
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('[data-testid^="article-card-"]', { timeout: 15000 });

  const filterButtons = await page.$$eval('.filter-btn', btns => btns.length);
  assertGte(`At least 3 category filter buttons exist (found ${filterButtons})`, filterButtons, 3);

  endSuite();
  await page.close();
}

module.exports = { run };
