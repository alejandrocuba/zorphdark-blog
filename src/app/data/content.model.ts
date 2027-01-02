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
  titleHtml?: string;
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
  titleHtml?: string;
  slug: string;
  originalPath: string;
  year: number;
  month: string;
  date: string;
  updated: string;
  description: string;
  excerptHtml?: string;
  isTruncated?: boolean;
  tags: TagRef[];
  wordCount: number;
}

export interface PageSummary {
  title: string;
  slug: string;
  originalPath: string;
  date: string;
  updated: string;
  description: string;
}

export interface PostNavLink {
  title: string;
  titleHtml?: string;
  originalPath: string;
  year?: number;
}

export interface FullPost {
  title: string;
  titleHtml?: string;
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
  canonicalUrl: string;
  author: string;
  contentHtml: string;
  commentKey: string;
  commentCount: number;
  adjacent?: { prev: PostNavLink | null; next: PostNavLink | null };
  related?: PostNavLink[];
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
  canonicalUrl: string;
  author: string;
  contentHtml: string;
}

export interface LegacyComment {
  id: string;
  author: string;
  date: string;
  contentHtml: string;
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
}
