import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormField, form } from '@angular/forms/signals';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ContentStore } from '../data/content-store';
import { SeoMeta } from '../layout/seo-meta';

interface PagefindResultItem {
  url: string;
  excerpt: string;
  meta?: { title?: string };
}

interface PagefindModule {
  init?: () => Promise<void>;
  search: (query: string) => Promise<{
    results: Array<{ data: () => Promise<PagefindResultItem> }>;
  }>;
}

@Component({
  selector: 'zd-archive-page',
  standalone: true,
  imports: [RouterLink, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="zd-reading-lane py-12 sm:py-16">
      <header class="mb-8">
        <h1 class="zd-display-title m-0">Archivo</h1>
        <p class="mt-3 text-base text-[var(--zd-text-secondary)]">
          {{ totalPosts }} posts publicados entre {{ minYear }} y {{ maxYear }}
        </p>
      </header>

      <div class="mb-12">
        <search>
          <form
            toolname="search_archive"
            tooldescription="Search posts in the ZorphDark literary blog archive by title, content, or tag."
            toolautosubmit
            (submit)="onSearchSubmit($event)"
          >
            <label for="zd-archive-search" class="sr-only">Buscar posts por título, contenido o etiqueta</label>
            <div class="relative">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                aria-hidden="true"
                class="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[var(--zd-text-muted)]"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" stroke-linecap="round" />
              </svg>
              <input
                #searchInput
                id="zd-archive-search"
                name="query"
                type="search"
                autocomplete="off"
                placeholder="Buscar por título, contenido o etiqueta…"
                toolparamdescription="Keywords to match against post titles, body text, or tags."
                [formField]="searchForm.query"
                class="min-h-11 w-full rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-hairline)] bg-[var(--zd-bg-surface)] py-2.5 ps-10 pe-4 text-base text-[var(--zd-text-primary)] placeholder:text-[var(--zd-text-muted)] transition-colors focus:border-[var(--zd-accent-sage)]"
              />
            </div>
          </form>
        </search>

        @if (statusMessage()) {
          <p role="status" aria-live="polite" class="mt-3 mb-0 text-sm text-[var(--zd-text-secondary)]">
            {{ statusMessage() }}
          </p>
        }

        @if (results().length > 0) {
          <ul class="m-0 mt-4 flex list-none flex-col divide-y divide-[var(--zd-border-hairline)] p-0">
            @for (item of results(); track item.url) {
              <li>
                <a
                  [href]="resultHref(item.url)"
                  class="group block py-3 text-[var(--zd-text-primary)] no-underline hover:no-underline"
                >
                  <div class="text-base font-medium transition-colors group-hover:text-[var(--zd-accent-sage)] group-hover:underline group-hover:underline-offset-4">{{ item.meta?.title || item.url }}</div>
                  @if (item.excerpt) {
                    <p
                      class="zd-search-excerpt mt-1 mb-0 line-clamp-2 text-sm text-[var(--zd-text-secondary)]"
                      [innerHTML]="highlightExcerpt(item.excerpt, query())"
                    ></p>
                  }
                </a>
              </li>
            }
          </ul>
        }
      </div>

      <nav aria-labelledby="archive-years-heading" class="mb-20">
        <h2 id="archive-years-heading" class="zd-eyebrow-heading m-0 mb-5">
          Filtrar por año
        </h2>
        <ol class="m-0 list-none p-0">
          @for (entry of years; track entry.year; let isLast = $last) {
            <li class="relative">
              <span
                aria-hidden="true"
                class="absolute start-0 top-0 w-px bg-[var(--zd-border-hairline)]"
                [class.bottom-0]="!isLast"
                [class.h-1/2]="isLast"
              ></span>
              <a
                [routerLink]="'/' + entry.year"
                class="group grid min-h-11 grid-cols-[1rem_4rem_1fr_4.5rem] items-center gap-x-3 text-[var(--zd-text-primary)] transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline sm:gap-x-5"
              >
                <span
                  aria-hidden="true"
                  class="h-px w-full bg-[var(--zd-border-hairline)] transition-colors group-hover:bg-[var(--zd-accent-sage)]"
                ></span>
                <time [attr.datetime]="entry.year" class="text-base font-medium leading-none tabular-nums">
                  {{ entry.year }}
                </time>
                <span class="relative h-2 overflow-hidden bg-[var(--zd-bg-subtle)]" aria-hidden="true">
                  <span
                    class="block h-full bg-[var(--zd-border-strong)] transition-colors duration-150 group-hover:bg-[var(--zd-accent-sage)]"
                    [style.width.%]="yearBarPercent(entry.count)"
                  ></span>
                </span>
                <span class="whitespace-nowrap text-right text-sm tabular-nums text-[var(--zd-text-secondary)] transition-colors group-hover:text-[var(--zd-accent-sage)]">
                  {{ entry.count }} {{ entry.count === 1 ? 'post' : 'posts' }}
                </span>
              </a>
            </li>
          }
        </ol>
      </nav>

      <nav aria-labelledby="archive-tags-heading">
        <h2 id="archive-tags-heading" class="zd-eyebrow-heading m-0 mb-5">
          Filtrar por etiqueta
        </h2>
        <ul class="m-0 grid list-none grid-cols-1 gap-x-12 gap-y-1 p-0 sm:grid-cols-2">
          @for (tag of tags; track tag.slug) {
            <li>
              <a
                [routerLink]="'/etiqueta/' + tag.slug"
                rel="tag"
                class="group -mx-2.5 flex min-h-11 items-baseline justify-between gap-3 rounded-[var(--zd-radius-sm)] px-2.5 py-2 text-base text-[var(--zd-text-primary)] transition-colors hover:bg-[var(--zd-accent-sage-soft)] hover:text-[var(--zd-accent-sage)] hover:no-underline"
              >
                <span>#{{ tag.name }}</span>
                <span class="shrink-0 font-mono text-xs tabular-nums text-[var(--zd-text-muted)] transition-colors group-hover:text-[var(--zd-accent-sage)]">
                  {{ tag.count }}
                </span>
              </a>
            </li>
          }
        </ul>
      </nav>
    </section>
  `,
})
export class ArchivePage implements OnInit, AfterViewInit {
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  private pagefind: PagefindModule | null = null;
  private pagefindPromise: Promise<PagefindModule | null> | null = null;
  private fallbackIndex: Array<{ title: string; description: string; originalPath: string; haystack: string }> | null = null;
  private searchToken = 0;
  private hasInitializedSearch = false;

  readonly years = this.store.getYears();
  readonly tags = this.store.getTags();
  readonly totalPosts = this.store.index.totalPosts;
  readonly maxYear = this.years.length > 0 ? this.years[0].year : new Date().getUTCFullYear();
  readonly minYear = this.years.length > 0 ? this.years[this.years.length - 1].year : this.maxYear;
  readonly maxYearCount = Math.max(1, ...this.years.map((y) => y.count));

  readonly searchModel = signal({ query: '' });
  readonly searchForm = form(this.searchModel);
  readonly query = computed(() => this.searchModel().query);
  readonly results = signal<PagefindResultItem[]>([]);
  readonly statusMessage = signal('');

  constructor() {
    effect((onCleanup) => {
      const value = this.searchModel().query;
      if (!this.hasInitializedSearch) {
        this.hasInitializedSearch = true;
        return;
      }
      const timeoutId = setTimeout(() => {
        void this.runSearch(value);
      }, 180);
      onCleanup(() => clearTimeout(timeoutId));
    });
  }

  yearBarPercent(count: number): number {
    return Math.max(2, Math.round((count / this.maxYearCount) * 100));
  }

  ngOnInit(): void {
    this.seo.update({
      title: 'Archivo — ZorphDark',
      description: `Índice completo de ${this.totalPosts} posts de ZorphDark organizados por año y etiqueta.`,
      path: '/archivo/',
      type: 'website',
      noindex: false,
    });
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.searchInputRef()?.nativeElement.focus({ preventScroll: true });
    }
  }

  onSearchSubmit(event: Event): void {
    event.preventDefault();
    void this.runSearch(this.searchModel().query);
  }

  resultHref(rawUrl: string): string {
    const cleaned = rawUrl.replace(/\/index\.html$/, '/') || '/';
    const term = this.query().trim();
    if (!term) {
      return cleaned;
    }
    return `${cleaned}#:~:text=${encodeURIComponent(term)}`;
  }

  stripTags(html: string): string {
    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return doc.body.textContent ?? '';
    }
    return html.replace(/<[^>]*>/g, '');
  }

  /**
   * Preserves only bare `<mark>` tags from Pagefind (escaping everything else)
   * and highlights matching query words in plain text *before* HTML-escaping so
   * entities like `&quot;` or `&amp;` are never corrupted.
   */
  highlightExcerpt(rawHtml: string, rawQuery: string): SafeHtml {
    const parts = rawHtml.split(/(<\/?mark>)/gi);
    const hasPagefindMarks = parts.some((part) => /^<\/?mark>$/i.test(part));

    if (hasPagefindMarks) {
      const safe = parts
        .map((part) =>
          /^<\/?mark>$/i.test(part) ? part.toLowerCase() : this.escapeHtml(this.stripTags(part)),
        )
        .join('');
      return this.sanitizer.bypassSecurityTrustHtml(safe);
    }

    const plain = this.stripTags(rawHtml);
    const terms = rawQuery
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 2)
      .map((t) => this.escapeRegExp(t));
    if (terms.length === 0) {
      return this.sanitizer.bypassSecurityTrustHtml(this.escapeHtml(plain));
    }

    const regex = new RegExp(`(${terms.join('|')})`, 'gi');
    const segments = plain.split(regex);
    const exactTermRegex = new RegExp(`^(?:${terms.join('|')})$`, 'i');
    const highlighted = segments
      .map((segment) =>
        exactTermRegex.test(segment)
          ? `<mark>${this.escapeHtml(segment)}</mark>`
          : this.escapeHtml(segment),
      )
      .join('');
    return this.sanitizer.bypassSecurityTrustHtml(highlighted);
  }

  private escapeHtml(text: string): string {
    return text
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  private escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private normalizeForMatch(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  }

  private async ensurePagefind(): Promise<PagefindModule | null> {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    if (this.pagefind) {
      return this.pagefind;
    }
    if (this.pagefindPromise) {
      return this.pagefindPromise;
    }
    this.pagefindPromise = (async () => {
      try {
        const pagefindUrl = '/pagefind/pagefind.js';
        const mod = (await import(/* @vite-ignore */ pagefindUrl)) as PagefindModule;
        await mod.init?.();
        this.pagefind = mod;
        return mod;
      } catch {
        this.pagefindPromise = null;
        return null;
      }
    })();
    return this.pagefindPromise;
  }

  private async ensureFallbackIndex(): Promise<
    Array<{ title: string; description: string; originalPath: string; haystack: string }>
  > {
    if (this.fallbackIndex) {
      return this.fallbackIndex;
    }
    const posts = await this.store.ensurePostsIndex();
    this.fallbackIndex = posts.map((p) => ({
      title: p.title,
      description: p.description,
      originalPath: p.originalPath,
      haystack: this.normalizeForMatch(
        `${p.title} ${p.description} ${p.tags.map((t) => t.name).join(' ')}`,
      ),
    }));
    return this.fallbackIndex;
  }

  private async runSearch(raw: string): Promise<void> {
    const token = ++this.searchToken;
    const term = raw.trim();
    if (!term) {
      this.results.set([]);
      this.statusMessage.set('');
      return;
    }
    const engine = await this.ensurePagefind();
    let items: PagefindResultItem[];
    if (engine) {
      const response = await engine.search(term);
      items = await Promise.all(response.results.slice(0, 12).map((r) => r.data()));
    } else {
      try {
        const index = await this.ensureFallbackIndex();
        const needle = this.normalizeForMatch(term);
        items = index
          .filter((entry) => entry.haystack.includes(needle))
          .slice(0, 12)
          .map((entry) => ({
            url: entry.originalPath,
            excerpt: entry.description,
            meta: { title: entry.title },
          }));
      } catch {
        if (token !== this.searchToken) {
          return;
        }
        this.results.set([]);
        this.statusMessage.set('No se pudo cargar el índice de búsqueda.');
        return;
      }
    }
    if (token !== this.searchToken) {
      return;
    }
    this.results.set(items);
    this.statusMessage.set(
      items.length === 0 ? `Sin resultados para «${term}».` : `${items.length} resultado${items.length === 1 ? '' : 's'}`,
    );
  }
}
