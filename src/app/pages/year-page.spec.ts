import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { YearPage } from './year-page';
import { ContentStore } from '../data/content-store';

describe('YearPage', () => {
  it('renders year heading, post links, and adjacent year navigation', async () => {
    ensureTestBed();
    const paramMap$ = new BehaviorSubject(convertToParamMap({ year: '2025' }));
    const data$ = new BehaviorSubject({
      posts: [
        {
          title: 'Entrada 2025',
          slug: 'entrada-2025',
          originalPath: '/2025/02/entrada-2025.html',
          year: 2025,
          month: '02',
          date: '2025-02-10T10:00:00Z',
          updated: '2025-02-10T10:00:00Z',
          description: 'Desc',
          tags: [],
          wordCount: 55,
        },
      ],
    });
    const mockStore = {
      getYears: () => [
        { year: 2026, count: 4 },
        { year: 2025, count: 1 },
        { year: 2024, count: 3 },
      ],
      getAdjacentYears: () => ({ prev: 2024, next: 2026 }),
    };

    await TestBed.configureTestingModule({
      imports: [YearPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable(), data: data$.asObservable() },
        },
        { provide: ContentStore, useValue: mockStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(YearPage);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('2025');
    expect(el.querySelector('a[href="/2025/02/entrada-2025.html"]')?.textContent).toContain('Entrada 2025');
    expect(el.querySelector('a[href="/2024"]')).not.toBeNull();
    expect(el.querySelector('a[href="/2026"]')).not.toBeNull();
  });
});
