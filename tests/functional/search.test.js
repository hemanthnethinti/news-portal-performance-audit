/**
 * search.test.js — Functional tests for the /search page
 *
 * Verifies:
 *  - /search?q=climate renders results for a known query
 *  - Required data-testid elements: search-results-list, search-query-display, results-count
 *  - search-query-display shows the searched term
 *  - results-count shows a non-zero count for known queries
 *  - Result cards have data-testid attributes
 *  - Empty query / no-results state renders correctly
 *  - Search can be refined from the search page itself
 *  - API response data matches what is displayed
 */

'use strict';

const {
  assert,
  assertGte,
  assertNotEmpty,
  assertContains,
  startSuite,
  endSuite,
} = require('./test-utils');

const APP_URL  = process.env.APP_URL || 'http://localhost:3000';

async function run(browser) {
  startSuite('Search Results Page — /search');

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  // ── 1. Search for a term known to match articles ─────────────────────────────
  const QUERY = 'climate';
  const SEARCH_URL = `${APP_URL}/search?q=${encodeURIComponent(QUERY)}`;

  try {
    await page.goto(SEARCH_URL, { waitUntil: 'networkidle0', timeout: 30000 });
    assert(`/search?q=${QUERY} loads without error`, true);
  } catch (err) {
    assert(`/search?q=${QUERY} loads without error`, false, err.message);
    await page.close();
    return;
  }

  // Wait for JS to populate results
  try {
    await page.waitForFunction(
      () => {
        const countEl = document.getElementById('results-count');
        return countEl && countEl.textContent.trim() !== '' && countEl.textContent !== '0 results';
      },
      { timeout: 15000 }
    );
    assert('Search results populated by JS', true);
  } catch {
    assert('Search results populated by JS', false, 'Timeout waiting for results');
    await page.close();
    return;
  }

  // ── 2. Required data-testid elements ────────────────────────────────────────
  const requiredIds = ['search-results-list', 'search-query-display', 'results-count'];

  for (const id of requiredIds) {
    const exists = await page.$(`[data-testid="${id}"]`) !== null;
    assert(`data-testid="${id}" exists`, exists);
  }

  // ── 3. Query display shows the searched term ─────────────────────────────────
  const displayedQuery = await page.$eval(
    '[data-testid="search-query-display"]',
    el => el.textContent.trim().toLowerCase()
  );
  assertContains(
    `search-query-display contains "${QUERY}"`,
    displayedQuery,
    QUERY.toLowerCase()
  );

  // ── 4. Results count is accurate ────────────────────────────────────────────
  const countText = await page.$eval(
    '[data-testid="results-count"]',
    el => el.textContent.trim()
  );
  assertNotEmpty('results-count has content', countText);

  // Count should contain a number
  const countNumber = parseInt(countText, 10);
  assert(`results-count contains a number (got "${countText}")`, !isNaN(countNumber));
  assertGte(`results-count shows at least 1 result for "${QUERY}"`, countNumber, 1);

  // ── 5. Result cards in search-results-list ───────────────────────────────────
  const resultCards = await page.$$eval(
    '[data-testid="search-results-list"] [data-testid^="article-card-"]',
    els => els.length
  );
  assertGte(`search-results-list contains ${resultCards} article card(s)`, resultCards, 1);

  // Verify count matches rendered cards
  assert(
    `Rendered card count (${resultCards}) matches results-count (${countNumber})`,
    resultCards === countNumber
  );

  // ── 6. Result cards have data-testid attributes ──────────────────────────────
  const firstCardId = await page.$eval(
    '[data-testid="search-results-list"] [data-testid^="article-card-"]',
    el => el.getAttribute('data-testid').replace('article-card-', '')
  );

  const titleExists   = await page.$(`[data-testid="article-title-${firstCardId}"]`) !== null;
  const excerptExists = await page.$(`[data-testid="article-excerpt-${firstCardId}"]`) !== null;
  const linkExists    = await page.$(`[data-testid="article-link-${firstCardId}"]`) !== null;

  assert(`First result card has article-title-${firstCardId}`, titleExists);
  assert(`First result card has article-excerpt-${firstCardId}`, excerptExists);
  assert(`First result card has article-link-${firstCardId}`, linkExists);

  // ── 7. Zero-results state for an obscure query ───────────────────────────────
  const EMPTY_QUERY = 'xyznosucharticle99999';
  await page.goto(
    `${APP_URL}/search?q=${encodeURIComponent(EMPTY_QUERY)}`,
    { waitUntil: 'networkidle0', timeout: 20000 }
  );

  // Wait for results-count to update
  try {
    await page.waitForFunction(
      () => {
        const el = document.getElementById('results-count');
        return el && el.textContent.trim() !== '';
      },
      { timeout: 10000 }
    );
  } catch { /* ignore */ }

  const emptyCountText = await page.$eval(
    '[data-testid="results-count"]',
    el => el.textContent.trim()
  );
  assert(
    `Zero results state shows "0 results" for nonsense query (got "${emptyCountText}")`,
    emptyCountText.startsWith('0')
  );

  // No-results element should be visible
  const noResultsVisible = await page.$eval(
    '#no-results',
    el => !el.hidden
  ).catch(() => false);
  assert('No-results UI element is shown for empty results', noResultsVisible);

  // ── 8. Refine search form on the search page ─────────────────────────────────
  await page.goto(SEARCH_URL, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('#search-input-refine', { timeout: 5000 }).catch(() => {});

  const refineInputExists = await page.$('#search-input-refine') !== null;
  assert('Refine search input exists on /search page', refineInputExists);

  if (refineInputExists) {
    await page.$eval('#search-input-refine', el => (el.value = ''));
    await page.type('#search-input-refine', 'quantum');
    await page.keyboard.press('Enter');

    try {
      await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 });
      const url = page.url();
      assert(
        'Refining search navigates to new /search URL',
        url.includes('/search') && url.includes('quantum')
      );
    } catch {
      assert('Refining search navigates to new /search URL', false, 'Navigation timeout');
    }
  }

  // ── 9. API consistency check ──────────────────────────────────────────────────
  // Verify the count on the page matches what the API returns
  const apiData = await page.evaluate(async (query, base) => {
    const res = await fetch(`${base}/api/search?q=${encodeURIComponent(query)}`);
    const json = await res.json();
    return json.results.length;
  }, 'climate', APP_URL);

  // navigate to climate search for final assertion
  await page.goto(SEARCH_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForFunction(
    () => {
      const el = document.getElementById('results-count');
      return el && el.textContent.includes(String(arguments[0]));
    },
    { timeout: 10000 },
    apiData
  ).catch(() => {});

  const finalCount = parseInt(
    await page.$eval('[data-testid="results-count"]', el => el.textContent).catch(() => '0'),
    10
  );
  assert(
    `UI results count (${finalCount}) matches API count (${apiData}) for "climate"`,
    finalCount === apiData
  );

  endSuite();
  await page.close();
}

module.exports = { run };
