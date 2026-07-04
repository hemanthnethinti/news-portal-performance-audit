# Architecture — NexusNews Performance Audit Portal

This document describes the technical decisions, component structure, data flow, and performance strategy for the NexusNews portal.

---

## High-Level Architecture

```
┌───────────────────────────────────────────────────────┐
│                      Browser                          │
│                                                       │
│   /articles     /article/:id     /search?q=…          │
│       ↓               ↓               ↓               │
│  articles.html   article.html    search.html           │
│  articles.js     article.js      search.js             │
│       │               │               │               │
│       └───────────────┴───────────────┘               │
│                       │  fetch()                      │
└───────────────────────┼───────────────────────────────┘
                        │ HTTP (JSON)
┌───────────────────────▼───────────────────────────────┐
│                   Express Server                      │
│                   (server.js)                         │
│                                                       │
│   GET /api/articles          → list (no content)      │
│   GET /api/articles/:id      → single article         │
│   GET /api/search?q=…        → filtered list          │
│                                                       │
│   Static: /css, /js served from /public               │
│   SPA fallback routes → HTML shells                   │
└───────────────────────┬───────────────────────────────┘
                        │ require()
┌───────────────────────▼───────────────────────────────┐
│               data/articles.js                        │
│           (in-memory mock dataset)                    │
│           22 articles · 500+ words each               │
└───────────────────────────────────────────────────────┘
```

---

## Directory Responsibilities

### `server.js`
The only server process. Responsibilities:
- Serve the `public/` directory as static assets
- Expose three JSON API endpoints (`/api/articles`, `/api/articles/:id`, `/api/search`)
- Map clean URL paths (`/articles`, `/article/:id`, `/search`) to their HTML shells, enabling full in-browser routing

### `data/articles.js`
A CommonJS module that exports an array of 22 article objects. This is the single source of truth for all content. Fields:

```js
{
  id:        Number,    // unique identifier
  title:     String,
  author:    String,
  date:      String,    // ISO date "YYYY-MM-DD"
  category:  String,    // one of: World, Technology, Finance, Science, Health, …
  excerpt:   String,    // 1–2 sentence summary
  image:     String,    // picsum.photos URL
  readTime:  String,    // "N min read"
  content:   String,    // 500+ words, double-newline paragraph separators
}
```

### `public/`
Pure static assets — no build step required.

```
public/
├── articles.html     SPA shell for /articles
├── article.html      SPA shell for /article/:id
├── search.html       SPA shell for /search
├── css/
│   └── styles.css    Global stylesheet
└── js/
    ├── articles.js   Page controller for articles list
    ├── article.js    Page controller for article detail
    └── search.js     Page controller for search results
```

### `tests/performance/`
Two standalone Node scripts, each runnable independently:

| File | Audits |
|---|---|
| `lighthouse-articles.test.js` | `/articles` — full budget: perf, a11y, FCP, LCP, CLS, TBT |
| `lighthouse-detail.test.js` | `/article/1` — score budget: perf ≥ 85, a11y ≥ 90 |

---

## Page Architecture (SPA Pattern)

Each page follows the same three-layer pattern:

```
HTML Shell             JS Controller          Express API
────────────           ─────────────          ────────────
- Semantic markup      - fetch() on load      - Returns JSON
- data-testid hooks    - Populate DOM         - Strips heavy fields
- Skeleton loaders     - Handle events        - Filters in O(n)
- defer script tag     - Manage state
```

The HTML shell is delivered instantly — search engines and test tools see a complete, semantic DOM structure. The JS controller populates dynamic data asynchronously.

---

## Data Flow: Articles List Page

```
1. Browser requests GET /articles
2. Express returns articles.html (instant)
3. Browser parses HTML, shows skeleton loaders
4. articles.js (deferred) runs:
     a. fetch('/api/articles')          → lightweight list (no content field)
     b. Renders article cards into DOM  → all data-testid attributes set
     c. Wires up category filter buttons
     d. Wires up search form submit → navigates to /search?q=…
```

## Data Flow: Article Detail Page

```
1. Browser requests GET /article/3
2. Express returns article.html (instant, back-link pre-rendered)
3. article.js runs:
     a. Reads ID from window.location.pathname
     b. fetch('/api/articles/3')        → full article including content
     c. Populates all required data-testid elements
     d. fetch('/api/articles')          → loads sidebar with 4 related items
```

