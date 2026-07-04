// Express server — serves static files and handles SPA routing for the news portal.
// All article data is served via JSON API endpoints so the frontend can fetch it.

const express = require('express');
const path = require('path');
const articles = require('./data/articles');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve everything in /public as static assets
app.use(express.static(path.join(__dirname, 'public')));

// ─── JSON API ────────────────────────────────────────────────────────────────

// All articles
app.get('/api/articles', (req, res) => {
  // Return lightweight list — no full content to keep payload small
  const list = articles.map(({ content, ...rest }) => rest);
  res.json(list);
});

// Single article by id
app.get('/api/articles/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const article = articles.find(a => a.id === id);
  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }
  res.json(article);
});

// Search articles (simple server-side filter, also done client-side)
app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  if (!q) {
    return res.json({ query: q, results: [] });
  }
  const results = articles
    .filter(a =>
      a.title.toLowerCase().includes(q) ||
      a.excerpt.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      a.author.toLowerCase().includes(q)
    )
    .map(({ content, ...rest }) => rest);
  res.json({ query: q, results });
});

// ─── SPA Fallback Routes ──────────────────────────────────────────────────────
// These routes map clean URLs to their corresponding HTML shells.
// The JS on each page then fetches data from the API above.

app.get('/articles', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'articles.html'));
});

app.get('/article/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'article.html'));
});

app.get('/search', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'search.html'));
});

// Root redirect → articles list
app.get('/', (req, res) => {
  res.redirect('/articles');
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n  🗞  News Portal running at http://localhost:${PORT}`);
  console.log(`     Articles list : http://localhost:${PORT}/articles`);
  console.log(`     Article detail: http://localhost:${PORT}/article/1`);
  console.log(`     Search        : http://localhost:${PORT}/search?q=climate\n`);
});
