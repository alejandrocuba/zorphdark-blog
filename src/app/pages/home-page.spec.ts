import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { HomePage } from './home-page';
import { ContentStore } from '../data/content-store';

describe('HomePage Infinite Scroll signals', () => {
  it('loads page 1 and appends page 2 via loadNextPage()', async () => {
    ensureTestBed();
    const mockStore = {
      getPaginationMeta: () => ({ totalPages: 2, totalPosts: 13, pageSize: 12 }),
      loadFeedPage: vi.fn(async (page: number) =>
        page === 1
          ? Array.from({ length: 12 }, (_, i) => ({
              title: `Post ${i + 1}`,
              slug: `post-${i + 1}`,
              originalPath: `/2025/01/post-${i + 1}.html`,
              date: '2025-01-01T00:00:00Z',
              description: 'Desc',
              excerptHtml: '<p>Text</p>',
              isTruncated: false,
              tags: [],
              wordCount: 10,
            }))
          : [
              {
                title: 'Post 13',
                slug: 'post-13',
                originalPath: '/2025/01/post-13.html',
                date: '2024-12-31T00:00:00Z',
                description: 'Desc',
                excerptHtml: '<p>More</p>',
                isTruncated: false,
                tags: [],
                wordCount: 12,
              },
            ],
      ),
    };

    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), { provide: ContentStore, useValue: mockStore }],
    }).compileComponents();

    const fixture = TestBed.createComponent(HomePage);
    const comp = fixture.componentInstance;
    await comp.loadInitialPage();
    expect(comp.posts().length).toBe(12);
    expect(comp.currentPage()).toBe(1);
    expect(comp.hasMore()).toBe(true);

    await comp.loadNextPage();
    expect(comp.posts().length).toBe(13);
    expect(comp.currentPage()).toBe(2);
    expect(comp.hasMore()).toBe(false);
    expect(mockStore.loadFeedPage).toHaveBeenCalledWith(2);
  });
});
