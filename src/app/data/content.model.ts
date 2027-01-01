export interface TagRef {
  name: string;
  slug: string;
}

export interface TagSummary extends TagRef {
  count: number;
}

export interface YearSummary {
  year: number;
  count: number;
}

export interface FeedPostItem {
  title: string;
  slug: string;
  originalPath: string;
  date: string;
  description: string;
  excerptHtml: string;
  isTruncated: boolean;
  tags: TagRef[];
  wordCount: number;
}

export interface PostSummary {
  title: string;
  slug: string;
  originalPath: string;
  year: number;
  month: string;
  date: string;
  updated: string;
  description: string;
  tags: TagRef[];
  wordCount: number;
  noindex: boolean;
  draft: boolean;
}

export interface PageSummary {
  title: string;
  slug: string;
  originalPath: string;
  date: string;
  updated: string;
  description: string;
  noindex: boolean;
  draft: boolean;
}

export interface PostNavLink {
  title: string;
  originalPath: string;
}

export interface FullPost {
  title: string;
  slug: string;
  originalPath: string;
  year: number;
  month: string;
  date: string;
  updated: string;
  description: string;
  tags: string[];
  tagSlugs: string[];
  wordCount: number;
  draft: boolean;
  noindex: boolean;
  canonicalUrl: string;
  author: string;
  contentHtml: string;
  commentKey: string;
  commentCount: number;
  prevPost: PostNavLink | null;
  nextPost: PostNavLink | null;
}

export interface StaticPageContent {
  title: string;
  slug: string;
  originalPath: string;
  year: number;
  month: string;
  date: string;
  updated: string;
  description: string;
  tags: string[];
  tagSlugs: string[];
  wordCount: number;
  draft: boolean;
  noindex: boolean;
  canonicalUrl: string;
  author: string;
  contentHtml: string;
}

export interface LegacyComment {
  id: string;
  author: string;
  date: string;
  contentHtml: string;
  inReplyTo: string | null;
}

export interface PaginationMeta {
  totalPages: number;
  totalPosts: number;
  pageSize: number;
}

export interface SiteIndex {
  canonicalOrigin: string;
  title: string;
  description: string;
  totalPosts: number;
  totalPages: number;
  pageSize: number;
  years: YearSummary[];
  tags: TagSummary[];
  pages: PageSummary[];
  posts: PostSummary[];
}
