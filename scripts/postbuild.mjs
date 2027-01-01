#!/usr/bin/env node
/**
 * Post-build pipeline for ZorphDark (AnalogJS -> Cloudflare Pages):
 * 1. Flattens Nitro directory-wrapped `.html` routes (`YYYY/MM/slug.html/index.html` -> `YYYY/MM/slug.html`)
 *    so Cloudflare Pages returns HTTP 200 OK with zero trailing-slash redirect.
 * 2. Emits a physical `dist/analog/public/404.html` at the output root.
 * 3. Generates `sitemap.xml`, `rss.xml`, and `llms.txt` in `public/` and `dist/analog/public/`.
 * 4. Runs Pagefind to index prerendered HTML into `dist/analog/public/pagefind/`.
 * 5. Scans built HTML/XML for forbidden legacy residues.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'dist/analog/public');
const PUBLIC_DIR = path.join(ROOT, 'public');
const INDEX_PATH = path.join(ROOT, 'src/app/data/generated-index.json');
const CANONICAL_ORIGIN = 'https://www.zorphdark.com';

if (!fs.existsSync(OUT_DIR)) {
  console.error(`ERROR: build output directory not found: ${OUT_DIR}`);
  process.exit(1);
}

function escapeXml(value) {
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

function flattenHtmlDirectories(dir) {
  let flattened = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.endsWith('.html')) {
      const innerIndex = path.join(full, 'index.html');
      if (fs.existsSync(innerIndex)) {
        const tmpFile = `${full}.tmp-flat`;
        fs.copyFileSync(innerIndex, tmpFile);
        fs.rmSync(full, { recursive: true, force: true });
        fs.renameSync(tmpFile, full);
        flattened += 1;
        continue;
      }
    }
    flattened += flattenHtmlDirectories(full);
  }
  return flattened;
}

const flattenedCount = flattenHtmlDirectories(OUT_DIR);
console.log(`Flattened ${flattenedCount} directory-wrapped .html route(s).`);

// Ensure physical 404.html at output root
const nested404 = path.join(OUT_DIR, '404/index.html');
const root404 = path.join(OUT_DIR, '404.html');
if (fs.existsSync(nested404)) {
  fs.copyFileSync(nested404, root404);
  fs.rmSync(path.join(OUT_DIR, '404'), { recursive: true, force: true });
}
if (!fs.existsSync(root404)) {
  console.error('ERROR: dist/analog/public/404.html was not generated.');
  process.exit(1);
}

// Generate sitemap.xml, rss.xml, llms.txt from compact index
const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf-8'));

const sitemapUrls = [
  { loc: `${CANONICAL_ORIGIN}/`, priority: '1.0' },
  { loc: `${CANONICAL_ORIGIN}/archivo/`, priority: '0.8' },
  ...index.years.map((y) => ({ loc: `${CANONICAL_ORIGIN}/${y.year}/`, priority: '0.7' })),
  ...index.tags.map((t) => ({ loc: `${CANONICAL_ORIGIN}/etiqueta/${t.slug}/`, priority: '0.6' })),
  ...index.pages
    .filter((pg) => !pg.draft && !pg.noindex)
    .map((pg) => ({
      loc: `${CANONICAL_ORIGIN}${pg.originalPath}`,
      lastmod: toIsoDate(pg.updated || pg.date),
      priority: '0.8',
    })),
  ...index.posts
    .filter((p) => !p.draft && !p.noindex)
    .map((p) => ({
      loc: `${CANONICAL_ORIGIN}${p.originalPath}`,
      lastmod: toIsoDate(p.updated || p.date),
      priority: '0.7',
    })),
];

const sitemapXml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemapUrls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>` +
        (u.lastmod ? `\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '') +
        (u.priority ? `\n    <priority>${u.priority}</priority>` : '') +
        `\n  </url>`,
    )
    .join('\n') +
  `\n</urlset>\n`;

const rssPosts = index.posts.filter((p) => !p.draft && !p.noindex).slice(0, 50);
const lastBuildDate = rssPosts[0] ? toRfc822(rssPosts[0].updated || rssPosts[0].date) : new Date().toUTCString();
const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(index.title)}</title>
    <link>${CANONICAL_ORIGIN}/</link>
    <atom:link href="${CANONICAL_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
    <description>${escapeXml(index.description)}</description>
    <language>es</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
${rssPosts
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
  .join('\n')}
  </channel>
</rss>
`;

const llmsTxt = `# ${index.title}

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
${index.pages
  .filter((pg) => !pg.draft && !pg.noindex)
  .map((pg) => `- [${pg.title}](${CANONICAL_ORIGIN}${pg.originalPath}): ${pg.description}`)
  .join('\n')}

## Índice por año
${index.years.map((y) => `- [${y.year}](${CANONICAL_ORIGIN}/${y.year}/) (${y.count} entradas)`).join('\n')}

## Etiquetas destacadas
${index.tags
  .slice(0, 15)
  .map((t) => `- [#${t.name}](${CANONICAL_ORIGIN}/etiqueta/${t.slug}/) (${t.count})`)
  .join('\n')}
`;

for (const [name, content] of [
  ['sitemap.xml', sitemapXml],
  ['rss.xml', rssXml],
  ['llms.txt', llmsTxt],
]) {
  fs.writeFileSync(path.join(PUBLIC_DIR, name), content, 'utf-8');
  fs.writeFileSync(path.join(OUT_DIR, name), content, 'utf-8');
}
console.log(`Generated sitemap.xml (${sitemapUrls.length} URLs), rss.xml (${rssPosts.length} items), and llms.txt.`);

// Run Pagefind indexing over prerendered HTML
const pagefindBin = path.join(ROOT, 'node_modules/.bin/pagefind');
execFileSync(pagefindBin, ['--site', OUT_DIR, '--quiet'], { stdio: 'inherit' });
console.log('Pagefind search index generated.');

// Residue scan across built HTML/XML files
const forbidden = [
  ['UA-6630811-1', /UA-6630811-1/i],
  ['jquery-1.4.2', /jquery-1\.4\.2/i],
  ['zorphdark.blogspot.com', /zorphdark\.blogspot\.com/i],
  ['mobile_param', /[?&]m=1\b/i],
  ['feedburner', /feeds2?\.feedburner\.com/i],
];

let residueErrors = 0;
function scanDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'pagefind') continue;
      scanDir(full);
    } else if (/\.(html|xml|txt)$/i.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf-8');
      for (const [label, regex] of forbidden) {
        if (regex.test(content)) {
          console.error(`FORBIDDEN RESIDUE [${label}] in ${path.relative(ROOT, full)}`);
          residueErrors += 1;
        }
      }
    }
  }
}
scanDir(OUT_DIR);
if (residueErrors > 0) {
  process.exit(2);
}
console.log('Residue scan passed: 0 forbidden residues found.');
