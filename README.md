# ZorphDark (`www.zorphdark.com`)

**Nocturnal literary micro-essay, science fiction, technology, and reflection blog** by Alejandro Cuba Ruiz — written in Spanish (`lang="es"`), spanning **978 published entries** across **19 years (2008–2026)**, **2 static pages**, **31 normalized tags**, and **669 read-only legacy comments**.

Migrated from Blogger to a fast, static, prerendered **AnalogJS + Angular 22 + Nitro v3** application hosted on **Cloudflare Pages** with zero backend, zero database, and zero third-party comment scripts.

---

## Key Features & Editorial Architecture

- **Static-First Blog (SSG)**: All **1,033 routes** are prerendered at build time via Nitro v3 (`preset: 'static'`) into `dist/analog/public/`, including full `<h1>`, prose HTML, comments, and SEO metadata (using Angular Router resolvers).
- **Exact Legacy URL Preservation**: Historical Blogger permalinks (`/YYYY/MM/slug.html` and `/p/slug.html`) are served with **HTTP 200 OK** and **zero trailing-slash redirects**.
- **Hybrid Infinite Scroll + SEO**: The homepage prerenders the latest 12 posts synchronously (CLS = 0) and lazy-loads `/data/page-{n}.json` chunks via `IntersectionObserver` + a manual *"Cargar más"* button.
- **Read-Only Archive Comments**: Legacy Blogger comments are served statically from `public/data/comments/<slug>.json` below each post.
- **Client-Side Static Search**: **Pagefind** indexes the prerendered HTML post-build and loads lazily only when the user opens the `<dialog>` search modal.
- **Technical SEO & Edge Artifacts**:
  - Canonical domain: `https://www.zorphdark.com` (HTTPS everywhere)
  - Physical `dist/analog/public/404.html` (real HTTP 404, no SPA Soft 404)
  - Auto-generated `sitemap.xml`, `rss.xml` (RSS 2.0), and `llms.txt`
  - Cloudflare Pages `public/_headers` (CSP, security headers, cache rules) and `public/_redirects` (301 rules for legacy Blogger feed endpoints)
  - `public/robots.txt` blocking `/search` and `/feeds`
  - GA4 (`G-327630778`) loaded asynchronously; zero `UA-6630811-1`, zero jQuery, zero `blogspot.com` / `?m=1` residues
- **Visual Identity**: Documented in [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — deep slate-navy canvas, single-column `38rem` reading lane, botanical sage accent, `Instrument Serif` + `Hanken Grotesk` + `JetBrains Mono`. All color tokens live exclusively in `src/styles/tokens.css`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Meta-framework | AnalogJS **v3.2.1** (`@analogjs/platform`, `@analogjs/vite-plugin-angular`, `@analogjs/vitest-angular`) |
| UI Framework | Angular **22.3.4** (standalone, `OnPush`, Signals, native `@if`/`@for`, Router View Transitions) |
| Server / SSG Engine | Nitro **v3** (`nitro/vite`, `preset: 'static'`) |
| Build & Styling | Vite **8.4.6**, Tailwind CSS **v4**, TypeScript **6.0.3** (strict mode) |
| Search | Pagefind **1.6.x** (post-build static index) |
| Testing & Quality | Vitest **5.1.2**, Playwright + `@axe-core/playwright`, bundle budgets, Lighthouse CI |
| Package Manager | `pnpm` (with supply-chain controls in `pnpm-workspace.yaml`) |
| Hosting / CDN | Cloudflare Pages |

> Note: The one-time Python Blogger XML migration pipeline (`scripts/migrate_blogger.py`, `data/blog-export.xml`, `data/migration-manifest.json`) was intentionally removed after PR #2 merged and remains permanently available in Git history if ever needed.

---

## Project Structure

```text
src/
  app/
    data/         # Typed models (.model.ts), slug-utils, ContentStore, feed generators, generated-index.json
    layout/       # SeoMeta, Header, Footer, SearchDialog, BrandMark
    ui/           # Presentation primitives (ArticleCard, ArticleHeader, CommentsSection)
    pages/        # Route components (HomePage, PostPage, StaticPage, YearPage, TagPage, ArchivePage, NotFoundPage)
  content/        # Migrated Markdown archives (978 posts + 2 static pages)
  styles/         # tokens.css (single source of truth for colors/fonts) + global.css
public/
  _headers        # Cloudflare Pages CSP, security & cache headers
  _redirects      # Legacy Blogger RSS/Atom 301 redirects
  robots.txt      # Crawler rules + sitemap pointer
  data/           # Prebuilt paginated feed chunks (page-N.json), post/page JSON, and legacy comments
  images/         # Hero WebP backdrops, default OG image, and localized post images
scripts/
  postbuild.mjs            # Flattens .html routes, emits 404.html, generates sitemap/rss/llms, runs Pagefind, scans residues
  serve-dist.mjs           # Local static preview server mimicking Cloudflare Pages routing & 404s
  check-bundle-budget.mjs  # Enforces JS, CSS, JSON chunk, and hero image size budgets
e2e/              # Playwright E2E user journeys + @axe-core/playwright accessibility & CWV checks
```

---

## Routes

| Route | Description |
| :--- | :--- |
| `/` | Homepage with 12 prerendered latest posts + Infinite Scroll |
| `/YYYY/MM/:slug.html` | Blog post (exact Blogger permalink, HTTP 200 OK) |
| `/p/:slug.html` | Static pages (`/p/publicaciones.html`, `/p/me.html`) |
| `/YYYY/` | Year index (2008–2026) with prev/next year navigation |
| `/etiqueta/:tag/` | NFD-normalized tag archive (e.g. `/etiqueta/ciencia-ficcion/`) |
| `/archivo/` | Complete archive listing all years and tags |
| `/404.html` | Real physical 404 page |

---

## Commands

```bash
pnpm dev                   # Start local Vite dev server
pnpm build                 # Build SSG (dist/analog/public), emit 404.html/sitemap/rss/llms, run Pagefind & residue scan
pnpm preview               # Serve dist/analog/public locally with exact .html & 404 behavior
pnpm test                  # Run Vitest unit tests
pnpm run budget            # Enforce JS/CSS/JSON/image bundle budgets
pnpm exec playwright test  # Run E2E + axe-core checks against local production build
pnpm audit --audit-level=high  # Verify zero high/critical vulnerabilities
```

---

## Cloudflare Pages Deployment

- **Build command**: `pnpm build`
- **Build output directory**: `dist/analog/public`
- **Environment variables**: `NODE_VERSION=22`, `PNPM_VERSION=10`
- **Custom domain**: `www.zorphdark.com` (configure a Cloudflare Redirect Rule for apex `zorphdark.com` → `https://www.zorphdark.com` 301 and enable **Always Use HTTPS**).
- After DNS cutover, resubmit `https://www.zorphdark.com/sitemap.xml` in Google Search Console and turn off search engine visibility on the legacy `zorphdark.blogspot.com` property.

---

## Documentation

- [AGENTS.md](AGENTS.md) — Project-specific conventions, blog context, and engineering protocols for contributors and AI agents
- [AGENTS.core.md](AGENTS.core.md) — Central core engineering protocols
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — Typography, color tokens, layout rhythm, and voice guidelines
- [CONTRIBUTING.md](CONTRIBUTING.md) & [SECURITY.md](SECURITY.md) — Contribution workflow and security reporting
