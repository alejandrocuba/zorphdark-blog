#!/usr/bin/env node
/**
 * Bundle budget gate enforced via `pnpm run budget`.
 * Measures built JS, CSS, hero backdrops, and initial feed chunk.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST = path.resolve(process.cwd(), 'dist/analog/public');
const ASSETS = path.join(DIST, 'assets');

if (!fs.existsSync(ASSETS)) {
  console.error('ERROR: dist/analog/public/assets not found. Run `pnpm build` first.');
  process.exit(1);
}

let jsGzipBytes = 0;
let cssGzipBytes = 0;
for (const file of fs.readdirSync(ASSETS)) {
  const full = path.join(ASSETS, file);
  if (!fs.statSync(full).isFile()) continue;
  const raw = fs.readFileSync(full);
  const gz = zlib.gzipSync(raw).length;
  if (file.endsWith('.js')) jsGzipBytes += gz;
  if (file.endsWith('.css')) cssGzipBytes += gz;
}

const page1Path = path.join(DIST, 'data/page-1.json');
const page1Kb = fs.existsSync(page1Path) ? fs.statSync(page1Path).size / 1024 : 0;
const heroHomeKb = fs.existsSync(path.join(DIST, 'images/hero-home.webp'))
  ? fs.statSync(path.join(DIST, 'images/hero-home.webp')).size / 1024
  : 0;
const heroTagKb = fs.existsSync(path.join(DIST, 'images/hero-tag.webp'))
  ? fs.statSync(path.join(DIST, 'images/hero-tag.webp')).size / 1024
  : 0;

const checks = [
  { name: 'Total JS (gzip)', value: jsGzipBytes / 1024, max: 320, unit: 'KB' },
  { name: 'Total CSS (gzip)', value: cssGzipBytes / 1024, max: 25, unit: 'KB' },
  { name: 'Initial feed page-1.json (raw)', value: page1Kb, max: 40, unit: 'KB' },
  { name: 'hero-home.webp', value: heroHomeKb, max: 90, unit: 'KB' },
  { name: 'hero-tag.webp', value: heroTagKb, max: 90, unit: 'KB' },
];

let failed = false;
for (const c of checks) {
  const ok = c.value <= c.max;
  if (!ok) failed = true;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}: ${c.value.toFixed(1)} ${c.unit} (budget <= ${c.max} ${c.unit})`);
}

process.exit(failed ? 1 : 0);
