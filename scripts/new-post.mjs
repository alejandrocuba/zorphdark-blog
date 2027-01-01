#!/usr/bin/env node
/**
 * Interactive Markdown post creator powered by `@clack/prompts`.
 * Uses exclusive file creation (`flag: 'wx'`) so existing posts can never be overwritten.
 * Usage:
 *   pnpm new:post
 *   pnpm new:post "Mi nuevo título"
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { cancel, intro, isCancel, multiselect, outro, text } from '@clack/prompts';
import { parseFrontmatter } from './build-content.mjs';

export function slugify(value) {
  const normalized = String(value).trim().toLowerCase().normalize('NFD');
  const withoutDiacritics = normalized.replace(/\p{Diacritic}/gu, '');
  return withoutDiacritics.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'nueva-entrada';
}

export function collectExistingTags(postsDir = path.join(process.cwd(), 'src/content/posts')) {
  const counts = new Map();
  if (!fs.existsSync(postsDir)) {
    return [];
  }
  for (const name of fs.readdirSync(postsDir)) {
    if (!name.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(postsDir, name), 'utf-8');
    const { data } = parseFrontmatter(raw);
    if (!Array.isArray(data.tags)) continue;
    for (const tag of data.tags) {
      const clean = String(tag).trim();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
}

export function formatPostTemplate(title, isoDate, { slug = '', tags = ['ideas'] } = {}) {
  const safeTitle = String(title || 'Nueva entrada').trim() || 'Nueva entrada';
  const safeSlug = slugify(slug || safeTitle);
  const cleanTags = Array.isArray(tags)
    ? Array.from(new Set(tags.map((t) => String(t).trim()).filter(Boolean)))
    : [];
  const tagsBlock = cleanTags.length
    ? `tags:\n${cleanTags.map((t) => `  - ${JSON.stringify(t)}`).join('\n')}`
    : 'tags: []';

  return `---
title: ${JSON.stringify(safeTitle)}
slug: ${safeSlug}
date: '${isoDate}'
description: ''
${tagsBlock}
format: markdown
---

Escribe aquí el contenido en Markdown.
`;
}

export function createNewPost({
  title = 'Nueva entrada',
  slug = '',
  tags = ['ideas'],
  postsDir = path.join(process.cwd(), 'src/content/posts'),
  now = new Date(),
} = {}) {
  const safeTitle = String(title || 'Nueva entrada').trim() || 'Nueva entrada';
  const safeSlug = slugify(slug || safeTitle);
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const iso = now.toISOString();

  fs.mkdirSync(postsDir, { recursive: true });

  const baseName = `${yyyy}-${mm}-${dd}-${safeSlug}`;
  const template = formatPostTemplate(safeTitle, iso, { slug: safeSlug, tags });

  for (let attempt = 1; attempt <= 1000; attempt += 1) {
    const fileName = attempt === 1 ? `${baseName}.md` : `${baseName}-${attempt}.md`;
    const filePath = path.join(postsDir, fileName);
    try {
      // `wx` fails atomically if the file already exists — never overwrites an existing post.
      fs.writeFileSync(filePath, template, { encoding: 'utf-8', flag: 'wx' });
      return { fileName, filePath, slug: safeSlug, iso, tags };
    } catch (error) {
      if (error && error.code === 'EEXIST') {
        continue;
      }
      throw error;
    }
  }
  throw new Error(`Could not allocate unique filename for ${baseName}.md after 1000 attempts.`);
}

function exitOnCancel(value) {
  if (isCancel(value)) {
    cancel('Post creation cancelled.');
    process.exit(0);
  }
  return value;
}

async function runCli() {
  const initialTitle = process.argv.slice(2).join(' ').trim();
  const postsDir = path.join(process.cwd(), 'src/content/posts');

  intro('ZorphDark — New Post');

  const title = exitOnCancel(
    await text({
      message: 'Post title',
      initialValue: initialTitle,
      placeholder: 'Ej. Crónica desde la órbita baja',
      validate: (value) => (!String(value || '').trim() ? 'Title is required.' : undefined),
    }),
  );

  const suggestedSlug = slugify(title);
  const slugInput = exitOnCancel(
    await text({
      message: 'Slug (press Enter to accept suggested slug)',
      placeholder: suggestedSlug,
      defaultValue: suggestedSlug,
    }),
  );

  const existingTags = collectExistingTags(postsDir);
  let selectedTags = [];
  if (existingTags.length > 0) {
    selectedTags = exitOnCancel(
      await multiselect({
        message: 'Select tags (space to toggle, Enter to confirm)',
        required: false,
        options: existingTags.map((t) => ({
          value: t.name,
          label: t.name,
          hint: `${t.count}`,
        })),
      }),
    );
  }

  const created = createNewPost({
    title,
    slug: slugInput || suggestedSlug,
    tags: selectedTags,
    postsDir,
  });

  const fileUrl = pathToFileURL(created.filePath).href;
  outro(`Created: ${fileUrl}`);
}

const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectRun) {
  runCli().catch((error) => {
    cancel(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
