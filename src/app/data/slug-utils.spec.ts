import { describe, expect, it } from 'vitest';
import {
  buildCanonicalUrl,
  consumePostTitleClick,
  formatSpanishDate,
  hasMeaningfulUpdate,
  isLegacyHtmlPath,
  markPostTitleClick,
  parsePostPath,
  postTitleTransitionName,
  readingMinutes,
  slugifyTag,
} from './slug-utils';

describe('slug-utils', () => {
  it('slugifies Spanish tags deterministically with NFD normalization', () => {
    expect(slugifyTag('Ciencia Ficción')).toBe('ciencia-ficcion');
    expect(slugifyTag('Opinión')).toBe('opinion');
    expect(slugifyTag('  frases y citas  ')).toBe('frases-y-citas');
    expect(slugifyTag('autoestereoscópicas')).toBe('autoestereoscopicas');
  });

  it('builds HTTPS canonical URLs', () => {
    expect(buildCanonicalUrl('/2025/01/test.html')).toBe('https://www.zorphdark.com/2025/01/test.html');
    expect(buildCanonicalUrl('archivo/')).toBe('https://www.zorphdark.com/archivo/');
  });

  it('parses and validates legacy .html paths', () => {
    expect(parsePostPath('/2024/09/prueba.html')).toEqual({
      year: '2024',
      month: '09',
      slug: 'prueba',
    });
    expect(parsePostPath('/p/me.html')).toBeNull();
    expect(isLegacyHtmlPath('/2024/09/prueba.html')).toBe(true);
    expect(isLegacyHtmlPath('/p/publicaciones.html')).toBe(true);
    expect(isLegacyHtmlPath('/archivo/')).toBe(false);
  });

  it('generates safe unique view-transition names', () => {
    expect(postTitleTransitionName('Mi-Post_01')).toBe('post-title-mi-post-01');
  });

  it('formats dates in Spanish and computes reading time', () => {
    expect(formatSpanishDate('2026-10-12T03:24:50.804Z')).toBe('12 de octubre de 2026');
    expect(readingMinutes(32)).toBe(1);
    expect(readingMinutes(450)).toBe(3);
  });

  it('detects meaningful updates on a later UTC calendar day', () => {
    expect(hasMeaningfulUpdate('2025-05-10T12:00:00Z')).toBe(false);
    expect(hasMeaningfulUpdate('2025-05-10T12:00:00Z', '2025-05-10T12:05:00Z')).toBe(false);
    expect(hasMeaningfulUpdate('2025-05-10T12:00:00Z', '2025-05-11T00:01:00Z')).toBe(true);
    expect(hasMeaningfulUpdate('2025-05-10T12:00:00Z', '2025-05-09T12:00:00Z')).toBe(false);
  });

  it('tracks post-title clicks as a single-use flag for View Transitions', () => {
    expect(consumePostTitleClick()).toBe(false);
    markPostTitleClick();
    expect(consumePostTitleClick()).toBe(true);
    expect(consumePostTitleClick()).toBe(false);
  });
});
