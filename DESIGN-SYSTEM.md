# ZorphDark Design System

Visual identity source of truth for ZorphDark (`lang="es"`).

## Identity & Layout

- **Tone**: Nocturnal · Contemplative · Crisp. No sidebars, ad clutter, pure `#000`, neon accents, or boxed card grids.
- **Layout**: Deep slate-navy canvas with darkened hero backdrop fading seamlessly into a single `max-width: 38rem` reading lane; `1px` hairline dividers between posts; right-aligned epigraph `<blockquote>` + `.cite-author`; sage-green solely for links, `#tags`, and tag titles; minimal `zD` monogram header.

## Color Tokens (`src/styles/tokens.css`)

Single CSS source of truth — zero hex literals elsewhere.

| Token | Value | Role |
| :--- | :--- | :--- |
| `--zd-bg-canvas` | `#071017` | Page background |
| `--zd-bg-surface` | `#0d1b26` | Hero / dialog surface |
| `--zd-bg-subtle` | `#112230` | Hover / code fill |
| `--zd-border-hairline` | `#1f3242` | Dividers & strokes |
| `--zd-border-strong` | `#355066` | Focus / interactive borders |
| `--zd-text-primary` | `#e6edf3` | Copy & headings (~15.8:1 AAA) |
| `--zd-text-secondary` | `#94a7b8` | Meta, dates, attributions (~7.4:1 AAA) |
| `--zd-text-muted` | `#7e93a6` | Captions / placeholders (~5.7:1 AA+) |
| `--zd-accent-sage` | `#7dd390` | Links, `#tags`, focus ring (~10.6:1 AAA) |
| `--zd-accent-sage-hover` | `#9ee4ad` | Hover / active (~12.8:1 AAA) |
| `--zd-focus-ring` | `#7dd390` | Keyboard focus ring |

## Typography (Google Fonts, SIL OFL, `display=swap`)

- **Display (`--zd-font-display`)**: `Instrument Serif` (400 regular/italic) — titles `>= 2rem`, hero/article `<h1>`, tag headings.
- **Body/UI (`--zd-font-sans`)**: `Hanken Grotesk` (400/500/600) — prose (`1.0625rem`, `line-height: 1.72`), nav/meta/buttons `>= 1rem`.
- **Mono (`--zd-font-mono`)**: `JetBrains Mono` (400/500) — `<code>`, `<pre>`, `<kbd>`, `<samp>` only.
- Use `font-size-adjust: from-font` with generic fallbacks for CLS = 0. Touch targets `>= 44×44px`.

## Media, Motion & Voice

- **Images**: Hero WebP backdrops with gradient scrims fading into `--zd-bg-canvas`; body images `loading="lazy"`, `decoding="async"`, explicit `width`/`height`.
- **Motion**: Angular `withViewTransitions()` with unique `view-transition-name: post-title-<slug>`; respect `prefers-reduced-motion: reduce`.
- **Icons**: Inline SVG (`stroke="currentColor"`, `stroke-width="1.5"`), no emoji UI icons.
- **Voice**: Concise, reflective Spanish prose; avoid AI clichés (*Descubre, Eleva, Transforma, Bienvenido a, Soluciones*).
