import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { ArticleCard } from './article-card';
import { ArticleHeader } from './article-header';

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
    expect(el.textContent).toContain('Leer entrada completa');
    expect(el.querySelector('a[href="/etiqueta/ciencia-ficcion"]')).not.toBeNull();
    expect(el.querySelector('h2')?.style.viewTransitionName).toBe('post-title-encelado');
  });

  it('renders ArticleHeader with single h1 and time element', async () => {
    await TestBed.configureTestingModule({
      imports: [ArticleHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(ArticleHeader);
    fixture.componentRef.setInput('title', 'Infoxicados');
    fixture.componentRef.setInput('slug', 'infoxicados');
    fixture.componentRef.setInput('year', 2024);
    fixture.componentRef.setInput('date', '2024-06-15T12:00:00Z');
    fixture.componentRef.setInput('wordCount', 42);
    fixture.componentRef.setInput('tags', [{ name: 'ideas', slug: 'ideas' }]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('time')?.getAttribute('datetime')).toBe('2024-06-15T12:00:00Z');
    expect(el.textContent).toContain('42 palabras');
  });
});
