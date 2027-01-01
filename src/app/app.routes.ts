import { Routes, UrlMatcher, UrlSegment } from '@angular/router';
import { HomePage } from './pages/home-page';
import { PostPage } from './pages/post-page';
import { StaticPage } from './pages/static-page';
import { YearPage } from './pages/year-page';
import { TagPage } from './pages/tag-page';
import { ArchivePage } from './pages/archive-page';
import { NotFoundPage } from './pages/not-found-page';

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
  { path: '', component: HomePage, pathMatch: 'full' },
  { path: 'archivo', component: ArchivePage },
  { path: 'etiqueta/:tag', component: TagPage },
  { matcher: staticHtmlMatcher, component: StaticPage },
  { matcher: postHtmlMatcher, component: PostPage },
  { matcher: yearMatcher, component: YearPage },
  { path: '404', component: NotFoundPage },
  { path: '**', component: NotFoundPage },
];
