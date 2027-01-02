import { ApplicationConfig, inject, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideClientHydration, withEventReplay, withIncrementalHydration } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { consumePostTitleClick, parsePostPath } from './data/slug-utils';

function skipViewTransition(transition: ViewTransition): void {
  transition.ready?.catch(() => undefined);
  transition.finished?.catch(() => undefined);
  transition.skipTransition();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withViewTransitions({
        onViewTransitionCreated({ transition, to }) {
          const fromTitleClick = consumePostTitleClick();
          const router = inject(Router);
          const trigger = router.getCurrentNavigation()?.trigger;
          const prefersReduced =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (prefersReduced || !fromTitleClick || trigger === 'popstate') {
            skipViewTransition(transition);
            return;
          }
          const segments: string[] = [];
          let current: ActivatedRouteSnapshot | null = to;
          while (current) {
            segments.push(...current.url.map((segment) => segment.path));
            current = current.firstChild;
          }
          const targetPath = `/${segments.join('/')}`;
          if (!parsePostPath(targetPath)) {
            skipViewTransition(transition);
          }
        },
      }),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideHttpClient(withFetch()),
    provideClientHydration(withEventReplay(), withIncrementalHydration()),
  ],
};
