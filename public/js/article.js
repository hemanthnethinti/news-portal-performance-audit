/**
 * article.js — Article detail page
 *
 * Reads the article ID from the URL path (/article/:id), fetches the full
 * article from the API, and populates all required data-testid elements.
 * Also loads related articles into the sidebar.
 */

(function () {
  'use strict';

  // ── Grab the :id segment from the URL ─────────────────────────
  const pathParts = window.location.pathname.split('/');
  const articleId = parseInt(pathParts[pathParts.length - 1], 10);

  // ── DOM refs (all elements already exist in HTML shell) ───────
  const titleEl    = document.getElementById('article-title');
  const authorEl   = document.getElementById('article-author');
  const dateEl     = document.getElementById('article-date');
  const readTimeEl = document.getElementById('article-read-time');
  const contentEl  = document.getElementById('article-content');
  const imgEl      = document.getElementById('article-featured-image');
  const categoryEl = document.getElementById('article-category');
  const relatedEl  = document.getElementById('related-articles');

  // ── Helpers ───────────────────────────────────────────────────

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }

  function formatDatetime(dateStr) {
    return dateStr; // ISO format for <time datetime="">
  }

  /**
   * Split the plain-text article content into <p> tags.
   * The content field uses double-newlines to separate paragraphs.
   */
  function renderContent(text) {
    const paragraphs = text
      .trim()
      .split(/\n\n+/)
      .map(p => p.trim())
      .filter(Boolean);

    return paragraphs.map(p => `<p>${p}</p>`).join('');
  }

  function getCategoryClass(cat) {
    const safe = (cat || '').replace(/\s+/g, '');
    return `tag tag--${safe}`;
  }

  // ── Render related article item ───────────────────────────────

  function buildRelatedItem(a) {
    const item = document.createElement('a');
    item.href = `/article/${a.id}`;
    item.className = 'related-item';
    item.setAttribute('aria-label', `Read: ${a.title}`);

    item.innerHTML = `
      <img
        class="related-item__img"
        src="${a.image}"
        alt="${a.title}"
        loading="lazy"
        width="68"
        height="50"
        decoding="async"
      />
      <div>
        <div class="related-item__title">${a.title}</div>
        <div class="related-item__cat">${a.category}</div>
      </div>
    `;
    return item;
  }

  // ── Fetch main article ────────────────────────────────────────

  async function loadArticle() {
    if (!articleId || isNaN(articleId)) {
      titleEl.textContent = 'Article not found';
      return;
    }

    try {
      const res = await fetch(`/api/articles/${articleId}`);
      if (!res.ok) throw new Error('Not found');
      const article = await res.json();

      // Update <title> and <meta description> dynamically
      document.title = `${article.title} — NexusNews`;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', article.excerpt);

      // Populate all required data-testid elements
      titleEl.textContent    = article.title;
      authorEl.textContent   = article.author;
      readTimeEl.textContent = article.readTime;

      dateEl.textContent            = formatDate(article.date);
      dateEl.setAttribute('datetime', formatDatetime(article.date));

      categoryEl.className   = getCategoryClass(article.category);
      categoryEl.textContent = article.category;

      imgEl.src = article.image;
      imgEl.alt = `Featured image for: ${article.title}`;

      contentEl.innerHTML = renderContent(article.content);

    } catch (err) {
      console.error('Error loading article:', err);
      titleEl.textContent  = 'Article could not be loaded';
      contentEl.innerHTML  = '<p>Please go back and try another article.</p>';
    }
  }

  // ── Fetch related articles for sidebar ────────────────────────

  async function loadRelated() {
    try {
      const res = await fetch('/api/articles');
      if (!res.ok) return;
      const all = await res.json();

      // Pick up to 4 articles that are NOT the current one
      const related = all
        .filter(a => a.id !== articleId)
        .slice(0, 4);

      if (!relatedEl) return;
      relatedEl.innerHTML = '';
      const frag = document.createDocumentFragment();
      related.forEach(a => frag.appendChild(buildRelatedItem(a)));
      relatedEl.appendChild(frag);

    } catch (err) {
      // Sidebar is non-critical, fail silently
      console.warn('Could not load related articles:', err);
    }
  }

  // ── Init ──────────────────────────────────────────────────────

  Promise.all([loadArticle(), loadRelated()]);

}());