## Data Flow: Search Page

```
1. User types query on /articles, clicks Search
2. Browser navigates to /search?q=<query>
3. Express returns search.html
4. search.js runs:
     a. Reads q= from URLSearchParams
     b. Displays query in search-query-display element
     c. fetch('/api/search?q=<query>')  → server filters articles
     d. Renders result cards + updates results-count
```

---

## Performance Architecture

### Why no framework?

A framework like React or Vue adds a runtime bundle (40–100 KB gzipped minimum) that must be parsed and executed before the page becomes interactive. For a content-heavy site audited by Lighthouse, this directly increases **Total Blocking Time** and delays **First Contentful Paint**.

Vanilla JS with `defer` attributes and small focused modules achieves near-zero TBT and sub-1s FCP on the desktop profile used in the Lighthouse audits.

### Image loading strategy

```
loading="lazy"    — browser defers offscreen images until near the viewport
decoding="async"  — image decoding doesn't block the main thread
width + height    — explicit dimensions prevent layout shifts (CLS = 0)
```

All images inside `articles-list` use `loading="lazy"` as required by the spec.

### Font loading strategy

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=…" />
```

`preconnect` establishes the TCP/TLS connection to Google Fonts before the browser encounters the stylesheet `<link>`, reducing font load time by ~100ms.

### Script loading

All JS files are loaded with `defer`:

```html
<script src="/js/articles.js" defer></script>
```

`defer` means: download in parallel with HTML parsing, execute only after the DOM is fully parsed. This eliminates any render-blocking JavaScript.

### API payload size

The `/api/articles` list endpoint strips the `content` field (which can be 3–5 KB per article). The list of 22 articles without content is around 8 KB vs. ~80 KB with full content. This reduces Time to First Byte and initial JavaScript processing time.

---

## Accessibility Architecture

- Semantic HTML5 elements (`<nav>`, `<main>`, `<article>`, `<aside>`, `<header>`, `<footer>`)
- `role` and `aria-label` attributes on interactive regions
- `aria-live="polite"` on dynamic content containers so screen readers announce updates
- `role="search"` on search `<form>` elements
- `<label>` elements associated with every `<input>`
- Hidden decorative elements marked `aria-hidden="true"`
- Visible focus styles inherited from browser defaults (not removed)
- Color contrast: amber (`#f5a623`) on dark background (`#0b0e17`) passes WCAG AA

---

## Lighthouse Test Architecture

```
lighthouse-articles.test.js
         │
         ├── puppeteer.launch({ headless: true })
         │         └── Open headless Chrome
         │
         ├── page.goto(PAGE_URL, { waitUntil: 'networkidle0' })
         │         └── Ensure page is fully loaded
         │
         ├── lighthouse(PAGE_URL, { port: wsPort, output: 'json' })
         │         └── Audit on the same Chrome instance
         │
         ├── fs.writeFileSync(REPORT_FILE, JSON.stringify(lhr))
         │         └── Save full LHR to /performance-reports/
         │
         └── Budget assertions
                   ├── categories.performance.score >= 0.85
                   ├── categories.accessibility.score >= 0.90
                   ├── audits['first-contentful-paint'].numericValue <= 2000
                   ├── audits['largest-contentful-paint'].numericValue <= 2500
                   ├── audits['cumulative-layout-shift'].numericValue <= 0.1
                   └── audits['total-blocking-time'].numericValue <= 300
```

The detail test additionally waits for `article-title` to be populated by JavaScript before running Lighthouse, ensuring the audit reflects the fully hydrated DOM rather than the loading skeleton.

---

## Design System

| Token | Value | Purpose |
|---|---|---|
| `--clr-bg-base` | `#0b0e17` | Page background |
| `--clr-bg-card` | `#151929` | Card surfaces |
| `--clr-accent` | `#f5a623` | CTA, active states, highlights |
| `--clr-text-primary` | `#e8eaf0` | Body text |
| `--clr-text-secondary` | `#9499b0` | Supporting text |
| `--transition` | `0.22s cubic-bezier(0.4,0,0.2,1)` | All hover/focus transitions |
| `--radius-lg` | `20px` | Card border radius |

The design follows a dark glassmorphism aesthetic with a warm amber accent system, using Inter for body text and Playfair Display for headings.
