# Agentic Engineering Protocols

> [!IMPORTANT]
> This repository inherits and extends the global engineering protocols defined in the central [Core Agentic Protocols (AGENTS.core.md)](AGENTS.core.md).
> All contributors and AI agents must adhere to the core guidelines plus the project-specific extensions documented below.

## Blog & Editorial Context

- **Site Type**: Personal static literary blog (`lang="es"`) — micro-essays, science fiction, technology, and reflections by Alejandro Cuba Ruiz (`https://www.zorphdark.com`).
- **No Backend / No Auth / No Database**: Purely static site generated from migrated Blogger content (**978 published posts**, 2008–2026; **2 static pages**; **31 NFD-normalized tags**; **669 read-only legacy comments**).
- **Content & Data Architecture**:
  - `src/content/` stores migrated Markdown archives (source record).
  - `src/app/data/generated-index.json` stores compact metadata only (never full post bodies) so the initial JS bundle stays small.
  - `public/data/page-N.json` (12 posts/chunk), `public/data/posts/*.json`, `public/data/pages/*.json`, and `public/data/comments/*.json` supply lazy-loaded feed/article/comment data.
  - `postResolver` and `staticPageResolver` in `src/app/app.routes.ts` are **required** so Nitro v3 SSG prerenders full `<h1>`, prose HTML, comments, and SEO metadata into every static `.html` file (critical for Googlebot, Pagefind, and CLS = 0).
- **One-Time Migration History**: The Python Blogger XML migration tool (`scripts/migrate_blogger.py`, `data/blog-export.xml`, `data/migration-manifest.json`) was removed after PR #2 merged and lives in Git history. Do not reintroduce Python/pytest into CI unless explicitly requested.
- **Documentation**: Keep [README.md](README.md), [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md), and this file aligned whenever routes, stack versions, or build pipelines change.

## Project-Specific Rules

### Architecture & Conventions (ZorphDark — AnalogJS v3 + Cloudflare Pages)
- **Stack**: `pnpm`, AnalogJS **v3.2.1** (`@analogjs/platform`, `@analogjs/vite-plugin-angular`, `@analogjs/vitest-angular`), Nitro **v3** (`nitro/vite`, **not** legacy `@analogjs/vite-plugin-nitro`), Angular **22.3.4** standalone (`OnPush`, Signals, native `@if`/`@for`, Router resolvers), Tailwind CSS **v4**, TypeScript **6.0.3** strict mode, Vite **8**, Vitest **5**, Playwright + `@axe-core/playwright`, Pagefind.
- **Folder Structure (Intent over Role)**:
  - `src/app/data/` — typed models (`.model.ts`), `slug-utils.ts`, `content-store.ts`, `feed-generators.ts`, `generated-index.json`.
  - `src/app/layout/` — `seo-meta.ts`, `header.ts`, `footer.ts`, `search-dialog.ts`, `brand-mark.ts`.
  - `src/app/ui/` — reusable presentation primitives (`article-card.ts`, `article-header.ts`, `comments-section.ts`).
  - `src/app/pages/` — route components (`home-page.ts`, `post-page.ts`, `static-page.ts`, `year-page.ts`, `tag-page.ts`, `archive-page.ts`, `not-found-page.ts`).
  - `src/styles/tokens.css` — single CSS source of truth for all colors/tokens (**zero hex literals outside `tokens.css`**).
- **Naming**: Code, filenames, symbols, and comments in **English**. Avoid `.component.ts`, `.service.ts`, and `.directive.ts` suffixes (keep `.model.ts`).
- **Canonical Domain & Routes**:
  - `https://www.zorphdark.com` (HTTPS everywhere).
  - Exact legacy `.html` routes served with HTTP 200 OK (no trailing-slash redirect): `/YYYY/MM/slug.html` and `/p/slug.html`.
  - Real physical `404.html` at the root of `dist/analog/public/`.
  - GA4 ID: `G-327630778` only. Zero `UA-6630811-1`, zero jQuery.

- **Dependency Versioning Policy**: Never hardcode framework or tooling versions from memory. Always query the live npm registry (`pnpm view <pkg> version peerDependencies`) or scaffold with `pnpm create analog@latest` before writing `package.json`.

### Key Commands
- `pnpm build` — Build AnalogJS SSG, flatten `.html` routes, emit `404.html`, generate `sitemap.xml` / `rss.xml` / `llms.txt`, and run Pagefind.
- `pnpm test` — Run Vitest unit tests.
- `pnpm run budget` — Enforce JS/CSS/image bundle budgets.
- `pnpm exec playwright test` — Run E2E + `@axe-core/playwright` checks against `scripts/serve-dist.mjs`.
