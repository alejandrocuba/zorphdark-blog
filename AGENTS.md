# Agentic Engineering Protocols

Inherits [AGENTS.core.md](AGENTS.core.md). Human overview and commands: [README.md](README.md). Visual tokens and voice: [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).

## Blog Context

- Static literary blog (`lang="es"`, no backend/auth/DB) at `https://www.zorphdark.com`.
- **Data layout**:
  - `src/content/` — source Markdown archive.
  - `src/app/data/generated-index.json` — compact metadata only (never post bodies).
  - `public/data/page-N.json` (12/chunk), `posts/`, `pages/`, `comments/` — lazy JSON payloads.
- `postResolver` and `staticPageResolver` in `src/app/app.routes.ts` are **required** so Nitro v3 SSG prerenders `<h1>`, body HTML, comments, and SEO metadata into every `.html` file.

## Conventions

- **Stack**: `pnpm`, AnalogJS 3.2.1, Nitro v3 (`nitro/vite`), Angular 22.3.4 standalone (`OnPush`, Signals, `@if`/`@for`), Tailwind v4, TS 6.0 strict, Vite 8, Vitest 5, Playwright + `@axe-core/playwright`, Pagefind.
- **Structure**: `src/app/{data,layout,ui,pages}/`, `src/styles/tokens.css`, `scripts/{postbuild,serve-dist,check-bundle-budget}.mjs`, `public/{_headers,_redirects,robots.txt}`.
- **Naming**: English code/filenames/comments. No `.component.ts`, `.service.ts`, or `.directive.ts` suffixes (keep `.model.ts`).
- **Styling**: Zero hex literals outside `src/styles/tokens.css`.
- **Routing & SEO**: Exact `/YYYY/MM/slug.html` and `/p/slug.html` (HTTP 200, no trailing slash); physical `dist/analog/public/404.html`; GA4 `G-327630778` only.
- **Dependencies**: Never hardcode versions from memory — query `pnpm view <pkg> version peerDependencies` or scaffold with `pnpm create analog@latest`.
