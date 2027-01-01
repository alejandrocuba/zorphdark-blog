#!/usr/bin/env node
/**
 * Local static server mirroring Cloudflare Pages static serving semantics:
 * - Exact `.html` files served with HTTP 200 OK (zero trailing-slash redirect).
 * - Directory routes (`/archivo/`, `/2024/`, `/etiqueta/.../`) serve `index.html`.
 * - Unknown routes return physical `404.html` with HTTP 404.
 * - Applies exact Content-Type for `.xml`, `.json`, `.webp`, `.svg`, `.js`, `.css`.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.cwd(), 'dist/analog/public');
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
  '.wasm': 'application/wasm',
  '.pf_fragment': 'application/octet-stream',
  '.pf_index': 'application/octet-stream',
  '.pf_meta': 'application/octet-stream',
  '.pagefind': 'application/octet-stream',
};

function sendFile(res, filePath, status = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType =
    path.basename(filePath) === 'rss.xml'
      ? 'application/rss+xml; charset=utf-8'
      : MIME[ext] || 'application/octet-stream';
  const data = fs.readFileSync(filePath);
  res.writeHead(status, { 'Content-Type': contentType });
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
    sendFile(res, candidate, 200);
    return;
  }

  // Directory index match (/archivo, /archivo/, /2024/, /etiqueta/tag/)
  const indexCandidate = path.join(candidate, 'index.html');
  if (fs.existsSync(indexCandidate) && fs.statSync(indexCandidate).isFile()) {
    sendFile(res, indexCandidate, 200);
    return;
  }

  // Real physical 404.html with HTTP 404
  const notFoundFile = path.join(DIST, '404.html');
  if (fs.existsSync(notFoundFile)) {
    sendFile(res, notFoundFile, 404);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Serving ${DIST} at http://127.0.0.1:${PORT}`);
});
