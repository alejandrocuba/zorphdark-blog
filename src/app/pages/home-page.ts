import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ContentStore } from '../data/content-store';
import type { FeedPostItem } from '../data/content.model';
import { CANONICAL_ORIGIN } from '../data/slug-utils';
import { SeoMeta } from '../layout/seo-meta';
import { ArticleCard } from '../ui/article-card';

@Component({
  selector: 'zd-home-page',
  standalone: true,
  imports: [ArticleCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (heroPost(); as lead) {
      <section class="zd-hero-backdrop flex min-h-[calc(100svh-var(--zd-header-height))] flex-col justify-between pt-8 pb-12 sm:pt-14 sm:pb-16">
        <img
          src="/images/hero-home.webp"
          alt=""
          width="1344"
          height="756"
          fetchpriority="high"
          decoding="async"
          class="zd-hero-image"
        />
        <div class="zd-hero-scrim" aria-hidden="true"></div>

        <div class="zd-reading-lane relative z-10 my-auto py-8">
          <zd-article-card [post]="lead" [useH1]="true" />
        </div>

        <div class="relative z-10 flex justify-center pt-4">
          <a
            href="#entradas-recientes"
            (click)="scrollToRecent($event)"
            aria-label="Desplazarse a más entradas"
            class="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)]"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </a>
        </div>
      </section>
    } @else {
      <section class="zd-reading-lane py-16">
        <h1 class="zd-display-title">ZorphDark</h1>
        <p class="mt-4 text-base text-[var(--zd-text-secondary)]">...liberando ideas posteriores a esta década</p>
      </section>
    }

    <section #recentSection id="entradas-recientes" aria-label="Entradas recientes" class="zd-reading-lane py-10">
      <div class="flex flex-col">
        @for (post of feedPosts(); track post.originalPath; let isLast = $last) {
          <div class="py-12">
            <zd-article-card [post]="post" />
          </div>
          @if (!isLast) {
            <hr />
          }
        }
      </div>

      @if (loadError()) {
        <p class="mt-6 text-base text-[var(--zd-danger-text)]">{{ loadError() }}</p>
      }

      @if (hasMore()) {
        <div #sentinel class="mt-10 flex flex-col items-center gap-4 border-t border-[var(--zd-border-hairline)] pt-10">
          <button
            type="button"
            (click)="loadNextPage()"
            [disabled]="isLoading()"
            class="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--zd-border-strong)] bg-[var(--zd-bg-surface)] px-7 py-2.5 text-base text-[var(--zd-text-primary)] transition-colors hover:border-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage)] disabled:opacity-60"
          >
            @if (isLoading()) {
              Cargando…
            } @else {
              Cargar más
            }
          </button>
          <p class="text-base text-[var(--zd-text-secondary)]">
            Mostrando {{ posts().length }} de {{ totalPosts }} entradas
          </p>
        </div>
      }
    </section>
  `,
})
export class HomePage implements OnInit, AfterViewInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly doc = inject(DOCUMENT);
  private readonly recentSectionRef = viewChild<ElementRef<HTMLElement>>('recentSection');
  private readonly sentinelRef = viewChild<ElementRef<HTMLElement>>('sentinel');

  private observer: IntersectionObserver | null = null;
  private readonly loadedPages = new Set<number>();
  private loadingLock = false;
  readonly pagination = this.store.getPaginationMeta();
  readonly totalPosts = this.pagination.totalPosts;

  readonly posts = signal<FeedPostItem[]>([]);
  readonly currentPage = signal(1);
  readonly hasMore = signal(this.pagination.totalPages > 1);
  readonly isLoading = signal(false);
  readonly loadError = signal('');

  scrollToRecent(event: MouseEvent): void {
    event.preventDefault();
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const target = this.recentSectionRef()?.nativeElement;
    if (!target) {
      return;
    }
    const view = this.doc.defaultView;
    const prefersReduced =
      typeof view?.matchMedia === 'function' &&
      view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  }

  heroPost(): FeedPostItem | null {
    const list = this.posts();
    return list.length > 0 ? list[0] : null;
  }

  feedPosts(): FeedPostItem[] {
    const list = this.posts();
    return list.length > 1 ? list.slice(1) : [];
  }

  constructor() {
    const preloaded = (this.route.snapshot.data['initialPosts'] as FeedPostItem[] | undefined) ?? [];
    if (preloaded.length > 0) {
      this.loadedPages.add(1);
      this.posts.set(preloaded);
      this.currentPage.set(1);
      this.hasMore.set(this.pagination.totalPages > 1);
    }
  }

  async ngOnInit(): Promise<void> {
    this.seo.update({
      title: 'ZorphDark — ...liberando ideas posteriores a esta década',
      description:
        '...liberando ideas posteriores a esta década. Microensayos, ciencia ficción, tecnología y reflexiones por Alejandro Cuba Ruiz.',
      path: '/',
      type: 'website',
      noindex: false,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'ZorphDark',
        url: `${CANONICAL_ORIGIN}/`,
        description: '...liberando ideas posteriores a esta década',
        inLanguage: 'es',
        author: {
          '@type': 'Person',
          name: 'Alejandro Cuba Ruiz',
        },
      },
    });

    if (this.posts().length === 0) {
      await this.loadInitialPage();
    }
  }

  ngAfterViewInit(): void {
    this.setupObserver();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  async loadInitialPage(): Promise<void> {
    this.isLoading.set(true);
    try {
      const items = await this.store.loadFeedPage(1);
      this.loadedPages.clear();
      this.loadedPages.add(1);
      this.posts.set(items);
      this.currentPage.set(1);
      this.hasMore.set(this.pagination.totalPages > 1);
      this.loadError.set('');
    } catch {
      this.loadError.set('No se pudieron cargar las entradas recientes.');
    } finally {
      this.isLoading.set(false);
    }
  }

  async loadNextPage(): Promise<void> {
    if (this.loadingLock || this.isLoading() || !this.hasMore()) {
      return;
    }
    const nextPage = this.currentPage() + 1;
    if (this.loadedPages.has(nextPage)) {
      return;
    }
    this.loadingLock = true;
    this.isLoading.set(true);
    this.loadError.set('');
    try {
      const more = await this.store.loadFeedPage(nextPage);
      this.loadedPages.add(nextPage);
      this.posts.update((existing) => [...existing, ...more]);
      this.currentPage.set(nextPage);
      this.hasMore.set(nextPage < this.pagination.totalPages && more.length > 0);
    } catch {
      this.loadError.set('No se pudo cargar la siguiente página. Intenta de nuevo.');
    } finally {
      this.isLoading.set(false);
      this.loadingLock = false;
    }
  }

  private setupObserver(): void {
    if (!isPlatformBrowser(this.platformId) || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const el = this.sentinelRef()?.nativeElement;
    if (!el) {
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !this.loadingLock) {
          void this.loadNextPage();
        }
      },
      { rootMargin: '0px 0px 120px 0px' },
    );
    this.observer.observe(el);
  }
}
