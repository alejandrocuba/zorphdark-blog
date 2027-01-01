import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { PostPage } from './post-page';

describe('PostPage', () => {
  it('renders resolved article, adjacent navigation links, and comments', async () => {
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
          contentHtml: '<p>Cuerpo del ensayo</p>',
          commentKey: 'ensayo-de-prueba',
          commentCount: 1,
        },
        adjacent: {
          prev: { title: 'Anterior', originalPath: '/2025/04/anterior.html' },
          next: { title: 'Siguiente', originalPath: '/2025/06/siguiente.html' },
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
    expect(el.querySelector('a[href="/2025/04/anterior.html"]')?.textContent).toContain('Anterior');
    expect(el.querySelector('a[href="/2025/06/siguiente.html"]')?.textContent).toContain('Siguiente');
    expect(el.textContent).toContain('Buen texto');
  });
});
