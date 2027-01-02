#!/usr/bin/env node
/**
 * Pre-commit helper that updates `updated:` in YAML frontmatter for staged
 * modified posts under `src/content/posts/*.md`, then re-stages them.
 *
 * Newly added posts (`A`) are ignored. Set `SKIP_POST_UPDATED=1` to skip for
 * trivial typo fixes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const POSTS_PREFIX = 'src/content/posts/';

/**
 * Updates an existing `updated:` frontmatter field or inserts it after `date:`
 * (or at the end of the frontmatter block) while preserving line endings.
 */
export function upsertUpdatedFrontmatter(content, isoTimestamp) {
  const match = /^(---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))/.exec(content);
  if (!match) {
    return content;
  }

  const [fullMatch, openFence, rawHeader, closeFence] = match;
  const eol = openFence.includes('\r\n') ? '\r\n' : '\n';
  const lines = rawHeader.split(/\r?\n/);
  const updatedLine = `updated: '${isoTimestamp}'`;

  const existingIdx = lines.findIndex((line) => /^updated:\s*/.test(line));
  if (existingIdx !== -1) {
    lines[existingIdx] = updatedLine;
  } else {
    const dateIdx = lines.findIndex((line) => /^date:\s*/.test(line));
    if (dateIdx !== -1) {
      lines.splice(dateIdx + 1, 0, updatedLine);
    } else {
      lines.push(updatedLine);
    }
  }

  const nextHeader = lines.join(eol);
  return `${openFence}${nextHeader}${closeFence}${content.slice(fullMatch.length)}`;
}

function getStagedModifiedPosts() {
  const output = execFileSync(
    'git',
    ['diff', '--cached', '--name-only', '--diff-filter=M', '--', POSTS_PREFIX],
    { encoding: 'utf-8' },
  );
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((file) => file.endsWith('.md'));
}

function run() {
  if (process.env.SKIP_POST_UPDATED === '1') {
    return;
  }

  const files = getStagedModifiedPosts();
  if (files.length === 0) {
    return;
  }

  const isoNow = new Date().toISOString();
  let updatedCount = 0;

  for (const relPath of files) {
    const absPath = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(absPath)) {
      continue;
    }
    const original = fs.readFileSync(absPath, 'utf-8');
    const next = upsertUpdatedFrontmatter(original, isoNow);
    if (next !== original) {
      fs.writeFileSync(absPath, next, 'utf-8');
      execFileSync('git', ['add', '--', relPath]);
      updatedCount += 1;
    }
  }

  if (updatedCount > 0) {
    console.log(`Updated "updated:" timestamp on ${updatedCount} modified post(s).`);
  }
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  run();
}
