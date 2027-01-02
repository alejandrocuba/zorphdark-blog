// @vitest-environment node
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
import { computeRelatedPosts, extractInternalPostLinks, formatTitle, isSafeUrl, markdownToHtml, parseFrontmatter, prioritizeFirstImage, sanitizeHtml } from '../../../scripts/build-content.mjs';
// @ts-expect-error ESM build script module without declaration file
import { upsertUpdatedFrontmatter } from '../../../scripts/update-post-timestamps.mjs';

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

  it('rejects unsafe URL schemes in Markdown links and images', () => {
    const html = markdownToHtml('[click](javascript:alert(1)) ![x](data:text/html,<script>) [ok](https://example.com)');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('data:text/html');
    expect(html).toContain('href="https://example.com"');
    expect(isSafeUrl('javascript:void(0)')).toBe(false);
    expect(isSafeUrl('https://www.zorphdark.com')).toBe(true);
    expect(isSafeUrl('/2025/01/test.html')).toBe(true);
  });

  it('sanitizes dangerous HTML tags, event handlers, and untrusted iframes', () => {
    const dirty =
      '<p onclick="alert(1)">Hola</p><script>evil()</script><img src="https://example.com/a.jpg" onerror="boom()" alt="ok" /><a href="javascript:alert(2)">bad</a><iframe src="https://evil.example/x"></iframe><iframe src="https://www.youtube.com/embed/abc"></iframe>';
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain('<p>Hola</p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('evil.example');
    expect(clean).toContain('youtube.com/embed/abc');
  });

  it('formats dual plain title and sanitized inline titleHtml', () => {
    expect(formatTitle('*Vibe Coding*')).toEqual({
      title: 'Vibe Coding',
      titleHtml: '<em>Vibe Coding</em>',
    });
    expect(formatTitle('13<sup>er</sup> trabajo')).toEqual({
      title: '13er trabajo',
      titleHtml: '13<sup>er</sup> trabajo',
    });
    expect(formatTitle('*geek')).toEqual({
      title: '*geek',
      titleHtml: '*geek',
    });
    expect(formatTitle('<script>alert(1)</script><em>OK</em>')).toEqual({
      title: 'OK',
      titleHtml: '<em>OK</em>',
    });
  });

  it('keeps Markdown conversion active when body starts with an inline tag', () => {
    const html = markdownToHtml('*Hola* mundo\n\n**Segunda** línea', false);
    expect(html).toContain('<p><em>Hola</em> mundo</p>');
    expect(html).toContain('<p><strong>Segunda</strong> línea</p>');
  });
});

describe('update-post-timestamps.mjs', () => {
  const iso = '2027-01-02T06:42:00.000Z';

  it('replaces an existing updated field in place', () => {
    const input = `---\ntitle: Test\ndate: '2025-01-01T00:00:00.000Z'\nupdated: '2025-01-02T00:00:00.000Z'\n---\n\nBody\n`;
    const result = upsertUpdatedFrontmatter(input, iso);
    expect(result).toContain(`updated: '${iso}'`);
    expect(result).not.toContain('2025-01-02');
    expect(result.endsWith('\n\nBody\n')).toBe(true);
  });

  it('inserts updated right after date when missing', () => {
    const input = `---\ntitle: Test\ndate: '2025-01-01T00:00:00.000Z'\ntags: []\n---\n\nBody`;
    const result = upsertUpdatedFrontmatter(input, iso);
    expect(result).toBe(`---\ntitle: Test\ndate: '2025-01-01T00:00:00.000Z'\nupdated: '${iso}'\ntags: []\n---\n\nBody`);
  });

  it('appends updated when neither updated nor date exists', () => {
    const input = `---\ntitle: Test\n---\n\nBody`;
    const result = upsertUpdatedFrontmatter(input, iso);
    expect(result).toBe(`---\ntitle: Test\nupdated: '${iso}'\n---\n\nBody`);
  });

  it('leaves content unchanged when there is no frontmatter', () => {
    const input = `# Just markdown\n\nBody`;
    expect(upsertUpdatedFrontmatter(input, iso)).toBe(input);
  });
});

describe('related posts algorithm', () => {
  it('extracts normalized internal post links and ignores external or non-post URLs', () => {
    const html = `
      <p>
        <a href="https://www.zorphdark.com/2023/06/generativos.html#top">Gen</a>
        <a href="/2024/01/otra.html?ref=1">Otra</a>
        <a href="/p/me.html">Me</a>
        <a href="https://example.com/2024/01/ext.html">Ext</a>
      </p>
    `;
    expect(Array.from(extractInternalPostLinks(html))).toEqual([
      '/2023/06/generativos.html',
      '/2024/01/otra.html',
    ]);
  });

  it('prioritizes internal links and backlinks over shared generic tags', () => {
    const posts = [
      {
        title: 'Source',
        originalPath: '/2026/04/source.html',
        year: 2026,
        date: '2026-04-08T00:00:00Z',
        tagSlugs: ['ideas'],
        contentHtml: '<p><a href="https://www.zorphdark.com/2023/06/linked.html">L</a></p>',
      },
      {
        title: 'Linked',
        originalPath: '/2023/06/linked.html',
        year: 2023,
        date: '2023-06-01T00:00:00Z',
        tagSlugs: [],
        contentHtml: '<p>Target</p>',
      },
      {
        title: 'Backlink',
        originalPath: '/2026/05/backlink.html',
        year: 2026,
        date: '2026-05-01T00:00:00Z',
        tagSlugs: [],
        contentHtml: '<p><a href="/2026/04/source.html">Ref</a></p>',
      },
      {
        title: 'TagOnly',
        originalPath: '/2026/03/tag-only.html',
        year: 2026,
        date: '2026-03-01T00:00:00Z',
        tagSlugs: ['ideas'],
        contentHtml: '<p>Same tag</p>',
      },
    ];

    const related = computeRelatedPosts(posts, 3).get('/2026/04/source.html') ?? [];
    expect(related.map((r: { originalPath: string }) => r.originalPath)).toEqual([
      '/2023/06/linked.html',
      '/2026/05/backlink.html',
      '/2026/03/tag-only.html',
    ]);
  });

  it('promotes only the first image to eager + high fetchpriority and keeps self-closing syntax', () => {
    const html =
      '<p>Hi</p><img alt="" loading="lazy" src="/images/posts/a.webp" /><img alt="" loading="lazy" src="/images/posts/b.webp" />';
    const out = prioritizeFirstImage(html);
    expect(out).toContain('<img alt="" loading="eager" src="/images/posts/a.webp" fetchpriority="high" />');
    expect(out).toContain('<img alt="" loading="lazy" src="/images/posts/b.webp" />');
  });

  it('adds loading="eager" and fetchpriority="high" when first image omits loading', () => {
    const out = prioritizeFirstImage('<img src="/images/posts/a.webp" alt="A">');
    expect(out).toBe('<img src="/images/posts/a.webp" alt="A" loading="eager" fetchpriority="high">');
  });
});
