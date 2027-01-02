import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { ContentStore } from '../data/content-store';
import { TagPage } from './tag-page';

describe('TagPage', () => {
  it('renders tag section title and unified ArticleCard feed items', async () => {
    ensureTestBed();
    const paramMap$ = new BehaviorSubject(convertToParamMap({ tag: 'ideas' }));
    const data$ = new BehaviorSubject({
      posts: [
        {
          title: 'Idea uno',
          slug: 'idea-uno',
          originalPath: '/2026/01/idea-uno.html',
          year: 2026,
          month: '01',
          date: '2026-01-10T10:00:00Z',
          updated: '2026-01-10T10:00:00Z',
          description: 'Desc',
          excerptHtml: '<p>Cuerpo completo de la idea.</p>',
          isTruncated: false,
          tags: [{ name: 'ideas', slug: 'ideas' }],
          wordCount: 15,
        },
      ],
    });
    const mockStore = {
      findTag: (slug: string) => (slug === 'ideas' ? { name: 'ideas', slug: 'ideas', count: 1 } : undefined),
    };

    await TestBed.configureTestingModule({
      imports: [TagPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable(), data: data$.asObservable() },
        },
        { provide: ContentStore, useValue: mockStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TagPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1.zd-section-title')?.textContent?.trim()).toBe('#ideas');
    expect(el.textContent).toContain('1 post con esta etiqueta');
    expect(el.textContent).toContain('Cuerpo completo de la idea.');
    expect(el.querySelector('zd-article-card')).not.toBeNull();
  });
});
