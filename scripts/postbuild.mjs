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
import { generateLlmsTxt, generateRssXml, generateSitemapXml } from './feed-generators.mjs';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'dist/analog/public');
const PUBLIC_DIR = path.join(ROOT, 'public');
const INDEX_PATH = path.join(ROOT, 'src/app/data/generated-index.json');
const POSTS_INDEX_PATH = path.join(ROOT, 'public/data/posts-index.json');

if (!fs.existsSync(OUT_DIR)) {
  console.error(`ERROR: build output directory not found: ${OUT_DIR}`);
  process.exit(1);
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

// Inline small built stylesheet into prerendered HTML to eliminate render-blocking CSS requests
const cssCache = new Map();
function inlineStylesheets(dir) {
  let inlinedFiles = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'pagefind' || entry.name === 'assets' || entry.name === 'data') continue;
      inlinedFiles += inlineStylesheets(full);
    } else if (/\.html$/i.test(entry.name)) {
      const html = fs.readFileSync(full, 'utf-8');
      const next = html.replace(
        /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["'](\/assets\/[^"']+\.css)["'][^>]*>/gi,
        (tag, href) => {
          const cssPath = path.join(OUT_DIR, href);
          if (!fs.existsSync(cssPath)) return tag;
          if (!cssCache.has(cssPath)) {
            const css = fs.readFileSync(cssPath, 'utf-8');
            cssCache.set(cssPath, css.length <= 40 * 1024 ? css : null);
          }
          const css = cssCache.get(cssPath);
          return css ? `<style>${css}</style>` : tag;
        },
      );
      if (next !== html) {
        fs.writeFileSync(full, next, 'utf-8');
        inlinedFiles += 1;
      }
    }
  }
  return inlinedFiles;
}
const inlinedCssCount = inlineStylesheets(OUT_DIR);
console.log(`Inlined stylesheet into ${inlinedCssCount} HTML file(s).`);

// Preload LCP hero image on the homepage only
const rootIndex = path.join(OUT_DIR, 'index.html');
if (fs.existsSync(rootIndex)) {
  const html = fs.readFileSync(rootIndex, 'utf-8');
  const heroPreload = '<link rel="preload" as="image" type="image/webp" href="/images/hero-home.webp" fetchpriority="high">';
  if (!html.includes('hero-home.webp" fetchpriority="high">') || !html.includes('rel="preload" as="image"')) {
    const updated = html.replace('</head>', `${heroPreload}</head>`);
    if (updated !== html) {
      fs.writeFileSync(rootIndex, updated, 'utf-8');
      console.log('Injected LCP hero preload on homepage.');
    }
  }
}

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

// Generate sitemap.xml, rss.xml, llms.txt from split indexes
const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf-8'));
const posts = fs.existsSync(POSTS_INDEX_PATH)
  ? JSON.parse(fs.readFileSync(POSTS_INDEX_PATH, 'utf-8'))
  : [];

const sitemap = generateSitemapXml(index, posts);
const rss = generateRssXml(index, posts, 50);
const llmsTxt = generateLlmsTxt(index);

for (const [name, content] of [
  ['sitemap.xml', sitemap.xml],
  ['rss.xml', rss.xml],
  ['llms.txt', llmsTxt],
]) {
  fs.writeFileSync(path.join(PUBLIC_DIR, name), content, 'utf-8');
  fs.writeFileSync(path.join(OUT_DIR, name), content, 'utf-8');
}
console.log(`Generated sitemap.xml (${sitemap.count} URLs), rss.xml (${rss.count} items), and llms.txt.`);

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
