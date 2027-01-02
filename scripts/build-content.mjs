#!/usr/bin/env node
/**
 * Compiles `src/content/posts/*.md` and `src/content/pages/*.md` into:
 * - `src/app/data/generated-index.json` (tiny eager site metadata: years, tags, pages, pagination)
 * - `public/data/posts-index.json` (lazy-loaded post summaries for archive/year/tag/adjacent nav)
 * - `public/data/pagination.json`
 * - `public/data/page-N.json` (12 posts per chunk)
 * - `public/data/posts/YYYY-MM-slug.json` (without hardcoded prev/next links)
 * - `public/data/pages/slug.json`
 * - `public/data/comments/*.json` (sanitized copy from `src/content/comments/`)
 *
 * Legacy HTML bodies are sanitized with an allowlist; Markdown bodies (`format: markdown`) are converted to HTML.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sanitizeHtmlLib from 'sanitize-html';

const ROOT = process.cwd();
const POSTS_SRC = path.join(ROOT, 'src/content/posts');
const PAGES_SRC = path.join(ROOT, 'src/content/pages');
const COMMENTS_SRC = path.join(ROOT, 'src/content/comments');
const PUBLIC_DIR = path.join(ROOT, 'public');
const INDEX_OUT = path.join(ROOT, 'src/app/data/generated-index.json');
const DATA_OUT = path.join(ROOT, 'public/data');
const POSTS_INDEX_OUT = path.join(DATA_OUT, 'posts-index.json');
const POSTS_OUT = path.join(DATA_OUT, 'posts');
const PAGES_OUT = path.join(DATA_OUT, 'pages');
const YEARS_OUT = path.join(DATA_OUT, 'years');
const TAGS_OUT = path.join(DATA_OUT, 'tags');
const COMMENTS_DIR = path.join(DATA_OUT, 'comments');

const CANONICAL_ORIGIN = 'https://www.zorphdark.com';
const SITE_TITLE = 'ZorphDark';
const SITE_DESCRIPTION = '...liberando ideas posteriores a esta década';
const DEFAULT_AUTHOR = 'Alejandro Cuba Ruiz';
const PAGE_SIZE = 12;

export function slugify(value, fallback = 'entrada') {
  const normalized = String(value).trim().toLowerCase().normalize('NFD');
  const withoutDiacritics = normalized.replace(/\p{Diacritic}/gu, '');
  return withoutDiacritics.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || fallback;
}

function unquoteYaml(raw) {
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replaceAll("''", "'");
  }
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed
      .slice(1, -1)
      .replace(/\\x([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replaceAll('\\"', '"')
      .replaceAll('\\n', '\n')
      .replaceAll('\\\\', '\\');
  }
  return trimmed;
}

function parseScalar(raw) {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null' || trimmed === '') return '';
  if (/^-?\d+$/.test(trimmed) && !trimmed.startsWith('0') && trimmed.length < 15) {
    return Number(trimmed);
  }
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => unquoteYaml(item));
  }
  return unquoteYaml(trimmed);
}

export function parseFrontmatter(content) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(content);
  if (!match) {
    return { data: Object.create(null), body: content.trim() };
  }

  const lines = match[1].split(/\r?\n/);
  const data = Object.create(null);
  let currentListKey = null;

  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;

    const listMatch = /^\s*-\s+(.*)$/.exec(line);
    if (listMatch && currentListKey) {
      data[currentListKey].push(unquoteYaml(listMatch[1]));
      continue;
    }

    const kvMatch = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(line);
    if (!kvMatch) continue;

    const key = kvMatch[1];
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;

    const value = kvMatch[2];
    if (value.trim() === '') {
      data[key] = [];
      currentListKey = key;
    } else {
      data[key] = parseScalar(value);
      currentListKey = null;
    }
  }

  return { data, body: match[2].trim() };
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const SAFE_IFRAME_HOSTS = ['www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com'];
const SANITIZE_OPTIONS = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'blockquote', 'p', 'a', 'ul', 'ol', 'nl', 'li',
    'b', 'i', 'strong', 'em', 'strike', 'del', 's', 'u', 'sup', 'sub', 'small', 'mark', 'abbr', 'cite', 'q', 'dfn', 'kbd', 'samp',
    'code', 'pre', 'hr', 'br', 'div', 'span',
    'figure', 'figcaption', 'img', 'picture', 'source',
    'table', 'thead', 'caption', 'tbody', 'tr', 'th', 'td', 'tfoot',
    'iframe',
  ],
  allowedAttributes: {
    '*': ['class', 'id', 'lang', 'dir', 'title', 'aria-label', 'aria-hidden', 'data-*'],
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'srcset', 'alt', 'width', 'height', 'loading', 'decoding', 'sizes'],
    source: ['src', 'srcset', 'type', 'media', 'sizes'],
    iframe: ['src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen', 'loading', 'title'],
    th: ['colspan', 'rowspan', 'scope'],
    td: ['colspan', 'rowspan'],
    ol: ['start', 'type', 'reversed'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https', 'data'],
  },
  allowedSchemesAppliedToAttributes: ['href', 'src', 'cite'],
  allowProtocolRelative: false,
  allowedIframeHostnames: SAFE_IFRAME_HOSTS,
};

export function isSafeUrl(rawUrl, allowDataImage = false) {
  const cleaned = String(rawUrl).trim().replace(/[\u0000-\u0020\u007f]+/g, '');
  if (!cleaned) return false;
  if (cleaned.startsWith('/') || cleaned.startsWith('#') || cleaned.startsWith('?')) {
    return !cleaned.startsWith('//');
  }
  const colonIdx = cleaned.indexOf(':');
  if (colonIdx === -1) return true;
  const scheme = cleaned.slice(0, colonIdx).toLowerCase();
  if (scheme === 'https' || scheme === 'http' || scheme === 'mailto') {
    return true;
  }
  if (allowDataImage && scheme === 'data') {
    return /^data:image\/(png|jpeg|jpg|webp|gif);/i.test(cleaned);
  }
  return false;
}

function isSameOriginUrl(rawUrl) {
  try {
    return new URL(rawUrl).origin === CANONICAL_ORIGIN;
  } catch {
    return false;
  }
}

/**
 * Deterministic build-time HTML sanitizer backed by `sanitize-html`.
 * Strips dangerous elements, inline event handlers, untrusted iframes, and unsafe URL schemes.
 */
