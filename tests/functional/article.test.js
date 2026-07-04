/**
 * article.test.js — Functional tests for the /article/:id detail page
 *
 * Verifies:
 *  - Page loads at /article/1
 *  - All required data-testid elements are present and non-empty:
 *      article-title, article-author, article-date, article-content,
 *      article-featured-image, back-to-articles
 *  - Featured image has a valid src
 *  - Article content has substantial text (500+ chars)
 *  - back-to-articles link points to /articles
 *  - Dynamic <title> tag is updated with the article title
 *  - Navigating to an invalid ID (/article/9999) handles the error gracefully
 */

'use strict';

const {
  assert,
  assertGte,
  assertNotEmpty,
  assertContains,
} = require('./test-utils');

const { startSuite, endSuite } = require('./test-utils');

const APP_URL  = process.env.APP_URL || 'http://localhost:3000';
const PAGE_URL = `${APP_URL}/article/1`;

async function run(browser) {
  startSuite('Article Detail Page — /article/1');

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  // ── 1. Navigation ────────────────────────────────────────────────────────────
  try {
    await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 30000 });
    assert('Page loads without error', true);
  } catch (err) {
    assert('Page loads without error', false, err.message);
    await page.close();
    return;
  }

  // Wait for JS to populate the article title (replaces "Loading article…")
  try {
    await page.waitForFunction(
      () => {
        const el = document.getElementById('article-title');
        return el && el.textContent.trim() !== '' && el.textContent !== 'Loading article…';
      },
      { timeout: 15000 }
    );
    assert('Article content rendered by JS', true);
  } catch {
    assert('Article content rendered by JS', false, 'Timeout waiting for article title');
    await page.close();
    return;
  }

  // ── 2. Required data-testid elements existence ───────────────────────────────
  const requiredTestIds = [
    'article-title',
    'article-author',
    'article-date',
    'article-content',
    'article-featured-image',
    'back-to-articles',
  ];

  for (const testId of requiredTestIds) {
    const exists = await page.$(`[data-testid="${testId}"]`) !== null;
    assert(`data-testid="${testId}" exists in DOM`, exists);
  }

  // ── 3. Element content checks ────────────────────────────────────────────────
  const title = await page.$eval('[data-testid="article-title"]', el => el.textContent.trim());
  assertNotEmpty('article-title has text content', title);

  const author = await page.$eval('[data-testid="article-author"]', el => el.textContent.trim());
  assertNotEmpty('article-author has text content', author);

  const date = await page.$eval('[data-testid="article-date"]', el => el.textContent.trim());
  assertNotEmpty('article-date has text content', date);

  // ── 4. Article content is substantial (500+ chars) ──────────────────────────
  const contentLength = await page.$eval(
    '[data-testid="article-content"]',
    el => el.textContent.trim().length
  );
  assertGte(
    `Article content has 500+ characters (found ${contentLength})`,
    contentLength,
    500
  );

  // Content should have multiple paragraphs
  const paragraphCount = await page.$$eval(
    '[data-testid="article-content"] p',
    ps => ps.length
  );
  assertGte(
    `Article content has at least 3 paragraphs (found ${paragraphCount})`,
    paragraphCount,
    3
  );

  // ── 5. Featured image ────────────────────────────────────────────────────────
  const imgSrc = await page.$eval(
    '[data-testid="article-featured-image"]',
    img => img.getAttribute('src') || ''
  );
  assertNotEmpty('article-featured-image has a src attribute', imgSrc);
  assert(
    'article-featured-image src is a valid URL',
    imgSrc.startsWith('http')
  );

  const imgAlt = await page.$eval(
    '[data-testid="article-featured-image"]',
    img => img.getAttribute('alt') || ''
  );
  assertNotEmpty('article-featured-image has an alt attribute', imgAlt);

  // ── 6. Back to articles link ─────────────────────────────────────────────────
  const backHref = await page.$eval(
    '[data-testid="back-to-articles"]',
    el => el.getAttribute('href') || ''
  );
  assert(
    'back-to-articles link points to /articles',
    backHref === '/articles' || backHref.includes('/articles')
  );

  // Clicking back should navigate to /articles
  try {
    const [nav] = await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 }),
      page.click('[data-testid="back-to-articles"]'),
    ]);
    assert(
      'Clicking back-to-articles navigates to /articles',
      page.url().includes('/articles')
    );
  } catch {
    assert('Clicking back-to-articles navigates to /articles', false, 'Navigation timeout');
  }

  // ── 7. <title> tag updated dynamically ──────────────────────────────────────
  // Navigate back to detail page to check title
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(
    () => document.title !== 'Article — NexusNews' && document.title.length > 10,
    { timeout: 10000 }
  ).catch(() => {});

  const pageTitle = await page.title();
  assertContains('<title> tag contains "NexusNews"', pageTitle, 'NexusNews');
  assert(
    '<title> tag is not just the default shell title',
    pageTitle !== 'Article — NexusNews'
  );

  // ── 8. Graceful handling of invalid article ID ───────────────────────────────
  await page.goto(`${APP_URL}/article/99999`, { waitUntil: 'networkidle0', timeout: 15000 });
  // Should not crash — page should still render something
  const bodyText = await page.$eval('body', el => el.textContent);
  assert(
    'Invalid article ID does not crash the page',
    bodyText.length > 0
  );

  endSuite();
  await page.close();
}

module.exports = { run };
