# Agentic Engineering Protocols

> [!IMPORTANT]
> This repository inherits and extends the global engineering protocols defined in the central [Core Agentic Protocols (AGENTS.core.md)](AGENTS.core.md).
> All contributors and AI agents must adhere to the core guidelines plus the project-specific extensions documented below.

## Project-Specific Rules

### Architecture & Conventions (ZorphDark — AnalogJS + Cloudflare Pages)
- **Stack**: `pnpm`, AnalogJS + Angular standalone (`OnPush`, Signals, native `@if`/`@for`), Tailwind CSS v4, TypeScript strict mode, Vitest, Playwright + `@axe-core/playwright`, Pagefind.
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
