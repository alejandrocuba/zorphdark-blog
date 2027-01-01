import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  collectExistingTags,
  createNewPost,
  formatPostTemplate,
  slugify as newPostSlugify,
  // @ts-expect-error ESM build script module without declaration file
} from '../../../scripts/new-post.mjs';
// @ts-expect-error ESM build script module without declaration file
import { markdownToHtml, parseFrontmatter } from '../../../scripts/build-content.mjs';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zd-post-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('new-post.mjs', () => {
  it('slugifies Spanish diacritics and rejects path traversal characters', () => {
    expect(newPostSlugify('Crónica de Ciencia Ficción: 2027')).toBe('cronica-de-ciencia-ficcion-2027');
    expect(newPostSlugify('../../etc/passwd')).toBe('etc-passwd');
    expect(newPostSlugify('   ')).toBe('nueva-entrada');
  });

  it('safely quotes titles and tags containing YAML special characters', () => {
    const template = formatPostTemplate('Nota: "Futuro" #1', '2026-12-31T12:00:00.000Z', {
      slug: 'mi-slug-custom',
      tags: ['ideas', 'ciencia-ficción', 'ideas'],
    });
    const parsed = parseFrontmatter(template);
    expect(parsed.data.title).toBe('Nota: "Futuro" #1');
    expect(parsed.data.slug).toBe('mi-slug-custom');
    expect(parsed.data.format).toBe('markdown');
    expect(parsed.data.tags).toEqual(['ideas', 'ciencia-ficción']);
  });

  it('collects and sorts all existing tags by frequency', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, 'a.md'), '---\ntitle: A\ntags:\n  - ideas\n  - futuro\n---\n', 'utf-8');
    fs.writeFileSync(path.join(dir, 'b.md'), '---\ntitle: B\ntags:\n  - ideas\n---\n', 'utf-8');
    expect(collectExistingTags(dir)).toEqual([
      { name: 'ideas', count: 2 },
      { name: 'futuro', count: 1 },
    ]);
  });

  it('creates unique filenames without overwriting existing drafts', () => {
    const dir = makeTempDir();
    const fixedDate = new Date('2026-12-31T12:00:00.000Z');
    const first = createNewPost({ title: 'Mismo Título', postsDir: dir, now: fixedDate });
    fs.appendFileSync(first.filePath, '\nContenido original.\n', 'utf-8');

    const second = createNewPost({ title: 'Mismo Título', postsDir: dir, now: fixedDate });
    expect(second.fileName).toBe('2026-12-31-mismo-titulo-2.md');
    expect(fs.readFileSync(first.filePath, 'utf-8')).toContain('Contenido original.');
  });
});

describe('build-content.mjs helpers', () => {
  it('ignores prototype-pollution keys in frontmatter', () => {
    const raw = `---\ntitle: Safe\n__proto__: bad\nconstructor: bad\n---\nHello`;
    const parsed = parseFrontmatter(raw);
    expect(parsed.data.title).toBe('Safe');
    expect(Object.prototype.hasOwnProperty.call(parsed.data, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed.data, 'constructor')).toBe(false);
  });

  it('converts Markdown blocks and escapes unsafe HTML', () => {
    const html = markdownToHtml(
      '## Subtítulo\n\nTexto con **negrita** y *cursiva*.\n\n> Cita\n\n<script>alert(1)</script>',
    );
    expect(html).toContain('<h2>Subtítulo</h2>');
    expect(html).toContain('<strong>negrita</strong>');
    expect(html).toContain('<em>cursiva</em>');
    expect(html).toContain('<blockquote>Cita</blockquote>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
