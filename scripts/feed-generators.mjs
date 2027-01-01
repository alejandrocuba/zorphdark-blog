/**
 * Single source of truth for generating `sitemap.xml`, `rss.xml`, and `llms.txt`.
 * Imported by both `scripts/postbuild.mjs` and unit tests (`feed-generators.spec.ts`).
 */
export const CANONICAL_ORIGIN = 'https://www.zorphdark.com';

export function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toIsoDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function toRfc822(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

export function generateSitemapXml(index, posts = index.posts || []) {
  const urls = [
    { loc: `${CANONICAL_ORIGIN}/`, priority: '1.0' },
    { loc: `${CANONICAL_ORIGIN}/archivo/`, priority: '0.8' },
    ...index.years.map((y) => ({ loc: `${CANONICAL_ORIGIN}/${y.year}/`, priority: '0.7' })),
    ...index.tags.map((t) => ({ loc: `${CANONICAL_ORIGIN}/etiqueta/${t.slug}/`, priority: '0.6' })),
    ...index.pages.map((pg) => ({
      loc: `${CANONICAL_ORIGIN}${pg.originalPath}`,
      lastmod: toIsoDate(pg.updated || pg.date),
      priority: '0.8',
    })),
    ...posts.map((p) => ({
      loc: `${CANONICAL_ORIGIN}${p.originalPath}`,
      lastmod: toIsoDate(p.updated || p.date),
      priority: '0.7',
    })),
  ];

  const body = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>` +
        (u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '') +
        (u.priority ? `\n    <priority>${u.priority}</priority>` : '') +
        `\n  </url>`,
    )
    .join('\n');

  return {
    xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    count: urls.length,
  };
}

export function generateRssXml(index, posts = index.posts || [], maxItems = 50) {
  const rssPosts = posts.slice(0, maxItems);
  const lastBuildDate = rssPosts[0]
    ? toRfc822(rssPosts[0].updated || rssPosts[0].date)
    : new Date().toUTCString();

  const items = rssPosts
    .map((p) => {
      const link = `${CANONICAL_ORIGIN}${p.originalPath}`;
      const cats = p.tags.map((t) => `      <category>${escapeXml(t.name)}</category>`).join('\n');
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(toRfc822(p.date))}</pubDate>
      <description>${escapeXml(p.description)}</description>${cats ? `\n${cats}` : ''}
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(index.title)}</title>
    <link>${CANONICAL_ORIGIN}/</link>
    <atom:link href="${CANONICAL_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(index.description)}</description>
    <language>es</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
${items}
  </channel>
</rss>
`;
  return { xml, count: rssPosts.length };
}

export function generateLlmsTxt(index) {
  const pages = index.pages
    .map((pg) => `- [${pg.title}](${CANONICAL_ORIGIN}${pg.originalPath}): ${pg.description}`)
    .join('\n');
  const years = index.years
    .map((y) => `- [${y.year}](${CANONICAL_ORIGIN}/${y.year}/) (${y.count} ${y.count === 1 ? 'entrada' : 'entradas'})`)
    .join('\n');
  const tags = index.tags
    .slice(0, 15)
    .map((t) => `- [#${t.name}](${CANONICAL_ORIGIN}/etiqueta/${t.slug}/) (${t.count})`)
    .join('\n');

  return `# ${index.title}

> ${index.description}

Autor: Alejandro Cuba Ruiz (ZorphDark)
Idioma: Español (es)
Dominio canónico: ${CANONICAL_ORIGIN}
Entradas publicadas: ${index.totalPosts}

## Páginas principales
- [Portada](${CANONICAL_ORIGIN}/): Entradas recientes
- [Archivo completo](${CANONICAL_ORIGIN}/archivo/): Índice cronológico y por etiquetas
- [Feed RSS 2.0](${CANONICAL_ORIGIN}/rss.xml): Sindicación actualizada
- [Sitemap XML](${CANONICAL_ORIGIN}/sitemap.xml): Mapa canónico del sitio
${pages}

## Índice por año
${years}

## Etiquetas destacadas
${tags}
`;
}
