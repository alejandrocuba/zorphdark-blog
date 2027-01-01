# Design System Specification

> [!IMPORTANT]
> This document inherits and extends the global design and accessibility standards defined in the central [Core Design Specification (DESIGN-SYSTEM.core.md)](DESIGN-SYSTEM.core.md).
> It serves as the **single source of truth** for all visual tokens, custom components, and animation settings specific to this UI. **Strict adherence is mandatory.**

# ZorphDark Design System (`DESIGN-SYSTEM.md`)

Single source of truth for ZorphDark's visual identity, distilled from `archive/redesign/` mockups and locked via **Zelenia Design Studio (`brand-discovery`)**.

## 1. Brand Personality & Anti-Slop Anchor

- **Archetype**: Nocturnal literary micro-essay & speculative reflection blog (`lang="es"`).
- **3 Personality Words**: Nocturnal · Contemplative · Crisp.
- **3 Anti-Attributes**:
  - Not a cluttered magazine / CMS layout (no sidebars, no ad widgets, no meta clutter).
  - Not neon cyberpunk dark mode (no pure `#000000` with screaming green).
  - Not a generic SaaS card grid (no heavy bordered boxes or elevated glass cards around posts).

## 2. Visual Signature & Layout Rhythm

1. Deep slate-navy canvas fading seamlessly from darkened atmospheric hero photography into the reading surface.
2. Single-column centered reading lane (`max-width: 38rem`) with generous vertical rhythm and `1px` horizontal hairline dividers between posts.
3. Right-aligned epigraph `<blockquote>` + muted `.cite-author` attribution directly beneath article titles.
4. Restrained botanical sage-green as the sole accent color for inline links, `#tags`, and tag archive headings.
5. Whisper-quiet chrome: circular `zD` outline monogram top-left, understated top-right navigation, and a subtle share action aligned opposite `#tags`.

## 3. Color Palette Tokens (`src/styles/tokens.css`)

All color values live **exclusively** in `src/styles/tokens.css`. Zero hex literals are allowed in component templates, stylesheets, or TypeScript modules.

| Token | Role | Value | WCAG Contrast on Canvas (`#071017`) |
| :--- | :--- | :--- | :--- |
| `--zd-bg-canvas` | Primary page background | `#071017` | — |
| `--zd-bg-surface` | Elevated / hero / dialog surface | `#0d1b26` | — |
| `--zd-bg-subtle` | Hover / code block fill | `#112230` | — |
| `--zd-border-hairline` | Dividers & outline strokes | `#1f3242` | Decorative / subtle |
| `--zd-border-strong` | Focus / interactive outline | `#355066` | UI component |
| `--zd-text-primary` | Body copy & headings | `#e6edf3` | ~15.8:1 (AAA) |
| `--zd-text-secondary` | Epigraph authors, dates, meta | `#94a7b8` | ~7.4:1 (AAA) |
| `--zd-text-muted` | Subtle captions / placeholders | `#7e93a6` | ~5.7:1 (AA+) |
| `--zd-accent-sage` | Inline links, `#tags`, tag title | `#7dd390` | ~10.6:1 (AAA) |
| `--zd-accent-sage-hover` | Link hover / active | `#9ee4ad` | ~12.8:1 (AAA) |
| `--zd-focus-ring` | Keyboard focus ring | `#7dd390` | ~10.6:1 (AAA) |

## 4. Typography (Google Fonts — SIL OFL)

- **Display / Titles (`--zd-font-display`)**: **`Instrument Serif`** (400 regular & italic).
  - Reserve for display titles (`>= 2rem`), hero/article `<h1>`, and tag headers (`#ciencia-ficcion`). Keep italic emphasis sparse.
- **Body & UI (`--zd-font-sans`)**: **`Hanken Grotesk`** (400 / 500 / 600).
  - Crisp, legible geometric sans for body prose, navigation, metadata, buttons, and footer.
- **Code / Technical Blocks (`--zd-font-mono`)**: **`JetBrains Mono`** (400 / 500).
  - Used **exclusively** inside `<code>`, `<pre>`, `<kbd>`, and `<samp>`. Never for decorative uppercase badges.
- **Loading & Fallback Calibration**:
  - Load via Google Fonts with `display=swap` and `<link rel="preconnect">`.
  - Apply `font-size-adjust: from-font` on body/display families with clean generic fallbacks (`Georgia, serif`, `sans-serif`, `monospace`) to maintain CLS = 0.
- **Scale & Readability**:
  - Navigation links, metadata labels, and buttons use at least `1rem` (`text-base`).
  - Body prose: `1.0625rem` (`17px`), `line-height: 1.72`, `max-width: 38rem`.
  - Interactive mobile touch targets: minimum `44px × 44px` with zero overlap.

## 5. Art Direction, Media & Motion

- **Atmospheric Backdrops**: Darkened WebP photography (`public/images/hero-home.webp`, `public/images/hero-tag.webp`) with zero baked-in text and heavy CSS gradient scrims fading into `--zd-bg-canvas`.
- **Body Images**: Always `loading="lazy"`, `decoding="async"`, with explicit `width`/`height` (localized to `/images/posts/*.webp` when available) for CLS = 0.
- **View Transitions**: Enabled via Angular `withViewTransitions()`, subtle opacity/transform transitions, **unique** `view-transition-name: post-title-<slug>` per article title (never duplicated on screen), and disabled under `@media (prefers-reduced-motion: reduce)`.
- **Iconography**: Minimal inline SVG icons (`stroke="currentColor"`, `stroke-width="1.5"`), never emojis as UI icons.

## 6. Voice & Copy Rules

- Language: Spanish (`lang="es"`).
- Tone: Concise, reflective, direct literary voice matching the author's archive. Avoid AI clichés (*Descubre, Eleva, Transforma, Bienvenido a, Soluciones*).
- Never leak legacy Blogger noise (`?m=1`, `?showComment=`, `blogspot.com`, `feedburner`, `UA-6630811-1`).
