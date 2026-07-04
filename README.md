# NexusNews — Performance Audit Portal

A production-quality multi-page news portal built with vanilla HTML/CSS/JS and an Express backend. Includes an automated performance testing suite powered by **Puppeteer** and **Lighthouse** that audits Core Web Vitals and generates JSON reports.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Application Pages](#application-pages)
- [Performance Testing](#performance-testing)
- [Performance Budget](#performance-budget)
- [Optimizations Applied](#optimizations-applied)
- [Environment Variables](#environment-variables)

---

## Overview

NexusNews is a fully functional news portal featuring:

- **Articles listing** — 22 articles displayed as cards with category filtering
- **Article detail** — full-length article view with a related-stories sidebar
- **Search** — real-time query-driven search results page
- **Automated Lighthouse audits** — Puppeteer launches Chrome headlessly, Lighthouse audits each page, and reports are saved as JSON

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Server | Node.js + Express | Minimal, fast static file serving with JSON API routes |
| Frontend | Vanilla HTML/CSS/JS | Zero-bundle overhead → optimal Lighthouse performance scores |
| Fonts | Google Fonts (Inter, Playfair Display) | Loaded with `preconnect` to minimise render-blocking |
| Images | `picsum.photos` + `loading="lazy"` | Eliminates offscreen image cost from initial page load |
| Testing | Puppeteer + Lighthouse | Industry-standard headless auditing per the project spec |

---

## Project Structure

```
news-portal-performance-audit/
├── data/
│   └── articles.js              # In-memory mock dataset (22 articles)
├── public/
│   ├── articles.html            # Articles listing page
│   ├── article.html             # Article detail page shell
│   ├── search.html              # Search results page
│   ├── css/
│   │   └── styles.css           # Global stylesheet (dark glassmorphism theme)
│   └── js/
│       ├── articles.js          # Articles page logic (fetch, render, filter)
│       ├── article.js           # Detail page logic (fetch, render, sidebar)
│       └── search.js            # Search page logic (query param, API, render)
├── tests/
│   └── performance/
│       ├── lighthouse-articles.test.js   # Lighthouse audit for /articles
│       └── lighthouse-detail.test.js     # Lighthouse audit for /article/1
├── performance-reports/                  # Generated after running tests
│   ├── articles-lighthouse.json
│   └── article-detail-lighthouse.json
├── server.js                    # Express server (API + SPA routing)
├── package.json
├── README.md
└── ARCHITECTURE.md
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18  
- **npm** ≥ 9  
- Google Chrome or Chromium (Puppeteer downloads Chromium automatically on install)

### Installation & Run — single command

```bash
npm install && npm start
```

The server will start at **http://localhost:3000** and print the available routes.

> If port 3000 is in use, set `PORT=<number>` before running:
> ```bash
> PORT=4000 npm start
> ```

---

## Application Pages

| Route | Description |
|---|---|
| `http://localhost:3000/articles` | Articles listing with search and category filter |
| `http://localhost:3000/article/:id` | Full article detail (e.g. `/article/1`) |
| `http://localhost:3000/search?q=climate` | Search results for the given query |

Navigating to `/` redirects automatically to `/articles`.

### data-testid Map

#### /articles

| Element | `data-testid` |
|---|---|
| Articles grid container | `articles-list` |
| Search input | `search-input` |
| Search submit button | `search-button` |
| Each article card | `article-card-{id}` |
| Article title in card | `article-title-{id}` |
| Article excerpt in card | `article-excerpt-{id}` |
| Read article link | `article-link-{id}` |

#### /article/:id

| Element | `data-testid` |
|---|---|
| Article title | `article-title` |
| Author name | `article-author` |
| Published date | `article-date` |
| Article body | `article-content` |
| Featured image | `article-featured-image` |
| Back to list link | `back-to-articles` |

#### /search

| Element | `data-testid` |
|---|---|
| Results container | `search-results-list` |
| Searched query display | `search-query-display` |
| Result count | `results-count` |

---

## Performance Testing

### Requirements

The application server **must be running** before executing the tests. Open two terminals:

```bash
# Terminal 1 — start the app
npm start

# Terminal 2 — run all performance audits
npm run test:performance
```

Or set a custom app URL if running on a different port:

```bash
APP_URL=http://localhost:4000 npm run test:performance
```

### What the tests do

1. Launch Chromium in headless mode via Puppeteer  
2. Navigate to the target page and wait for the network to go idle  
3. Run Lighthouse against the same Chrome instance  
4. Save the full Lighthouse Result (LHR) JSON to `/performance-reports/`  
5. Print category scores and Core Web Vitals to stdout  
6. Assert that all metrics meet the performance budget

### Generated reports

| File | Audited page |
|---|---|
| `performance-reports/articles-lighthouse.json` | `/articles` |
| `performance-reports/article-detail-lighthouse.json` | `/article/1` |

---

## Performance Budget

| Metric | Threshold | JSON path |
|---|---|---|
| Performance score | ≥ 85 | `lhr.categories.performance.score × 100` |
| Accessibility score | ≥ 90 | `lhr.categories.accessibility.score × 100` |
| First Contentful Paint | ≤ 2000 ms | `lhr.audits['first-contentful-paint'].numericValue` |
| Largest Contentful Paint | ≤ 2500 ms | `lhr.audits['largest-contentful-paint'].numericValue` |
| Cumulative Layout Shift | ≤ 0.1 | `lhr.audits['cumulative-layout-shift'].numericValue` |
| Total Blocking Time | ≤ 300 ms | `lhr.audits['total-blocking-time'].numericValue` |

---

## Optimizations Applied

### Images
- All `<img>` tags inside `articles-list` use `loading="lazy"` and `decoding="async"`, deferring offscreen images until they enter the viewport.
- Explicit `width` and `height` attributes are set on every image to prevent layout shifts (improves CLS).

### Fonts
- `<link rel="preconnect">` to `fonts.googleapis.com` and `fonts.gstatic.com` eliminates an extra DNS round-trip.
- Only the font weights actually used are requested (`wght@300;400;500;600;700;800`), minimising the download size.

### JavaScript
- All scripts are loaded with `defer` — they never block HTML parsing.
- No framework overhead. Zero KB of runtime library code.
- Lightweight IIFE modules with no global pollution.

### CSS
- Single stylesheet loaded from the `<head>` — avoids FOUC.
- CSS custom properties (variables) keep the stylesheet small and maintainable.
- No unused utility classes.

### Server
- Express serves static assets with default `Cache-Control` headers.
- API responses are minimal: the articles list endpoint strips the `content` field to keep the payload small.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port the Express server listens on |
| `APP_URL` | `http://localhost:3000` | Base URL the Lighthouse tests will audit |

---

## npm Scripts

| Script | Command | Description |
|---|---|---|
| `npm start` | `node server.js` | Start the production server |
| `npm run dev` | `node server.js` | Same as start (dev alias) |
| `npm run test:performance` | `node tests/performance/lighthouse-articles.test.js && node tests/performance/lighthouse-detail.test.js` | Run all Lighthouse audits sequentially |
| `npm run test:all` | `npm run test:performance` | Alias for all tests |
