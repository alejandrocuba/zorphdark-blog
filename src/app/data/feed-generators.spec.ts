import { describe, expect, it } from 'vitest';
import {
  generateLlmsTxt,
  generateRssXml,
  generateSitemapXml,
  // @ts-expect-error ESM build script module without declaration file
} from '../../../scripts/feed-generators.mjs';
import type { PostSummary, SiteIndex } from './content.model';

const sampleIndex: SiteIndex = {
  canonicalOrigin: 'https://www.zorphdark.com',
  title: 'ZorphDark',
  description: '...liberando ideas posteriores a esta década',
  totalPosts: 3,
  totalPages: 1,
  pageSize: 12,
  years: [
    { year: 2025, count: 1 },
    { year: 2024, count: 2 },
  ],
  tags: [{ name: 'Ciencia Ficción', slug: 'ciencia-ficcion', count: 1 }],
  pages: [
    {
      title: 'Hipótesis nula',
      slug: 'me',
      originalPath: '/p/me.html',
      date: '2020-01-01T00:00:00Z',
      updated: '2020-01-02T00:00:00Z',
      description: 'Contacto',
    },
  ],
};

const samplePosts: PostSummary[] = [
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
  },
];

describe('feed-generators', () => {
  it('includes posts and static pages in sitemap.xml', () => {
    const { xml, count } = generateSitemapXml(sampleIndex, samplePosts);
    expect(count).toBeGreaterThan(0);
    expect(xml).toContain('https://www.zorphdark.com/2025/05/visible.html');
    expect(xml).toContain('https://www.zorphdark.com/p/me.html');
  });

  it('escapes XML entities in rss.xml', () => {
    const { xml, count } = generateRssXml(sampleIndex, samplePosts);
    expect(count).toBe(1);
    expect(xml).toContain('Entrada visible &amp; limpia');
    expect(xml).toContain('rel="self"');
    expect(xml).toContain('<language>es</language>');
  });

  it('builds structured llms.txt with archive, pluralization, and RSS links', () => {
    const txt = generateLlmsTxt(sampleIndex);
    expect(txt).toContain('# ZorphDark');
    expect(txt).toContain('https://www.zorphdark.com/archivo/');
    expect(txt).toContain('https://www.zorphdark.com/rss.xml');
    expect(txt).toContain('#Ciencia Ficción');
    expect(txt).toContain('(1 entrada)');
    expect(txt).toContain('(2 entradas)');
  });
});
