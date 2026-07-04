/**
 * articles.js — Articles listing page
 *
 * Fetches article metadata from the API, renders article cards with all
 * required data-testid attributes, and wires up search + category filtering.
 */

(function () {
  'use strict';

  // ── DOM refs ──────────────────────────────────────────────────
  const grid        = document.getElementById('articles-list');
  const searchForm  = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const countEl     = document.getElementById('article-count');
  const filterRow   = document.getElementById('filter-row');

  let allArticles = [];

  // ── Helpers ───────────────────────────────────────────────────

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  /**
   * Build a single article card element.
   * All data-testid attributes required by the spec are set here.
   */
  function buildCard(article, index) {
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('data-testid', `article-card-${article.id}`);
    card.setAttribute('data-category', article.category);
    // Stagger the fade-in animation
    card.style.animationDelay = `${index * 0.04}s`;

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

  function renderCards(articles) {
    grid.innerHTML = '';

    if (articles.length === 0) {
      grid.innerHTML = '<p style="color:var(--clr-text-muted); padding: 40px 0; grid-column:1/-1; text-align:center;">No articles match this filter.</p>';
      return;
    }

    const fragment = document.createDocumentFragment();
    articles.forEach((article, i) => {
      fragment.appendChild(buildCard(article, i));
    });
    grid.appendChild(fragment);
  }

  // ── Category filtering ────────────────────────────────────────

  function filterByCategory(category) {
    if (category === 'all') return allArticles;
    return allArticles.filter(a => a.category === category);
  }

  filterRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;

    filterRow.querySelectorAll('.filter-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');

    renderCards(filterByCategory(btn.dataset.category));
  });

  // ── Search ────────────────────────────────────────────────────

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (!query) return;
    // Navigate to search page, passing query as URL param
    window.location.href = `/search?q=${encodeURIComponent(query)}`;
  });

  // ── Fetch & init ──────────────────────────────────────────────

  async function init() {
    try {
      const res = await fetch('/api/articles');
      if (!res.ok) throw new Error('Failed to fetch articles');
      allArticles = await res.json();

      if (countEl) countEl.textContent = allArticles.length;
      renderCards(allArticles);
    } catch (err) {
      console.error('Error loading articles:', err);
      grid.innerHTML = '<p style="color:var(--clr-text-muted); padding:40px 0; grid-column:1/-1; text-align:center;">Failed to load articles. Please refresh the page.</p>';
    }
  }

  init();

}());