export function sanitizeHtml(html) {
  if (!html) return '';
  return sanitizeHtmlLib(String(html), SANITIZE_OPTIONS);
}

function renderInlineMarkdown(text) {
  let out = escapeHtml(text);
  // Inline code first so markers inside backticks stay literal
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Images (only allow safe URL schemes)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
    if (!isSafeUrl(url, true)) return alt;
    return `<img src="${url}" alt="${alt}" loading="lazy" decoding="async" />`;
  });
  // Links (only allow safe URL schemes)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    if (!isSafeUrl(url, false)) return label;
    const isExternal = /^https?:\/\//i.test(url) && !isSameOriginUrl(url);
    return isExternal
      ? `<a href="${url}" rel="noopener noreferrer" target="_blank">${label}</a>`
      : `<a href="${url}">${label}</a>`;
  });
  // Bold then italic
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

export function markdownToHtml(body, allowHtmlPassthrough = true) {
  const trimmed = body.trim();
  if (!trimmed) return '';
  // Preserve migrated HTML bodies verbatim when not explicitly authored as Markdown
  if (allowHtmlPassthrough && /^<[a-zA-Z]/.test(trimmed)) {
    return trimmed;
  }

  const lines = trimmed.split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(escapeHtml(lines[i]));
        i += 1;
      }
      i += 1;
      blocks.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
      continue;
    }

    // Heading
    const headingMatch = /^(#{2,4})\s+(.*)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(`<h${level}>${renderInlineMarkdown(headingMatch[2])}</h${level}>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(`<blockquote>${renderInlineMarkdown(quoteLines.join(' '))}</blockquote>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line.trim())) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>`);
        i += 1;
      }
      blocks.push(`<ul>\n${items.join('\n')}\n</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line.trim())) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      blocks.push(`<ol>\n${items.join('\n')}\n</ol>`);
      continue;
    }

    // Paragraph (collapse soft newlines with <br/> to preserve literary line breaks)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^#{2,4}\s+/.test(lines[i]) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(renderInlineMarkdown(lines[i].trim()));
      i += 1;
    }
    blocks.push(`<p>${paraLines.join('<br/>\n')}</p>`);
  }

  return blocks.join('\n');
}

const HTML_ENTITIES = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
};

function stripHtml(html) {
  const textOnly = sanitizeHtmlLib(String(html || ''), {
    allowedTags: [],
    allowedAttributes: {},
    textFilter: (text) => `${text} `,
  });
  return textOnly
    .replace(/&(nbsp|amp|lt|gt|quot);/g, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(plainText) {
  if (!plainText) return 0;
  return plainText.split(/\s+/).filter(Boolean).length;
}

function buildDescription(plainText) {
  if (plainText.length <= 160) return plainText;
  const sliced = plainText.slice(0, 157);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function buildExcerpt(contentHtml) {
  const MAX_EXCERPT_BLOCKS = 20;
  const MAX_EXCERPT_WORDS = 500;
  const plainWords = countWords(stripHtml(contentHtml));
  if (plainWords <= MAX_EXCERPT_WORDS) {
    return { excerptHtml: contentHtml, isTruncated: false };
  }

  const blockRegex = /<(p|blockquote|div|ul|ol|pre|figure|h[2-6])\b[\s\S]*?<\/\1>/gi;
  const blocks = contentHtml.match(blockRegex);
  if (!blocks || blocks.length <= MAX_EXCERPT_BLOCKS) {
    return { excerptHtml: contentHtml, isTruncated: false };
  }

  let selected = [];
  let words = 0;
  for (const block of blocks) {
    selected.push(block);
    words += countWords(stripHtml(block));
    if (selected.length >= MAX_EXCERPT_BLOCKS || words >= MAX_EXCERPT_WORDS) {
      break;
    }
  }
  const isTruncated = selected.length < blocks.length;
  return { excerptHtml: selected.join('\n'), isTruncated };
}

function findComments(year, month, slug, isDuplicateSlug) {
  const candidates = [`${year}-${month}-${slug}`, slug];
  for (const key of candidates) {
    const file = path.join(COMMENTS_DIR, `${key}.json`);
    if (fs.existsSync(file)) {
      const list = JSON.parse(fs.readFileSync(file, 'utf-8'));
      return { commentKey: key, commentCount: Array.isArray(list) ? list.length : 0 };
    }
  }
  return { commentKey: isDuplicateSlug ? `${year}-${month}-${slug}` : slug, commentCount: 0 };
}

function cleanDir(dir, predicate = () => true) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of fs.readdirSync(dir)) {
    if (predicate(name)) {
      fs.rmSync(path.join(dir, name), { force: true });
    }
  }
}

const TITLE_SANITIZE_OPTIONS = {
  allowedTags: ['em', 'i', 'strong', 'b', 'code', 'sub', 'sup', 'q', 'abbr', 'span'],
  allowedAttributes: {
    '*': ['lang'],
    abbr: ['title'],
  },
};

/**
 * Produces both plain-text `title` (for `<title>`, `og:title`, RSS, JSON-LD, ARIA)
 * and sanitized inline `titleHtml` (supporting `*italic*`, `**bold**`, `` `code` ``,
 * and safe typographic inline tags like `<em>`, `<sup>`, `<sub>`, `<q>`, `<abbr>`).
 */
export function formatTitle(rawTitle) {
  const input = String(rawTitle || '');
  const withInlineMd = input
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s][^*]*?[^*\s]|[^*\s])\*/g, '<em>$1</em>');
  const titleHtml = sanitizeHtmlLib(withInlineMd, TITLE_SANITIZE_OPTIONS).trim();
  const title = sanitizeHtmlLib(titleHtml, { allowedTags: [], allowedAttributes: {} })
    .replace(/&(nbsp|amp|lt|gt|quot);/g, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
  return { title, titleHtml };
}

function normalizeEntry(filePath, isPage) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  const { data, body } = parseFrontmatter(raw);
  const rawHtml = data.format === 'markdown' ? markdownToHtml(body, false) : body.trim();
  const contentHtml = sanitizeHtml(rawHtml);
  const plainText = stripHtml(contentHtml);
  const { title, titleHtml } = formatTitle(data.title || path.basename(filePath, '.md'));
  if (!data.date) {
    throw new Error(`Missing required "date" frontmatter in ${path.relative(ROOT, filePath)}`);
  }
  const isoDate = String(data.date);
  const safeDate = new Date(isoDate);
  if (Number.isNaN(safeDate.getTime())) {
    throw new Error(`Invalid "date" frontmatter ("${isoDate}") in ${path.relative(ROOT, filePath)}`);
  }
  const year = data.year ? Number(data.year) : safeDate.getUTCFullYear();
  const month = data.month
    ? String(data.month).padStart(2, '0')
    : String(safeDate.getUTCMonth() + 1).padStart(2, '0');
  const slug = String(data.slug || slugify(stripHtml(title)));
  const originalPath = data.originalPath
    ? String(data.originalPath)
    : isPage
      ? `/p/${slug}.html`
      : `/${year}/${month}/${slug}.html`;
  const tags = Array.isArray(data.tags) ? data.tags.map(String).filter(Boolean) : [];
  const tagSlugs = Array.isArray(data.tagSlugs) && data.tagSlugs.length === tags.length
    ? data.tagSlugs.map(String)
    : tags.map(slugify);
  const wordCount = typeof data.wordCount === 'number' ? data.wordCount : countWords(plainText);
  const description = String(data.description || buildDescription(plainText));
  const updated = String(data.updated || isoDate);
  const canonicalUrl = String(data.canonicalUrl || `${CANONICAL_ORIGIN}${originalPath}`);
  const author = String(data.author || DEFAULT_AUTHOR);

  return {
    title,
    ...(titleHtml !== title ? { titleHtml } : {}),
    slug,
    originalPath,
    year,
    month,
    date: isoDate,
    updated,
    description,
    tags,
    tagSlugs,
    wordCount,
    canonicalUrl,
    author,
    contentHtml,
  };
}

const RELATED_POSTS_LIMIT = 4;

/**
 * Promotes the first image in a post body to eager + high fetch priority so
 * SSR prerendered article pages never delay their LCP image (avoids NG0913).
 */
export function prioritizeFirstImage(html) {
  if (!html) return html;
  return html.replace(/<img\b([^>]*?)(\s*\/?)>/i, (_full, attrs, selfClose) => {
    let next = attrs.replace(/\bloading\s*=\s*"lazy"/i, 'loading="eager"');
    if (!/\bloading\s*=/i.test(next)) {
      next = `${next} loading="eager"`;
    }
    if (!/\bfetchpriority\s*=/i.test(next)) {
      next = `${next} fetchpriority="high"`;
    }
    return `<img${next}${selfClose}>`;
  });
}

/**
 * Extracts normalized internal post paths (`/YYYY/MM/slug.html`) referenced in HTML.
 */
export function extractInternalPostLinks(html) {
  const links = new Set();
  if (!html) return links;
  const hrefRegex = /\bhref\s*=\s*"([^"]+)"/gi;
  for (const match of html.matchAll(hrefRegex)) {
    const raw = match[1].trim();
    if (!raw) continue;
    let parsed;
    try {
      parsed = new URL(raw, CANONICAL_ORIGIN);
    } catch {
      continue;
    }
    if (parsed.origin !== CANONICAL_ORIGIN) continue;
    const clean = parsed.pathname;
    if (/^\/\d{4}\/\d{2}\/[^/]+\.html$/.test(clean)) {
      links.add(clean);
    }
  }
  return links;
}

/**
 * Computes top related posts for every post using:
 * 1. Internal hyperlink graph (outgoing links + backlinks)
 * 2. IDF-weighted shared tags (rare tags count more than generic ones like `ideas`)
 * 3. Mild temporal closeness tie-breaker
 *
 * Returns a Map keyed by `originalPath` -> compact `{ title, titleHtml?, originalPath }[]`.
 */
export function computeRelatedPosts(posts, limit = RELATED_POSTS_LIMIT) {
  const totalPosts = posts.length;
  const byPath = new Map(posts.map((p) => [p.originalPath, p]));
  const outgoing = new Map();
  const incoming = new Map();
  const tagToPosts = new Map();

  for (const post of posts) {
    const out = new Set();
    for (const target of extractInternalPostLinks(post.contentHtml)) {
      if (target !== post.originalPath && byPath.has(target)) {
        out.add(target);
        if (!incoming.has(target)) incoming.set(target, new Set());
        incoming.get(target).add(post.originalPath);
      }
    }
    outgoing.set(post.originalPath, out);

    for (const slug of post.tagSlugs) {
      if (!tagToPosts.has(slug)) tagToPosts.set(slug, []);
      tagToPosts.get(slug).push(post.originalPath);
    }
  }

  const tagIdf = new Map();
  for (const [slug, list] of tagToPosts.entries()) {
    tagIdf.set(slug, Math.log(1 + totalPosts / list.length));
  }

  const relatedMap = new Map();

  for (const post of posts) {
    const scores = new Map();
    const addScore = (targetPath, points) => {
      if (targetPath === post.originalPath) return;
      scores.set(targetPath, (scores.get(targetPath) || 0) + points);
    };

    // Signal 1: internal hyperlinks (highest priority)
    for (const target of outgoing.get(post.originalPath) || []) {
      addScore(target, 10);
    }
    for (const source of incoming.get(post.originalPath) || []) {
      addScore(source, 7);
    }

    // Signal 2: IDF-weighted shared tags
    for (const slug of post.tagSlugs) {
      const weight = tagIdf.get(slug) || 0;
      const peers = tagToPosts.get(slug) || [];
      for (const peerPath of peers) {
        addScore(peerPath, weight);
      }
    }

    // Signal 3: mild temporal closeness nudge for scored candidates
    const ranked = Array.from(scores.entries())
      .map(([targetPath, baseScore]) => {
        const candidate = byPath.get(targetPath);
        const yearDiff = Math.abs((candidate?.year || post.year) - post.year);
        const closeness = 1 / (1 + yearDiff * 0.15);
        return {
          candidate,
          score: baseScore + closeness * 0.5,
        };
      })
      .filter((entry) => Boolean(entry.candidate))
      .sort(
        (a, b) =>
          b.score - a.score ||
          new Date(b.candidate.date).getTime() - new Date(a.candidate.date).getTime() ||
          a.candidate.originalPath.localeCompare(b.candidate.originalPath),
      )
      .slice(0, limit)
      .map(({ candidate }) => ({
        title: candidate.title,
        ...(candidate.titleHtml ? { titleHtml: candidate.titleHtml } : {}),
        originalPath: candidate.originalPath,
        year: candidate.year,
      }));

    relatedMap.set(post.originalPath, ranked);
  }

  return relatedMap;
}

function runBuild() {
  // 1. Read posts and pages
  const postFiles = fs.existsSync(POSTS_SRC)
    ? fs.readdirSync(POSTS_SRC).filter((f) => f.endsWith('.md'))
    : [];
  const pageFiles = fs.existsSync(PAGES_SRC)
    ? fs.readdirSync(PAGES_SRC).filter((f) => f.endsWith('.md'))
    : [];

  const posts = postFiles
    .map((f) => normalizeEntry(path.join(POSTS_SRC, f), false))
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime() ||
        b.originalPath.localeCompare(a.originalPath),
    );

  // Fail closed on duplicate URL paths so one post can never silently overwrite another.
  const seenPaths = new Set();
  for (const post of posts) {
    if (seenPaths.has(post.originalPath)) {
      throw new Error(`Duplicate post originalPath detected: ${post.originalPath}`);
    }
    seenPaths.add(post.originalPath);
  }

  const pages = pageFiles
    .map((f) => normalizeEntry(path.join(PAGES_SRC, f), true))
    .sort((a, b) => a.slug.localeCompare(b.slug));

  // 2. Copy and sanitize read-only legacy comments into public/data/comments/
  cleanDir(COMMENTS_DIR, (n) => n.endsWith('.json'));
  if (fs.existsSync(COMMENTS_SRC)) {
    for (const name of fs.readdirSync(COMMENTS_SRC).filter((f) => f.endsWith('.json'))) {
      const rawComments = JSON.parse(fs.readFileSync(path.join(COMMENTS_SRC, name), 'utf-8'));
      const sanitizedComments = Array.isArray(rawComments)
        ? rawComments.map((c) => ({
            ...c,
            contentHtml: sanitizeHtml(c?.contentHtml || ''),
          }))
        : [];
      fs.writeFileSync(path.join(COMMENTS_DIR, name), JSON.stringify(sanitizedComments), 'utf-8');
    }
  }

  // 2b. Validate local `/images/...` references exist inside `public/`
  for (const entry of [...posts, ...pages]) {
    const imgMatches = entry.contentHtml.matchAll(/\bsrc\s*=\s*"(\/images\/[^"?#]+)"/gi);
    for (const m of imgMatches) {
      const localPath = path.join(PUBLIC_DIR, m[1]);
      if (!fs.existsSync(localPath)) {
        console.warn(`WARN: missing local image ${m[1]} referenced in ${entry.originalPath}`);
      }
    }
  }

  // 3. Write individual post & page JSONs (no hardcoded prevPost/nextPost)
  cleanDir(POSTS_OUT, (n) => n.endsWith('.json'));
  cleanDir(PAGES_OUT, (n) => n.endsWith('.json'));
  cleanDir(DATA_OUT, (n) => /^page-\d+\.json$/.test(n));

  const slugCounts = new Map();
  for (const post of posts) {
    slugCounts.set(post.slug, (slugCounts.get(post.slug) || 0) + 1);
  }

  const relatedMap = computeRelatedPosts(posts, RELATED_POSTS_LIMIT);

  for (let i = 0; i < posts.length; i += 1) {
    const post = posts[i];
    const older = i + 1 < posts.length ? posts[i + 1] : null;
    const newer = i > 0 ? posts[i - 1] : null;
    const adjacent = {
      prev: older
        ? {
            title: older.title,
            ...(older.titleHtml ? { titleHtml: older.titleHtml } : {}),
            originalPath: older.originalPath,
          }
        : null,
      next: newer
        ? {
            title: newer.title,
            ...(newer.titleHtml ? { titleHtml: newer.titleHtml } : {}),
            originalPath: newer.originalPath,
          }
        : null,
    };
    const related = relatedMap.get(post.originalPath) || [];
    const isDuplicateSlug = (slugCounts.get(post.slug) || 0) > 1;
    const { commentKey, commentCount } = findComments(post.year, post.month, post.slug, isDuplicateSlug);
    const outFile = path.join(POSTS_OUT, `${post.year}-${post.month}-${post.slug}.json`);
    fs.writeFileSync(
      outFile,
      JSON.stringify({
        ...post,
        contentHtml: prioritizeFirstImage(post.contentHtml),
        adjacent,
        related,
        commentKey,
        commentCount,
      }),
      'utf-8',
    );
  }

  for (const pg of pages) {
    const outFile = path.join(PAGES_OUT, `${pg.slug}.json`);
    fs.writeFileSync(outFile, JSON.stringify(pg), 'utf-8');
  }

  // 4. Write paginated feed chunks
  const totalPosts = posts.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / PAGE_SIZE));

  for (let page = 1; page <= totalPages; page += 1) {
    const start = (page - 1) * PAGE_SIZE;
    const slice = posts.slice(start, start + PAGE_SIZE).map((p) => {
      const { excerptHtml, isTruncated } = buildExcerpt(p.contentHtml);
      return {
        title: p.title,
        ...(p.titleHtml ? { titleHtml: p.titleHtml } : {}),
        slug: p.slug,
        originalPath: p.originalPath,
        date: p.date,
        description: p.description,
        excerptHtml,
        isTruncated,
        tags: p.tags.map((name, idx) => ({ name, slug: p.tagSlugs[idx] })),
        wordCount: p.wordCount,
      };
    });
    fs.writeFileSync(path.join(DATA_OUT, `page-${page}.json`), JSON.stringify(slice), 'utf-8');
  }

  fs.writeFileSync(
    path.join(DATA_OUT, 'pagination.json'),
    JSON.stringify({ totalPages, totalPosts, pageSize: PAGE_SIZE }),
    'utf-8',
  );

  // 5. Aggregate year and tag summaries
  const yearCounts = new Map();
  const tagMap = new Map();

  for (const p of posts) {
    yearCounts.set(p.year, (yearCounts.get(p.year) || 0) + 1);
    p.tags.forEach((name, idx) => {
      const slug = p.tagSlugs[idx];
      const existing = tagMap.get(slug);
      if (existing) {
        existing.count += 1;
      } else {
        tagMap.set(slug, { name, slug, count: 1 });
      }
    });
  }

  const years = Array.from(yearCounts.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => b.year - a.year);

  const tags = Array.from(tagMap.values()).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'),
  );

  const postsIndex = posts.map((p) => ({
    title: p.title,
    ...(p.titleHtml ? { titleHtml: p.titleHtml } : {}),
    slug: p.slug,
    originalPath: p.originalPath,
    year: p.year,
    month: p.month,
    date: p.date,
    updated: p.updated,
    description: p.description,
    tags: p.tags.map((name, idx) => ({ name, slug: p.tagSlugs[idx] })),
    wordCount: p.wordCount,
  }));

  const siteIndex = {
    canonicalOrigin: CANONICAL_ORIGIN,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    totalPosts,
    totalPages,
    pageSize: PAGE_SIZE,
    years,
    tags,
    pages: pages.map((pg) => ({
      title: pg.title,
      slug: pg.slug,
      originalPath: pg.originalPath,
      date: pg.date,
      updated: pg.updated,
      description: pg.description,
    })),
  };

  fs.writeFileSync(INDEX_OUT, JSON.stringify(siteIndex), 'utf-8');
  fs.writeFileSync(POSTS_INDEX_OUT, JSON.stringify(postsIndex), 'utf-8');

  // 6. Write tiny per-year and per-tag slices so SSG TransferState never embeds all 978 posts.
  cleanDir(YEARS_OUT, (n) => n.endsWith('.json'));
  cleanDir(TAGS_OUT, (n) => n.endsWith('.json'));
  const byYear = new Map();
  const byTag = new Map();
  for (let i = 0; i < posts.length; i += 1) {
    const p = posts[i];
    const summary = postsIndex[i];
    const { excerptHtml, isTruncated } = buildExcerpt(p.contentHtml);
    const feedItem = { ...summary, excerptHtml, isTruncated };
    if (!byYear.has(summary.year)) byYear.set(summary.year, []);
    byYear.get(summary.year).push(feedItem);
    for (const tag of summary.tags) {
      if (!byTag.has(tag.slug)) byTag.set(tag.slug, []);
      byTag.get(tag.slug).push(feedItem);
    }
  }
  for (const [year, list] of byYear.entries()) {
    fs.writeFileSync(path.join(YEARS_OUT, `${year}.json`), JSON.stringify(list), 'utf-8');
  }
  for (const [slug, list] of byTag.entries()) {
    fs.writeFileSync(path.join(TAGS_OUT, `${slug}.json`), JSON.stringify(list), 'utf-8');
  }

  console.log(
    `Built content: ${totalPosts} posts (${totalPages} pages), ${pages.length} static pages, ${years.length} years, ${tags.length} tags.`,
  );
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  runBuild();
}
