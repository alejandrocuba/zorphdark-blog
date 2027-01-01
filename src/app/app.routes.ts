import { inject } from '@angular/core';
import { ResolveFn, Routes, UrlMatcher, UrlSegment } from '@angular/router';
import { ContentStore } from './data/content-store';
import type {
  FeedPostItem,
  FullPost,
  LegacyComment,
  PostNavLink,
  PostSummary,
  StaticPageContent,
} from './data/content.model';

export interface ResolvedPost {
  post: FullPost | null;
  adjacent: { prev: PostNavLink | null; next: PostNavLink | null };
  comments: LegacyComment[];
}

export const homeFeedResolver: ResolveFn<FeedPostItem[]> = async () => {
  const store = inject(ContentStore);
  try {
    return await store.loadFeedPage(1);
  } catch {
    return [];
  }
};

export const postResolver: ResolveFn<ResolvedPost> = async (route) => {
  const store = inject(ContentStore);
  const year = route.paramMap.get('year') || '';
  const month = route.paramMap.get('month') || '';
  const slug = (route.paramMap.get('slug') || '').replace(/\.html$/, '');
  const post = await store.loadPost(year, month, slug);
  if (!post) {
    return { post: null, adjacent: { prev: null, next: null }, comments: [] };
  }
  const comments = post.commentCount > 0 ? await store.loadComments(post.commentKey) : [];
  const adjacent = post.adjacent ?? { prev: null, next: null };
  return { post, adjacent, comments };
};

export const staticPageResolver: ResolveFn<StaticPageContent | null> = async (route) => {
  const store = inject(ContentStore);
  const slug = (route.paramMap.get('slug') || '').replace(/\.html$/, '');
  return store.loadPage(slug);
};

export const yearPostsResolver: ResolveFn<PostSummary[]> = async (route) => {
  const store = inject(ContentStore);
  const yearNum = Number(route.paramMap.get('year'));
  return Number.isFinite(yearNum) ? store.getPostsByYear(yearNum) : [];
};

export const tagPostsResolver: ResolveFn<PostSummary[]> = async (route) => {
  const store = inject(ContentStore);
  const slug = route.paramMap.get('tag') || '';
  return slug ? store.getPostsByTagSlug(slug) : [];
};

export const postHtmlMatcher: UrlMatcher = (segments: UrlSegment[]) => {
  if (
    segments.length === 3 &&
    /^\d{4}$/.test(segments[0].path) &&
    /^\d{2}$/.test(segments[1].path) &&
    segments[2].path.endsWith('.html')
  ) {
    return {
      consumed: segments,
      posParams: {
        year: segments[0],
        month: segments[1],
        slug: segments[2],
      },
    };
  }
  return null;
};

export const staticHtmlMatcher: UrlMatcher = (segments: UrlSegment[]) => {
  if (
    segments.length === 2 &&
    segments[0].path === 'p' &&
    segments[1].path.endsWith('.html')
  ) {
    return {
      consumed: segments,
      posParams: {
        slug: segments[1],
      },
    };
  }
  return null;
};

export const yearMatcher: UrlMatcher = (segments: UrlSegment[]) => {
  if (segments.length === 1 && /^\d{4}$/.test(segments[0].path)) {
    return {
      consumed: segments,
      posParams: {
        year: segments[0],
      },
    };
  }
  return null;
};

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home-page').then((m) => m.HomePage),
    pathMatch: 'full',
    resolve: { initialPosts: homeFeedResolver },
  },
  {
    path: 'archivo',
    loadComponent: () => import('./pages/archive-page').then((m) => m.ArchivePage),
  },
  {
    path: 'etiqueta/:tag',
    loadComponent: () => import('./pages/tag-page').then((m) => m.TagPage),
    resolve: { posts: tagPostsResolver },
  },
  {
    matcher: staticHtmlMatcher,
    loadComponent: () => import('./pages/static-page').then((m) => m.StaticPage),
    resolve: { page: staticPageResolver },
  },
  {
    matcher: postHtmlMatcher,
    loadComponent: () => import('./pages/post-page').then((m) => m.PostPage),
    resolve: { resolved: postResolver },
  },
  {
    matcher: yearMatcher,
    loadComponent: () => import('./pages/year-page').then((m) => m.YearPage),
    resolve: { posts: yearPostsResolver },
  },
  {
    path: '404',
    loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
  },
];
