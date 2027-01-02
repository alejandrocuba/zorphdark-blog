# ZorphDark

Personal Spanish literary blog by Alejandro Cuba Ruiz, published at `https://www.zorphdark.com`.

Static site (SSG) with no backend or database. Built with **AnalogJS**, **Angular** (standalone components and Signals), **Nitro**, **Tailwind CSS**, **Pagefind**, **Vitest**, and **Playwright** with `@axe-core/playwright`.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Homepage (initial prerendered batch + lazy infinite scroll) |
| `/YYYY/MM/:slug.html` | Article (HTTP 200, no trailing-slash redirect) |
| `/p/:slug.html` | Static page |
| `/YYYY/` | Year index |
| `/etiqueta/:tag/` | NFD-normalized tag archive |
| `/archivo/` | Full year & tag index |
| `/404.html` | Physical HTTP 404 page |

## Writing a New Post

Posts live in `src/content/posts/` as Markdown files with minimal YAML frontmatter:

```bash
pnpm new:post "Mi nuevo título"
```

This launches an interactive prompt (title, slug with default placeholder, and tag checkboxes) and creates `src/content/posts/YYYY-MM-DD-slug.md`:

```yaml
---
title: "Mi nuevo título"
slug: mi-nuevo-titulo
date: '2026-12-31T22:55:00.000Z'
description: ''
tags:
  - ideas
format: markdown
---

Escribe aquí el contenido en Markdown.
```

1. Write the body in Markdown (existing HTML posts continue to render as-is).
2. Commit and push to `main` (or open a pull request).

Everything else is computed deterministically on build — no manual counters, `prev`/`next` links, word counts, canonical URLs, or tag slugs need to be edited by hand. Adjacent post navigation is derived automatically from the date-sorted index.

### Updating Existing Posts

A Husky `pre-commit` hook (`scripts/update-post-timestamps.mjs`) automatically updates or inserts `updated: '<UTC ISO>'` in the frontmatter of staged modified posts under `src/content/posts/*.md` (newly added posts are ignored). To skip bumping the timestamp on a typo fix:

```bash
SKIP_POST_UPDATED=1 git commit -m "fix(content): ..."
```

Dates are rendered with semantic HTML5 `<time datetime="...">` elements: publication date in feed cards and post headers, plus `Actualizado el…` in post headers when `updated` is on a strictly later UTC calendar day than `date`. The same `updated` value feeds `article:modified_time` (Open Graph), `dateModified` (JSON-LD), `sitemap.xml` `<lastmod>`, and `rss.xml` `<lastBuildDate>`.

## Sitemap, RSS, and Automation

Running `pnpm build` executes three stages in order:

1. `scripts/build-content.mjs` — compiles `src/content/**/*.md` into compact index metadata and lazy JSON chunks.
2. `vite build` — prerenders all published routes into static HTML via AnalogJS and Nitro.
3. `scripts/postbuild.mjs` — flattens `.html` routes, ensures a physical `404.html`, regenerates `sitemap.xml`, `rss.xml` (50 latest posts, XML-escaped summaries, `atom:link` auto-discovery), and `llms.txt`, indexes HTML with Pagefind, and scans for forbidden legacy residues.

Because Cloudflare Pages runs `pnpm build` on every push to `main`, `sitemap.xml`, `rss.xml`, `llms.txt`, and the search index stay up to date automatically with no separate GitHub Action required. GitHub Actions only runs PR verification (`ci.yml`), PR title checks (`pr-title-check.yml`), and releases (`release-please.yml`).

## Commands

```bash
pnpm new:post "Título"          # Interactive Clack prompt to create a new Markdown post
pnpm build:content              # Rebuild JSON data from src/content/
pnpm dev                        # Build content + start dev server
pnpm build                      # Full SSG build + sitemap/rss/llms + Pagefind
pnpm preview                    # Local static server matching Cloudflare Pages routing
pnpm test                       # Vitest unit tests
pnpm run budget                 # JS/CSS/JSON/image bundle budgets
pnpm exec playwright test       # E2E + axe-core checks
pnpm audit --audit-level=high   # Vulnerability check
```

## Cloudflare Pages Deployment

- **Production branch**: `main`
- **Build command**: `pnpm build`
- **Output directory**: `dist/analog/public`
- **Environment variables**: set `NODE_VERSION` and `PNPM_VERSION` to the current LTS / workspace versions in the Cloudflare Pages dashboard.
- **Custom domain & redirects**: serve `www.zorphdark.com`, enable **Always Use HTTPS**, and add a 301 Redirect Rule from apex `zorphdark.com` → `https://www.zorphdark.com`.
- **Headers & redirects files**: `public/_headers` (security headers, CSP, caching, XML content types) and `public/_redirects` (legacy RSS feed redirects) are copied into the build output automatically.

## Docs

- [AGENTS.md](AGENTS.md) — architecture, data layout, and contributor conventions
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — palette tokens, typography, and voice
- [AGENTS.core.md](AGENTS.core.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md)
