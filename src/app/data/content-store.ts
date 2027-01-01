import { Injectable, inject, TransferState, makeStateKey } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import generatedIndex from './generated-index.json';
import { CONTENT_LOADER } from './content-loader';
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
 * Provides tiny site metadata synchronously (years, tags, pages, pagination)
 * and lazily loads post summaries, feed chunks, articles, and legacy comments
 * via `CONTENT_LOADER` (server disk) or `HttpClient` (browser), with TransferState hydration.
 */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly http = inject(HttpClient);
  private readonly transferState = inject(TransferState);
  private readonly serverLoader = inject(CONTENT_LOADER, { optional: true });
  private postsIndexCache: PostSummary[] | null = null;
  private postsIndexPromise: Promise<PostSummary[]> | null = null;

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

  async ensurePostsIndex(): Promise<PostSummary[]> {
    if (this.postsIndexCache) {
      return this.postsIndexCache;
    }
    if (this.postsIndexPromise) {
      return this.postsIndexPromise;
    }
    this.postsIndexPromise = this.loadJson<PostSummary[]>(
      'public/data/posts-index.json',
      '/data/posts-index.json',
    )
      .then((list) => {
        this.postsIndexCache = list;
        return list;
      })
      .catch((err) => {
        this.postsIndexPromise = null;
        throw err;
      });
    return this.postsIndexPromise;
  }

  async getPostsByYear(year: number): Promise<PostSummary[]> {
    try {
      return await this.loadJson<PostSummary[]>(
        `public/data/years/${year}.json`,
        `/data/years/${year}.json`,
      );
    } catch {
      return [];
    }
  }

  async getPostsByTagSlug(tagSlug: string): Promise<PostSummary[]> {
    try {
      return await this.loadJson<PostSummary[]>(
        `public/data/tags/${tagSlug}.json`,
        `/data/tags/${tagSlug}.json`,
      );
    } catch {
      return [];
    }
  }

  async getAdjacentPosts(originalPath: string): Promise<{ prev: PostNavLink | null; next: PostNavLink | null }> {
    const posts = await this.ensurePostsIndex();
    const idx = posts.findIndex((p) => p.originalPath === originalPath);
    if (idx === -1) {
      return { prev: null, next: null };
    }
    // `posts` is sorted newest-first, so idx + 1 is older (previous) and idx - 1 is newer (next).
    const older = idx + 1 < posts.length ? posts[idx + 1] : null;
    const newer = idx > 0 ? posts[idx - 1] : null;
    return {
      prev: older ? { title: older.title, originalPath: older.originalPath } : null,
      next: newer ? { title: newer.title, originalPath: newer.originalPath } : null,
    };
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

    if (this.serverLoader) {
      const parsed = await this.serverLoader<T>(serverRelativePath, browserUrl);
      this.transferState.set(stateKey, parsed);
      return parsed;
    }

    return firstValueFrom(this.http.get<T>(browserUrl));
  }
}
