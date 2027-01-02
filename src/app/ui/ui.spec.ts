import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { ArticleCard } from './article-card';
import { ArticleHeader } from './article-header';
import { CommentsSection } from './comments-section';

describe('ArticleCard & ArticleHeader', () => {
  beforeEach(() => ensureTestBed());
  it('renders ArticleCard with unique view-transition-name and tag link', async () => {
    await TestBed.configureTestingModule({
      imports: [ArticleCard],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(ArticleCard);
    fixture.componentRef.setInput('post', {
      title: 'Encélado',
      slug: 'encelado',
      originalPath: '/2025/01/encelado.html',
      date: '2025-01-10T10:00:00Z',
      description: 'Desc',
      excerptHtml: '<p>Desde el subsuelo.</p>',
      isTruncated: true,
      tags: [{ name: 'Ciencia Ficción', slug: 'ciencia-ficcion' }],
      wordCount: 150,
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Encélado');
    expect(el.textContent).toContain('Leer post completo');
    expect(el.querySelector('time')?.getAttribute('datetime')).toBe('2025-01-10T10:00:00Z');
    expect(el.querySelector('a[href="/etiqueta/ciencia-ficcion"]')).not.toBeNull();
    expect(el.querySelector('h2')?.style.viewTransitionName).toBe('post-title-encelado');
  });

  it('renders ArticleHeader with single h1', async () => {
    await TestBed.configureTestingModule({
      imports: [ArticleHeader],
    }).compileComponents();

    const fixture = TestBed.createComponent(ArticleHeader);
    fixture.componentRef.setInput('title', 'Infoxicados');
    fixture.componentRef.setInput('slug', 'infoxicados');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.textContent).toContain('Infoxicados');
    expect(el.textContent).not.toContain('min de lectura');
    expect(el.textContent).not.toContain('palabras');
  });

  it('hides CommentsSection when empty and renders Blogger heading when populated', async () => {
    await TestBed.configureTestingModule({
      imports: [CommentsSection],
      providers: [provideRouter([])],
    }).compileComponents();

    const emptyFixture = TestBed.createComponent(CommentsSection);
    emptyFixture.componentRef.setInput('comments', []);
    emptyFixture.detectChanges();
    expect(emptyFixture.nativeElement.querySelector('section')).toBeNull();

    const populatedFixture = TestBed.createComponent(CommentsSection);
    populatedFixture.componentRef.setInput('comments', [
      {
        id: '1',
        author: 'Lector',
        date: '2020-05-10T12:00:00Z',
        contentHtml: '<p>Excelente texto.</p>',
      },
    ]);
    populatedFixture.detectChanges();
    const el = populatedFixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Comentarios archivados');
    expect(el.textContent).not.toContain('(1)');
    expect(el.querySelector('article header time')?.getAttribute('datetime')).toBe('2020-05-10T12:00:00Z');
  });
});
