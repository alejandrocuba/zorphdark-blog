export const CANONICAL_ORIGIN = 'https://www.zorphdark.com';

/** Deterministic NFD slugifier matching `slugify` in `scripts/build-content.mjs`. */
export function slugifyTag(name: string): string {
  const normalized = name.trim().toLowerCase().normalize('NFD');
  const withoutDiacritics = normalized.replace(/\p{Diacritic}/gu, '');
  const slug = withoutDiacritics.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug || 'etiqueta';
}

export function buildCanonicalUrl(path: string): string {
  const cleaned = path.startsWith('/') ? path : `/${path}`;
  return `${CANONICAL_ORIGIN}${cleaned}`;
}

export function parsePostPath(pathname: string): { year: string; month: string; slug: string } | null {
  const match = /^\/(\d{4})\/(\d{2})\/([^/]+)\.html$/.exec(pathname.trim());
  if (!match) {
    return null;
  }
  return {
    year: match[1],
    month: match[2],
    slug: match[3],
  };
}

export function isLegacyHtmlPath(pathname: string): boolean {
  return /^\/(\d{4}\/\d{2}|p)\/[^/]+\.html$/.test(pathname.trim());
}

/** Build a CSS-safe unique view-transition-name per post slug. */
export function postTitleTransitionName(slug: string): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return `post-title-${safe || 'entry'}`;
}

let postTitleClickedAt = 0;

/** Records a click on a post title link so View Transitions run only for that gesture. */
export function markPostTitleClick(): void {
  postTitleClickedAt = Date.now();
}

/** Returns true once if a post title link was clicked very recently (within 1.5s). */
export function consumePostTitleClick(): boolean {
  const clicked = postTitleClickedAt > 0 && Date.now() - postTitleClickedAt < 1500;
  postTitleClickedAt = 0;
  return clicked;
}

export function formatSpanishDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 10);
  }
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Returns true when `updatedIso` falls on a strictly later UTC calendar day than `publishedIso`. */
export function hasMeaningfulUpdate(publishedIso: string, updatedIso?: string | null): boolean {
  if (!updatedIso) {
    return false;
  }
  const published = new Date(publishedIso);
  const updated = new Date(updatedIso);
  if (Number.isNaN(published.getTime()) || Number.isNaN(updated.getTime())) {
    return false;
  }
  return updated.toISOString().slice(0, 10) > published.toISOString().slice(0, 10);
}

export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 200));
}
