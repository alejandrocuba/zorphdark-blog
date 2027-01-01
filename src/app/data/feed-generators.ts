import { CANONICAL_ORIGIN } from './slug-utils';
import type { SiteIndex } from './content.model';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toIsoDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function toRfc822(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

export function generateSitemapXml(index: SiteIndex): string {
  const urls: Array<{ loc: string; lastmod?: string; priority?: string }> = [
    { loc: `${CANONICAL_ORIGIN}/`, priority: '1.0' },
    { loc: `${CANONICAL_ORIGIN}/archivo/`, priority: '0.8' },
  ];

  for (const y of index.years) {
    urls.push({ loc: `${CANONICAL_ORIGIN}/${y.year}/`, priority: '0.7' });
  }
  for (const t of index.tags) {
    urls.push({ loc: `${CANONICAL_ORIGIN}/etiqueta/${t.slug}/`, priority: '0.6' });
  }
  for (const pg of index.pages) {
    if (pg.draft || pg.noindex) continue;
    urls.push({
      loc: `${CANONICAL_ORIGIN}${pg.originalPath}`,
      lastmod: toIsoDate(pg.updated || pg.date),
      priority: '0.8',
    });
  }
  for (const p of index.posts) {
    if (p.draft || p.noindex) continue;
    urls.push({
      loc: `${CANONICAL_ORIGIN}${p.originalPath}`,
      lastmod: toIsoDate(p.updated || p.date),
      priority: '0.7',
    });
  }

  const body = urls
    .map((u) => {
      const lastmod = u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '';
      const priority = u.priority ? `\n    <priority>${u.priority}</priority>` : '';
      return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${lastmod}${priority}\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function generateRssXml(index: SiteIndex, maxItems = 50): string {
  const eligible = index.posts.filter((p) => !p.draft && !p.noindex).slice(0, maxItems);
  const lastBuild = eligible[0] ? toRfc822(eligible[0].updated || eligible[0].date) : new Date().toUTCString();

  const items = eligible
    .map((p) => {
      const link = `${CANONICAL_ORIGIN}${p.originalPath}`;
      const cats = p.tags
        .map((t) => `      <category>${escapeXml(t.name)}</category>`)
        .join('\n');
      const catBlock = cats ? `\n${cats}` : '';
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(toRfc822(p.date))}</pubDate>
      <description>${escapeXml(p.description)}</description>${catBlock}
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(index.title)}</title>
    <link>${CANONICAL_ORIGIN}/</link>
    <atom:link href="${CANONICAL_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(index.description)}</description>
    <language>es</language>
    <lastBuildDate>${escapeXml(lastBuild)}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

export function generateLlmsTxt(index: SiteIndex): string {
  const years = index.years.map((y) => `- [${y.year}](${CANONICAL_ORIGIN}/${y.year}/) (${y.count} entradas)`).join('\n');
  const topTags = index.tags
    .slice(0, 15)
    .map((t) => `- [#${t.name}](${CANONICAL_ORIGIN}/etiqueta/${t.slug}/) (${t.count})`)
    .join('\n');
  const pages = index.pages
    .filter((pg) => !pg.draft && !pg.noindex)
    .map((pg) => `- [${pg.title}](${CANONICAL_ORIGIN}${pg.originalPath}): ${pg.description}`)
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
${topTags}
`;
}
