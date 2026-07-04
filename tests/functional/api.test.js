/**
 * api.test.js — Functional tests for the JSON API endpoints
 *
 * Verifies the Express API contracts independently of the UI, using
 * Node's built-in fetch (Node 18+). This makes these tests very fast
 * and framework-free.
 *
 * Endpoints tested:
 *  GET /api/articles       — list of all articles (no content field)
 *  GET /api/articles/:id   — single article with full content
 *  GET /api/search?q=      — search results
 */

'use strict';

const { assert, assertGte, assertNotEmpty, startSuite, endSuite } = require('./test-utils');

const APP_URL = process.env.APP_URL || 'http://localhost:3000';

// Node 18+ ships with built-in fetch; fall back gracefully
const fetcher = typeof fetch !== 'undefined'
  ? fetch
  : (...args) => import('node-fetch').then(m => m.default(...args));

async function get(path) {
  const res = await fetcher(`${APP_URL}${path}`);
  return { status: res.status, body: await res.json() };
}

async function run() {
  startSuite('JSON API Endpoints');

  // ── GET /api/articles ────────────────────────────────────────────────────────
  {
    const { status, body } = await get('/api/articles');

    assert('GET /api/articles returns 200', status === 200);
    assert('Response is an array', Array.isArray(body));
    assertGte(`At least 20 articles returned (got ${body.length})`, body.length, 20);

    if (body.length > 0) {
      const first = body[0];
      assert('Each article has id', typeof first.id === 'number');
      assertNotEmpty('Each article has title', first.title);
      assertNotEmpty('Each article has author', first.author);
      assertNotEmpty('Each article has date', first.date);
      assertNotEmpty('Each article has category', first.category);
      assertNotEmpty('Each article has excerpt', first.excerpt);
      assertNotEmpty('Each article has image', first.image);
      assertNotEmpty('Each article has readTime', first.readTime);
      assert(
        'List endpoint strips content field (lightweight response)',
        first.content === undefined
      );
    }
  }

  // ── GET /api/articles/1 ──────────────────────────────────────────────────────
  {
    const { status, body } = await get('/api/articles/1');

    assert('GET /api/articles/1 returns 200', status === 200);
    assert('Single article has id === 1', body.id === 1);
    assertNotEmpty('Single article has title', body.title);
    assertNotEmpty('Single article has author', body.author);
    assertNotEmpty('Single article has content', body.content);
    assertGte(
      `Article content is 500+ chars (got ${(body.content || '').length})`,
      (body.content || '').length,
      500
    );
  }

  // ── GET /api/articles/99999 (not found) ──────────────────────────────────────
  {
    const { status } = await get('/api/articles/99999');
    assert('GET /api/articles/99999 returns 404', status === 404);
  }

  // ── GET /api/search?q=climate ────────────────────────────────────────────────
  {
    const { status, body } = await get('/api/search?q=climate');

    assert('GET /api/search?q=climate returns 200', status === 200);
    assert('Search response has query field', body.query === 'climate');
    assert('Search response has results array', Array.isArray(body.results));
    assertGte('At least 1 result for "climate"', body.results.length, 1);

    if (body.results.length > 0) {
      assert(
        'Search results do not include content field',
        body.results[0].content === undefined
      );
    }
  }

  // ── GET /api/search?q= (empty query) ────────────────────────────────────────
  {
    const { status, body } = await get('/api/search?q=');
    assert('GET /api/search?q= returns 200', status === 200);
    assert('Empty query returns empty results array', Array.isArray(body.results) && body.results.length === 0);
  }

  // ── GET /api/search?q=technology ────────────────────────────────────────────
  {
    const { status, body } = await get('/api/search?q=technology');
    assert('GET /api/search?q=technology returns 200', status === 200);
    assertGte('At least 1 result for "technology"', body.results.length, 1);
  }

  // ── Static asset routes ──────────────────────────────────────────────────────
  {
    const res = await fetcher(`${APP_URL}/articles`);
    assert('GET /articles returns 200 (HTML page)', res.status === 200);
    const text = await res.text();
    assert('/articles response contains articles-list testid', text.includes('data-testid="articles-list"'));
    assert('/articles response contains search-input testid', text.includes('data-testid="search-input"'));
  }

  {
    const res = await fetcher(`${APP_URL}/article/1`);
    assert('GET /article/1 returns 200 (HTML page)', res.status === 200);
    const text = await res.text();
    assert('/article/1 HTML contains article-title testid', text.includes('data-testid="article-title"'));
    assert('/article/1 HTML contains back-to-articles testid', text.includes('data-testid="back-to-articles"'));
  }

  endSuite();
}

module.exports = { run };
