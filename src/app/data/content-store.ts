import { Injectable, inject, PLATFORM_ID, TransferState, makeStateKey } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import generatedIndex from './generated-index.json';
import type {
  FeedPostItem,
  FullPost,
  LegacyComment,
  PaginationMeta,
  PostNavLink,
  PostSummary,
  SiteIndex,
  StaticPageContent,
  TagSummary,
  YearSummary,
} from './content.model';

/**
 * Provides compact index metadata synchronously (zero post bodies in main bundle)
 * and loads paginated feed chunks, individual articles, and legacy comments on demand
 * in the browser or directly from disk during SSG prerendering.
 * Uses Angular TransferState so SSR-loaded data hydrates synchronously with CLS = 0.
 */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly transferState = inject(TransferState);
  readonly index: SiteIndex = generatedIndex as SiteIndex;

  getYears(): YearSummary[] {
    return this.index.years;
  }

  getTags(): TagSummary[] {
    return this.index.tags;
  }

  getPaginationMeta(): PaginationMeta {
    return {
      totalPages: this.index.totalPages,
      totalPosts: this.index.totalPosts,
      pageSize: this.index.pageSize,
    };
  }

  getPostsByYear(year: number): PostSummary[] {
    return this.index.posts.filter((p) => p.year === year);
  }

  getPostsByTagSlug(tagSlug: string): PostSummary[] {
    return this.index.posts.filter((p) => p.tags.some((t) => t.slug === tagSlug));
  }

  findTag(tagSlug: string): TagSummary | undefined {
    return this.index.tags.find((t) => t.slug === tagSlug);
  }

  getAdjacentYears(year: number): { prev: number | null; next: number | null } {
    const sortedAsc = [...this.index.years].map((y) => y.year).sort((a, b) => a - b);
    const idx = sortedAsc.indexOf(year);
    if (idx === -1) {
      return { prev: null, next: null };
    }
    return {
      prev: idx > 0 ? sortedAsc[idx - 1] : null,
      next: idx + 1 < sortedAsc.length ? sortedAsc[idx + 1] : null,
    };
  }

  getAdjacentPosts(originalPath: string): { prev: PostNavLink | null; next: PostNavLink | null } {
    const idx = this.index.posts.findIndex((p) => p.originalPath === originalPath);
    if (idx === -1) {
      return { prev: null, next: null };
    }
    // `index.posts` is sorted newest-first, so idx + 1 is older (previous) and idx - 1 is newer (next).
    const older = idx + 1 < this.index.posts.length ? this.index.posts[idx + 1] : null;
    const newer = idx > 0 ? this.index.posts[idx - 1] : null;
    return {
      prev: older ? { title: older.title, originalPath: older.originalPath } : null,
      next: newer ? { title: newer.title, originalPath: newer.originalPath } : null,
    };
  }

  readCachedFeedPage(pageNumber: number): FeedPostItem[] | null {
    const stateKey = makeStateKey<FeedPostItem[]>(`zd:/data/page-${pageNumber}.json`);
    if (this.transferState.hasKey(stateKey)) {
      const cached = this.transferState.get(stateKey, []);
      this.transferState.remove(stateKey);
      return cached;
    }
    return null;
  }

  async loadFeedPage(pageNumber: number): Promise<FeedPostItem[]> {
    return this.loadJson<FeedPostItem[]>(`public/data/page-${pageNumber}.json`, `/data/page-${pageNumber}.json`);
  }

  async loadPost(year: string, month: string, slug: string): Promise<FullPost | null> {
    try {
      return await this.loadJson<FullPost>(
        `public/data/posts/${year}-${month}-${slug}.json`,
        `/data/posts/${year}-${month}-${slug}.json`,
      );
    } catch {
      return null;
    }
  }

  async loadPage(slug: string): Promise<StaticPageContent | null> {
    try {
      return await this.loadJson<StaticPageContent>(
        `public/data/pages/${slug}.json`,
        `/data/pages/${slug}.json`,
      );
    } catch {
      return null;
    }
  }

  async loadComments(commentKey: string): Promise<LegacyComment[]> {
    try {
      return await this.loadJson<LegacyComment[]>(
        `public/data/comments/${commentKey}.json`,
        `/data/comments/${commentKey}.json`,
      );
    } catch {
      return [];
    }
  }

  private async loadJson<T>(serverRelativePath: string, browserUrl: string): Promise<T> {
    const stateKey = makeStateKey<T>(`zd:${browserUrl}`);
    if (this.transferState.hasKey(stateKey)) {
      const cached = this.transferState.get(stateKey, undefined as unknown as T);
      this.transferState.remove(stateKey);
      return cached;
    }

    if (isPlatformServer(this.platformId)) {
      const fs = await import('node:fs/promises');
      const path = await import('node:path');
      const fullPath = path.resolve(process.cwd(), serverRelativePath);
      const raw = await fs.readFile(fullPath, 'utf-8');
      const parsed = JSON.parse(raw) as T;
      this.transferState.set(stateKey, parsed);
      return parsed;
    }

    return firstValueFrom(this.http.get<T>(browserUrl));
  }
}
