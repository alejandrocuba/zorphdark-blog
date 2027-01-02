import { DeferBlockState, TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { PostPage, extractFirstImageUrl } from './post-page';

describe('extractFirstImageUrl', () => {
  it('resolves relative local images and skips data URIs', () => {
    expect(extractFirstImageUrl('<p>Hello</p><img src="/images/posts/pic.webp" alt="x">')).toBe(
      'https://www.zorphdark.com/images/posts/pic.webp',
    );
    expect(extractFirstImageUrl('<img src="data:image/png;base64,abc"><img src="https://example.com/a.webp">')).toBe(
      'https://example.com/a.webp',
    );
    expect(extractFirstImageUrl('<p>No images</p>')).toBeNull();
  });
});

describe('PostPage', () => {
  it('renders resolved article, related posts list, comments, and BlogPosting image JSON-LD', async () => {
    ensureTestBed();
    const data$ = new BehaviorSubject({
      resolved: {
        post: {
          title: 'Ensayo de prueba',
          slug: 'ensayo-de-prueba',
          originalPath: '/2025/05/ensayo-de-prueba.html',
          year: 2025,
          month: '05',
          date: '2025-05-10T12:00:00Z',
          updated: '2025-05-10T12:00:00Z',
          description: 'Resumen',
          tags: ['Ideas'],
          tagSlugs: ['ideas'],
          wordCount: 120,
          canonicalUrl: 'https://www.zorphdark.com/2025/05/ensayo-de-prueba.html',
          author: 'Alejandro Cuba Ruiz',
          contentHtml: '<p>Cuerpo del ensayo</p><img src="/images/posts/hero.webp" alt="Hero">',
          commentKey: 'ensayo-de-prueba',
          commentCount: 1,
          related: [
            { title: 'Relacionado uno', originalPath: '/2025/04/relacionado-uno.html' },
            { title: 'Relacionado dos', originalPath: '/2025/06/relacionado-dos.html' },
          ],
        },
        comments: [
          {
            id: 'c1',
            author: 'Lector',
            date: '2025-05-11T10:00:00Z',
            contentHtml: '<p>Buen texto</p>',
          },
        ],
      },
    });

    await TestBed.configureTestingModule({
      imports: [PostPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { data: data$.asObservable() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PostPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Ensayo de prueba');
    expect(el.textContent).toContain('Cuerpo del ensayo');
    expect(el.textContent).toContain('Posts relacionados');
    expect(el.querySelector('a[href="/2025/04/relacionado-uno.html"]')?.textContent).toContain('Relacionado uno');
    expect(el.querySelector('a[href="/2025/06/relacionado-dos.html"]')?.textContent).toContain('Relacionado dos');
    expect(el.textContent).not.toContain('Anterior');
    expect(el.textContent).not.toContain('Siguiente');
    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks.length).toBe(1);
    await deferBlocks[0].render(DeferBlockState.Complete);
    fixture.detectChanges();

    expect(el.textContent).toContain('Buen texto');

    const doc = TestBed.inject(DOCUMENT);
    const jsonLdRaw = doc.head.querySelector('script#zorphdark-jsonld')?.textContent ?? '[]';
    const jsonLd = JSON.parse(jsonLdRaw) as Array<Record<string, unknown>>;
    const posting = jsonLd.find((item) => item['@type'] === 'BlogPosting');
    expect(posting?.['image']).toBe('https://www.zorphdark.com/images/posts/hero.webp');
    expect((posting?.['publisher'] as Record<string, unknown>)?.['logo']).toEqual({
      '@type': 'ImageObject',
      url: 'https://www.zorphdark.com/icon-512.png',
      width: 512,
      height: 512,
    });
  });
});
