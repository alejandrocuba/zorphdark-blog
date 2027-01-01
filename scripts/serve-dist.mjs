#!/usr/bin/env node
/**
 * Local static server mirroring Cloudflare Pages static serving semantics:
 * - Exact `.html` files served with HTTP 200 OK (zero trailing-slash redirect).
 * - Directory routes (`/archivo/`, `/2024/`, `/etiqueta/.../`) serve `index.html`.
 * - Unknown routes return physical `404.html` with HTTP 404.
 * - Parses and applies `public/_headers` (including CSP) for production parity.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const DIST = path.resolve(ROOT, 'dist/analog/public');
const HEADERS_FILE = path.resolve(ROOT, 'public/_headers');
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_meta': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

function parseHeadersFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const rules = [];
  let current = null;
  for (const rawLine of fs.readFileSync(filePath, 'utf-8').split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t')) {
      const pattern = rawLine.trim();
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*');
      current = { regex: new RegExp(`^${escaped}$`), headers: {} };
      rules.push(current);
    } else if (current) {
      const colonIdx = rawLine.indexOf(':');
      if (colonIdx > 0) {
        const name = rawLine.slice(0, colonIdx).trim();
        const value = rawLine.slice(colonIdx + 1).trim();
        current.headers[name] = value;
      }
    }
  }
  return rules;
}

const headerRules = parseHeadersFile(HEADERS_FILE);

function headersForPath(pathname, defaultContentType) {
  const result = { 'Content-Type': defaultContentType };
  for (const rule of headerRules) {
    if (rule.regex.test(pathname)) {
      Object.assign(result, rule.headers);
    }
  }
  return result;
}

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt', '.svg', '.webmanifest']);

function sendFile(res, req, filePath, reqPath, status = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType =
    path.basename(filePath) === 'rss.xml'
      ? 'application/rss+xml; charset=utf-8'
      : MIME[ext] || 'application/octet-stream';
  const headers = headersForPath(reqPath, contentType);
  let data = fs.readFileSync(filePath);
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (COMPRESSIBLE.has(ext) && acceptEncoding.includes('gzip') && data.length > 512) {
    data = zlib.gzipSync(data);
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
  }
  res.writeHead(status, headers);
  res.end(data);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  // Prevent path traversal
  const candidate = path.normalize(path.join(DIST, pathname));
  if (!candidate.startsWith(DIST)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // Exact file match (including /YYYY/MM/slug.html and /p/slug.html)
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    sendFile(res, req, candidate, pathname, 200);
    return;
  }

  // Directory index match (/archivo, /archivo/, /2024/, /etiqueta/tag/)
  const indexCandidate = path.join(candidate, 'index.html');
  if (fs.existsSync(indexCandidate) && fs.statSync(indexCandidate).isFile()) {
    sendFile(res, req, indexCandidate, pathname, 200);
    return;
  }

  // Real physical 404.html with HTTP 404
  const notFoundFile = path.join(DIST, '404.html');
  if (fs.existsSync(notFoundFile)) {
    sendFile(res, req, notFoundFile, pathname, 404);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Serving ${DIST} at http://127.0.0.1:${PORT}`);
});
