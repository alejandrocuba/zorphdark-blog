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
      <section
        class="zd-hero-backdrop relative grid"
        [class.transition-[grid-template-rows]]="heroReady()"
        [class.duration-[600ms]]="heroReady()"
        [class.ease-[cubic-bezier(0.22,1,0.36,1)]]="heroReady()"
        [class.min-h-[calc(100svh-var(--zd-header-height))]]="heroSpacerPx() === null"
        [class.grid-rows-[1fr_auto_1fr]]="heroSpacerPx() === null"
        [style.grid-template-rows]="heroGridRows()"
      >
        <img
          src="/images/hero-home.webp"
          alt=""
          width="1344"
          height="756"
          fetchpriority="high"
          decoding="async"
          class="zd-hero-image will-change-[opacity,transform]"
          [class.transition-[opacity,transform]]="heroReady()"
          [class.duration-[600ms]]="heroReady()"
          [class.ease-[cubic-bezier(0.22,1,0.36,1)]]="heroReady()"
          [class.!opacity-0]="scrolled()"
          [class.scale-[1.03]]="scrolled()"
        />
        <div
          class="zd-hero-scrim will-change-[opacity]"
          [class.transition-opacity]="heroReady()"
          [class.duration-[600ms]]="heroReady()"
          [class.ease-[cubic-bezier(0.22,1,0.36,1)]]="heroReady()"
          [class.opacity-0]="scrolled()"
          aria-hidden="true"
        ></div>

        <div class="min-h-0 overflow-hidden" aria-hidden="true"></div>

        <div #heroPostWrap class="zd-reading-lane relative z-10 py-12">
          <zd-article-card [post]="lead" [useH1]="true" />
        </div>

        <div
          class="relative z-10 flex min-h-0 items-end justify-center overflow-hidden will-change-[opacity]"
          [class.transition-opacity]="heroReady()"
          [class.duration-[450ms]]="heroReady()"
          [class.ease-[cubic-bezier(0.22,1,0.36,1)]]="heroReady()"
          [class.opacity-100]="!scrolled()"
          [class.opacity-0]="scrolled()"
          [class.pointer-events-none]="scrolled()"
          [attr.inert]="scrolled() ? '' : null"
        >
          <a
            href="#entradas-recientes"
            (click)="scrollToRecent($event)"
            aria-label="Desplazarse a más posts"
            class="mb-6 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)]"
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

    <section #recentSection id="entradas-recientes" aria-label="Posts recientes" class="zd-reading-lane pb-10">
      @if (feedPosts().length > 0) {
        <hr
          class="will-change-[opacity]"
          [class.transition-opacity]="heroReady()"
          [class.duration-[600ms]]="heroReady()"
          [class.ease-[cubic-bezier(0.22,1,0.36,1)]]="heroReady()"
          [class.opacity-0]="!scrolled()"
          [class.opacity-100]="scrolled()"
        />
      }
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
        <div class="mt-8 flex flex-col items-center gap-3 text-center">
          <p class="m-0 text-base text-[var(--zd-danger-text)]">{{ loadError() }}</p>
          <button
            type="button"
            (click)="loadNextPage()"
            class="inline-flex min-h-11 items-center justify-center rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-strong)] bg-[var(--zd-bg-surface)] px-5 py-2 text-base text-[var(--zd-text-primary)] transition-colors hover:border-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage)]"
          >
            Reintentar
          </button>
        </div>
      }

      @if (hasMore()) {
        <div #sentinel class="mt-10 flex flex-col items-center gap-3 py-8">
          @if (isLoading()) {
            <div role="status" aria-live="polite" class="inline-flex min-h-11 items-center gap-2.5 text-base text-[var(--zd-text-secondary)]">
              <span
                aria-hidden="true"
                class="h-4 w-4 rounded-full border-2 border-[var(--zd-border-strong)] border-t-[var(--zd-accent-sage)] motion-safe:animate-spin"
              ></span>
              <span>Cargando más posts…</span>
            </div>
          }
          <p class="m-0 text-sm tabular-nums text-[var(--zd-text-secondary)]">
            Mostrando {{ posts().length }} de {{ totalPosts }} posts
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
  private readonly heroPostWrapRef = viewChild<ElementRef<HTMLElement>>('heroPostWrap');
  private readonly recentSectionRef = viewChild<ElementRef<HTMLElement>>('recentSection');
  private readonly sentinelRef = viewChild<ElementRef<HTMLElement>>('sentinel');

  private observer: IntersectionObserver | null = null;
  private scrollListener: (() => void) | null = null;
  private resizeListener: (() => void) | null = null;
  private readonly loadedPages = new Set<number>();
  private loadingLock = false;
  readonly pagination = this.store.getPaginationMeta();
  readonly totalPosts = this.pagination.totalPosts;

  readonly posts = signal<FeedPostItem[]>([]);
  readonly currentPage = signal(1);
  readonly hasMore = signal(this.pagination.totalPages > 1);
  readonly isLoading = signal(false);
  readonly loadError = signal('');
  readonly scrolled = signal(false);
  readonly heroSpacerPx = signal<number | null>(null);
  readonly heroReady = signal(false);
  private readyRafId: number | null = null;

  heroGridRows(): string | null {
    const spacer = this.heroSpacerPx();
    if (spacer === null) {
      return null;
    }
    const edge = this.scrolled() ? '0px' : `${spacer}px`;
    return `${edge} auto ${edge}`;
  }

  scrollToRecent(event: MouseEvent): void {
    event.preventDefault();
    const wasCollapsed = this.scrolled();
    this.scrolled.set(true);
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const view = this.doc.defaultView;
    const target = this.recentSectionRef()?.nativeElement.querySelector('h2');
    if (!view || !target) {
      return;
    }
    const prefersReduced =
      typeof view.matchMedia === 'function' &&
      view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const measuredSpacer = this.heroSpacerPx();
    const spacerCollapse = wasCollapsed
      ? 0
      : measuredSpacer !== null
        ? measuredSpacer * 2
        : 0;
    const headerOffset = 24;
    const targetY = Math.max(
      0,
      target.getBoundingClientRect().top + view.scrollY - spacerCollapse - headerOffset,
    );
    view.scrollTo({ top: targetY, behavior: prefersReduced ? 'auto' : 'smooth' });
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
      title: 'ZorphDark - Liberando ideas posteriores a esta década',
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
    if (isPlatformBrowser(this.platformId)) {
      const updateHeroSpacer = () => {
        const postEl = this.heroPostWrapRef()?.nativeElement;
        const headerEl = this.doc.querySelector('header');
        if (!postEl) {
          return;
        }
        const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 56;
        const slack = Math.max(0, window.innerHeight - headerHeight - postEl.getBoundingClientRect().height);
        this.heroSpacerPx.set(Math.round(slack / 2));
      };
      const updateScrollFlags = () => {
        this.scrolled.set(window.scrollY > 16);
      };
      updateHeroSpacer();
      updateScrollFlags();
      this.readyRafId = requestAnimationFrame(() => {
        this.readyRafId = requestAnimationFrame(() => {
          this.heroReady.set(true);
          this.readyRafId = null;
        });
      });
      this.resizeListener = updateHeroSpacer;
      this.scrollListener = updateScrollFlags;
      window.addEventListener('resize', this.resizeListener, { passive: true });
      window.addEventListener('scroll', this.scrollListener, { passive: true });
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.readyRafId !== null && isPlatformBrowser(this.platformId)) {
      cancelAnimationFrame(this.readyRafId);
      this.readyRafId = null;
    }
    if (this.scrollListener && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.scrollListener);
      this.scrollListener = null;
    }
    if (this.resizeListener && isPlatformBrowser(this.platformId)) {
      window.removeEventListener('resize', this.resizeListener);
      this.resizeListener = null;
    }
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
      this.loadError.set('No se pudieron cargar los posts recientes.');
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
      this.rearmObserver();
    }
  }

  private rearmObserver(): void {
    const el = this.sentinelRef()?.nativeElement;
    if (!this.observer || !el || !this.hasMore()) {
      return;
    }
    this.observer.unobserve(el);
    this.observer.observe(el);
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
      { rootMargin: '0px 0px 400px 0px' },
    );
    this.observer.observe(el);
  }
}
