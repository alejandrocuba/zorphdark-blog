import { describe, expect, it } from 'vitest';
import { generateLlmsTxt, generateRssXml, generateSitemapXml } from './feed-generators';
import type { SiteIndex } from './content.model';

const sampleIndex: SiteIndex = {
  canonicalOrigin: 'https://www.zorphdark.com',
  title: 'ZorphDark',
  description: '...liberando ideas posteriores a esta década',
  totalPosts: 2,
  totalPages: 1,
  pageSize: 12,
  years: [{ year: 2025, count: 2 }],
  tags: [{ name: 'Ciencia Ficción', slug: 'ciencia-ficcion', count: 1 }],
  pages: [
    {
      title: 'Hipótesis nula',
      slug: 'me',
      originalPath: '/p/me.html',
      date: '2020-01-01T00:00:00Z',
      updated: '2020-01-02T00:00:00Z',
      description: 'Contacto',
      noindex: false,
      draft: false,
    },
  ],
  posts: [
    {
      title: 'Entrada visible & limpia',
      slug: 'visible',
      originalPath: '/2025/05/visible.html',
      year: 2025,
      month: '05',
      date: '2025-05-10T12:00:00Z',
      updated: '2025-05-11T12:00:00Z',
      description: 'Texto de ejemplo',
      tags: [{ name: 'Ciencia Ficción', slug: 'ciencia-ficcion' }],
      wordCount: 80,
      noindex: false,
      draft: false,
    },
    {
      title: 'Entrada oculta',
      slug: 'oculta',
      originalPath: '/2025/05/oculta.html',
      year: 2025,
      month: '05',
      date: '2025-05-09T12:00:00Z',
      updated: '2025-05-09T12:00:00Z',
      description: 'No indexar',
      tags: [],
      wordCount: 10,
      noindex: true,
      draft: false,
    },
  ],
};

describe('feed-generators', () => {
  it('excludes noindex posts from sitemap.xml', () => {
    const xml = generateSitemapXml(sampleIndex);
    expect(xml).toContain('https://www.zorphdark.com/2025/05/visible.html');
    expect(xml).toContain('https://www.zorphdark.com/p/me.html');
    expect(xml).not.toContain('oculta.html');
  });

  it('escapes XML entities and excludes noindex in rss.xml', () => {
    const rss = generateRssXml(sampleIndex);
    expect(rss).toContain('Entrada visible &amp; limpia');
    expect(rss).toContain('rel="self"');
    expect(rss).toContain('<language>es</language>');
    expect(rss).not.toContain('oculta.html');
  });

  it('builds structured llms.txt with archive and RSS links', () => {
    const txt = generateLlmsTxt(sampleIndex);
    expect(txt).toContain('# ZorphDark');
    expect(txt).toContain('https://www.zorphdark.com/archivo/');
    expect(txt).toContain('https://www.zorphdark.com/rss.xml');
    expect(txt).toContain('#Ciencia Ficción');
  });
});
