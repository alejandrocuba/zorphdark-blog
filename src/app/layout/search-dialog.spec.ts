import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { ContentStore } from '../data/content-store';
import type { PostSummary } from '../data/content.model';
import { SearchDialog } from './search-dialog';

function makePost(overrides: Partial<PostSummary>): PostSummary {
  return {
    title: 'Post',
    slug: 'post',
    originalPath: '/2026/01/post.html',
    year: 2026,
    month: '01',
    date: '2026-01-01T00:00:00.000Z',
    updated: '2026-01-01T00:00:00.000Z',
    description: 'Descripción',
    tags: [],
    wordCount: 100,
    ...overrides,
  };
}

describe('SearchDialog', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('strips HTML tags from Pagefind excerpts', async () => {
    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SearchDialog],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SearchDialog);
    expect(fixture.componentInstance.stripTags('<mark>Ciencia</mark> ficción')).toBe('Ciencia ficción');
  });

  it('cleans up pending debounce timer on destroy', async () => {
    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SearchDialog],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SearchDialog);
    const input = fixture.nativeElement.querySelector('#zd-search-input') as HTMLInputElement;
    input.value = 'test';
    input.dispatchEvent(new Event('input'));
    expect(() => fixture.destroy()).not.toThrow();
  });

  it('falls back to normalized ContentStore index when Pagefind is unavailable', async () => {
    const ensurePostsIndex = vi.fn().mockResolvedValue([
      makePost({
        title: 'Crónica de ciencia ficción',
        originalPath: '/2026/02/cronica.html',
        description: 'Un relato breve',
        tags: [{ name: 'Opinión', slug: 'opinion' }],
      }),
      makePost({
        title: 'Otro tema',
        originalPath: '/2026/03/otro.html',
      }),
    ]);

    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SearchDialog],
      providers: [
        provideRouter([]),
        { provide: ContentStore, useValue: { ensurePostsIndex } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(SearchDialog);
    const cmp = fixture.componentInstance;
    vi.spyOn(cmp as unknown as { ensurePagefind: () => Promise<null> }, 'ensurePagefind').mockResolvedValue(null);

    await (cmp as unknown as { runSearch: (raw: string) => Promise<void> }).runSearch('ficcion');
    expect(ensurePostsIndex).toHaveBeenCalledTimes(1);
    expect(cmp.results().length).toBe(1);
    expect(cmp.results()[0].url).toBe('/2026/02/cronica.html');
    expect(cmp.statusMessage()).toBe('1 resultado');

    // Second query reuses cached pre-normalized fallback index
    await (cmp as unknown as { runSearch: (raw: string) => Promise<void> }).runSearch('opinion');
    expect(ensurePostsIndex).toHaveBeenCalledTimes(1);
    expect(cmp.results().length).toBe(1);
    expect(cmp.results()[0].url).toBe('/2026/02/cronica.html');
  });

  it('ignores stale out-of-order search responses', async () => {
    let resolveFirst!: (val: unknown) => void;
    let resolveSecond!: (val: unknown) => void;
    const firstPromise = new Promise((r) => (resolveFirst = r));
    const secondPromise = new Promise((r) => (resolveSecond = r));

    const mockEngine = {
      search: vi
        .fn()
        .mockReturnValueOnce(firstPromise)
        .mockReturnValueOnce(secondPromise),
    };

    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SearchDialog],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SearchDialog);
    const cmp = fixture.componentInstance;
    vi.spyOn(cmp as unknown as { ensurePagefind: () => Promise<typeof mockEngine> }, 'ensurePagefind').mockResolvedValue(mockEngine);

    const run = (q: string) => (cmp as unknown as { runSearch: (raw: string) => Promise<void> }).runSearch(q);
    const p1 = run('uno');
    const p2 = run('dos');

    // Resolve newer query first
    resolveSecond({
      results: [{ data: async () => ({ url: '/dos.html', excerpt: '', meta: { title: 'Dos' } }) }],
    });
    await p2;

    // Resolve stale query afterwards — must not overwrite results
    resolveFirst({
      results: [{ data: async () => ({ url: '/uno.html', excerpt: '', meta: { title: 'Uno' } }) }],
    });
    await p1;

    expect(cmp.results().length).toBe(1);
    expect(cmp.results()[0].url).toBe('/dos.html');
    expect(cmp.statusMessage()).toBe('1 resultado');
  });
});
