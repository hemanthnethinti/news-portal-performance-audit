/**
 * search.js — Search results page
 *
 * Reads the ?q= query param from the URL, calls the search API, and renders
 * all required data-testid elements (search-results-list, search-query-display,
 * results-count).  Also handles the refine-search form on this page.
 */

(function () {
  'use strict';

  // ── Helpers ───────────────────────────────────────────────────

  function getQueryParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name) || '';
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // ── DOM refs ──────────────────────────────────────────────────
  const queryDisplayEl  = document.getElementById('search-query-display');
  const resultsCountEl  = document.getElementById('results-count');
  const resultsTimingEl = document.getElementById('results-timing');
  const resultsList     = document.getElementById('search-results-list');
  const noResultsEl     = document.getElementById('no-results');
  const refineForm      = document.getElementById('search-form');
  const refineInput     = document.getElementById('search-input-refine');

  const query = getQueryParam('q');

  // ── Render the searched query ─────────────────────────────────

  if (queryDisplayEl) {
    queryDisplayEl.textContent = query;
    document.title = `"${query}" — Search — NexusNews`;
  }

  if (refineInput) refineInput.value = query;

  // ── Build a result card ───────────────────────────────────────

  function buildCard(article, index) {
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('data-testid', `article-card-${article.id}`);
    card.style.animationDelay = `${index * 0.05}s`;

    card.innerHTML = `
      <div class="card__img-wrap">
        <img
          class="card__img"
          src="${article.image}"
          alt="${article.title}"
          loading="lazy"
          width="800"
          height="450"
          decoding="async"
        />
        <span class="card__category">${article.category}</span>
      </div>
      <div class="card__body">
        <h2
          class="card__title"
          data-testid="article-title-${article.id}"
        >${article.title}</h2>
        <p
          class="card__excerpt"
          data-testid="article-excerpt-${article.id}"
        >${article.excerpt}</p>
        <div class="card__meta">
          <span class="card__author">${article.author}</span>
          <span>${formatDate(article.date)} · ${article.readTime}</span>
        </div>
        <a
          href="/article/${article.id}"
          class="card__read-link"
          data-testid="article-link-${article.id}"
          aria-label="Read full article: ${article.title}"
        >
          Read Article →
        </a>
      </div>
    `;
    return card;
  }

  function renderResults(results) {
    resultsList.innerHTML = '';

    if (results.length === 0) {
      noResultsEl.hidden = false;
      resultsList.setAttribute('aria-label', 'No search results');
      return;
    }

    noResultsEl.hidden = true;
    const frag = document.createDocumentFragment();
    results.forEach((a, i) => frag.appendChild(buildCard(a, i)));
    resultsList.appendChild(frag);
  }

  // ── Fetch & render ────────────────────────────────────────────

  async function runSearch(q) {
    const t0 = Date.now();

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error('Search API error');
      const data = await res.json();

      const elapsed = Date.now() - t0;
      const count   = data.results.length;

      // Update required data-testid elements
      if (resultsCountEl) {
        resultsCountEl.textContent = `${count} result${count !== 1 ? 's' : ''}`;
      }

      if (resultsTimingEl) {
        resultsTimingEl.textContent = `(${elapsed}ms)`;
      }

      renderResults(data.results);

    } catch (err) {
      console.error('Search error:', err);
      if (resultsCountEl) resultsCountEl.textContent = 'Error';
      resultsList.innerHTML = '<p style="color:var(--clr-text-muted); padding:40px 0; text-align:center; grid-column:1/-1;">Search failed. Please try again.</p>';
    }
  }

  // ── Refine search ─────────────────────────────────────────────

  if (refineForm) {
    refineForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const newQuery = (refineInput && refineInput.value.trim()) || '';
      if (!newQuery) return;
      window.location.href = `/search?q=${encodeURIComponent(newQuery)}`;
    });
  }

  // ── Init ──────────────────────────────────────────────────────

  if (query) {
    runSearch(query);
  } else {
    // No query provided — show empty state
    if (resultsCountEl) resultsCountEl.textContent = '0 results';
    noResultsEl.hidden = false;
  }

}());
