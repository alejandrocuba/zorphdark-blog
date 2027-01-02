import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { ContentStore } from '../data/content-store';
import { ArchivePage } from './archive-page';

describe('ArchivePage', () => {
  it('renders chronological years with L-closure, post counts, and rel=tag index', async () => {
    ensureTestBed();
    const mockStore = {
      index: { totalPosts: 11 },
      getYears: () => [
        { year: 2026, count: 10 },
        { year: 2008, count: 1 },
      ],
      getTags: () => [
        { name: 'ideas', slug: 'ideas', count: 8 },
        { name: 'futuro', slug: 'futuro', count: 3 },
      ],
    };

    await TestBed.configureTestingModule({
      imports: [ArchivePage],
      providers: [
        provideRouter([]),
        { provide: ContentStore, useValue: mockStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ArchivePage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1.zd-display-title')?.textContent?.trim()).toBe('Archivo');
    const searchForm = el.querySelector('form[toolname="search_archive"]') as HTMLFormElement | null;
    expect(searchForm).not.toBeNull();
    expect(searchForm?.hasAttribute('toolautosubmit')).toBe(true);
    expect(searchForm?.getAttribute('tooldescription')).toBeTruthy();
    expect(el.querySelector('#zd-archive-search')?.getAttribute('toolparamdescription')).toBeTruthy();
    expect(el.textContent).toContain('11 posts publicados entre 2008 y 2026');
    expect(el.textContent).not.toContain('entrada');

    const yearItems = el.querySelectorAll('nav[aria-labelledby="archive-years-heading"] ol > li');
    expect(yearItems.length).toBe(2);
    expect(yearItems[0].querySelector('time')?.getAttribute('datetime')).toBe('2026');
    expect(yearItems[0].textContent).toContain('10 posts');
    expect(yearItems[1].querySelector('time')?.getAttribute('datetime')).toBe('2008');
    expect(yearItems[1].textContent).toContain('1 post');
    expect(yearItems[1].querySelector('span.h-1\\/2')).not.toBeNull();

    const tagLinks = el.querySelectorAll('a[rel="tag"]');
    expect(tagLinks.length).toBe(2);
    expect(tagLinks[0].getAttribute('href')).toBe('/etiqueta/ideas');
  });

  it('safely highlights <mark> terms and strips untrusted HTML in search excerpts', async () => {
    ensureTestBed();
    const mockStore = {
      index: { totalPosts: 1 },
      getYears: () => [{ year: 2026, count: 1 }],
      getTags: () => [],
    };
    await TestBed.configureTestingModule({
      imports: [ArchivePage],
      providers: [provideRouter([]), { provide: ContentStore, useValue: mockStore }],
    }).compileComponents();

    const fixture = TestBed.createComponent(ArchivePage);
    const comp = fixture.componentInstance;

    const fromPagefind = String(
      comp.highlightExcerpt('Texto con <mark>idea</mark> y <script>alert(1)</script><b>otro</b>.', 'idea'),
    );
    expect(fromPagefind).toContain('<mark>idea</mark>');
    expect(fromPagefind).not.toContain('<script');
    expect(fromPagefind).not.toContain('<b>');

    const fromFallback = String(comp.highlightExcerpt('Texto con idea nueva', 'idea'));
    expect(fromFallback).toContain('<mark>idea</mark>');

    const entitySafe = String(comp.highlightExcerpt('Cita "real" & ampollas', 'quot amp'));
    expect(entitySafe).toContain('&quot;real&quot;');
    expect(entitySafe).not.toContain('&<mark>quot</mark>;');
    expect(entitySafe).toContain('&amp;');
    expect(entitySafe).not.toContain('&<mark>amp</mark>;');

    comp.searchModel.set({ query: 'oro' });
    expect(comp.resultHref('/2010/05/perdidos.html')).toBe('/2010/05/perdidos.html#:~:text=oro');
    expect(comp.resultHref('/2010/05/perdidos/index.html')).toBe('/2010/05/perdidos/#:~:text=oro');
  });
});
