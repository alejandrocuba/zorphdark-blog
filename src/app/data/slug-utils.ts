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

export function readingMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 200));
}
