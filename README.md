# ZorphDark

Personal Spanish (`lang="es"`) literary blog by Alejandro Cuba Ruiz — **978 posts** (2008–2026), **2 static pages**, **31 tags**, **669 read-only comments**. Deployed at `https://www.zorphdark.com`.

Purely static (SSG), zero backend, zero database. Built with **AnalogJS 3.2.1** + **Angular 22.3.4** + **Nitro v3** + **Tailwind CSS v4** + **Pagefind** on **Cloudflare Pages**.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Homepage (12 prerendered posts + lazy infinite scroll) |
| `/YYYY/MM/:slug.html` | Article (HTTP 200, no trailing-slash redirect) |
| `/p/:slug.html` | Static page |
| `/YYYY/` | Year index (2008–2026) |
| `/etiqueta/:tag/` | NFD-normalized tag archive |
| `/archivo/` | Full year & tag index |
| `/404.html` | Physical HTTP 404 page |

## Commands

```bash
pnpm dev                        # Dev server
pnpm build                      # SSG build + 404.html + sitemap/rss/llms + Pagefind
pnpm preview                    # Local static server matching Cloudflare Pages routing
pnpm test                       # Vitest unit tests
pnpm run budget                 # JS/CSS/JSON/image bundle budgets
pnpm exec playwright test       # E2E + axe-core checks
pnpm audit --audit-level=high   # Vulnerability check
```

## Cloudflare Pages

- **Build command**: `pnpm build`
- **Output directory**: `dist/analog/public`
- **Env**: `NODE_VERSION=22`, `PNPM_VERSION=10`
- Apex `zorphdark.com` → `https://www.zorphdark.com` (301 Redirect Rule + Always Use HTTPS).

## Docs

- [AGENTS.md](AGENTS.md) — architecture, data layout, and agent conventions
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — palette tokens, typography, and voice
- [AGENTS.core.md](AGENTS.core.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md)
