# Design System Specification

> [!IMPORTANT]
> This document inherits and extends the global design and accessibility standards defined in the central [Core Design Specification (DESIGN-SYSTEM.core.md)](DESIGN-SYSTEM.core.md).
> It serves as the **single source of truth** for all visual tokens, custom components, and animation settings specific to this UI. **Strict adherence is mandatory.**

# ZorphDark Design System

Visual identity guidelines for ZorphDark. All concrete values (colors, contrast, fonts, spacing, radii, shadows) live exclusively in [src/styles/tokens.css](src/styles/tokens.css) — never duplicate hex codes or CSS values here.

## Identity & Layout

- **Tone**: Nocturnal · Contemplative · Crisp. No sidebars, ad clutter, pure black backgrounds, neon accents, or boxed card grids.
- **Layout**: Deep slate-navy canvas with a darkened hero backdrop fading into a single narrow reading lane (`--zd-measure`); `1px` hairline dividers between posts; right-aligned epigraph `<blockquote>` + `.cite-author`; sage accent solely for links, `#tags`, and tag titles; minimal `zD` monogram header.

## Token Usage

- Reference semantic tokens from [src/styles/tokens.css](src/styles/tokens.css) (`--zd-bg-*`, `--zd-border-*`, `--zd-text-*`, `--zd-accent-*`, `--zd-font-*`, `--zd-measure`, `--zd-radius-*`).
- Zero hex literals outside `src/styles/tokens.css`.

## Typography & Accessibility

- **Display (`--zd-font-display`)**: titles, hero/article `<h1>`, and tag headings.
- **Body/UI (`--zd-font-sans`)**: prose, navigation, metadata, and buttons (`>= 1rem`).
- **Mono (`--zd-font-mono`)**: `<code>`, `<pre>`, `<kbd>`, and `<samp>` only.
- Use `font-size-adjust: from-font` with generic fallbacks for CLS = 0. Touch targets `>= 44×44px`.

## Media, Motion & Voice

- **Images**: Hero WebP backdrops with scrims fading into `--zd-bg-canvas`; body images use `loading="lazy"`, `decoding="async"`, and explicit `width`/`height`.
- **Motion**: Angular `withViewTransitions()` with unique `view-transition-name: post-title-<slug>`; respect `prefers-reduced-motion: reduce`.
- **Icons**: Inline SVG (`stroke="currentColor"`, `stroke-width="1.5"`), no emoji UI icons.
- **Voice**: Concise, reflective Spanish prose; avoid AI clichés (*Descubre, Eleva, Transforma, Bienvenido a, Soluciones*).
