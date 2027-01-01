import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { ContentStore } from '../data/content-store';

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
  selector: 'zd-search-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="zd-search-dialog"
      aria-labelledby="zd-search-title"
      (click)="onBackdropClick($event)"
    >
      <div class="flex flex-col gap-4 p-5 sm:p-6">
        <div class="flex items-center justify-between gap-4">
          <h2 id="zd-search-title" class="text-2xl text-[var(--zd-text-primary)]">Buscar en el archivo</h2>
          <button
            type="button"
            (click)="close()"
            aria-label="Cerrar búsqueda"
            class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--zd-border-hairline)] text-[var(--zd-text-secondary)] transition-colors hover:border-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage)]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" stroke-linecap="round" />
            </svg>
          </button>
        </div>

        <search>
          <label for="zd-search-input" class="sr-only">Buscar artículos</label>
          <input
            #inputEl
            id="zd-search-input"
            type="search"
            autocomplete="off"
            placeholder="Escribe una palabra o tema..."
            [value]="query()"
            (input)="onQueryInput($event)"
            class="min-h-11 w-full rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-strong)] bg-[var(--zd-bg-canvas)] px-4 py-2.5 text-base text-[var(--zd-text-primary)] placeholder:text-[var(--zd-text-muted)]"
          />
        </search>

        @if (statusMessage()) {
          <p class="text-base text-[var(--zd-text-secondary)]">{{ statusMessage() }}</p>
        }

        @if (results().length > 0) {
          <ul class="flex max-h-[50vh] flex-col divide-y divide-[var(--zd-border-hairline)] overflow-y-auto">
            @for (item of results(); track item.url) {
              <li>
                <a
                  [href]="item.url"
                  (click)="navigate($event, item.url)"
                  class="block py-3.5 text-[var(--zd-text-primary)] transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
                >
                  <div class="text-lg font-medium">
                    {{ item.meta?.title || item.url }}
                  </div>
                  @if (item.excerpt) {
                    <p class="mt-1 line-clamp-2 text-base text-[var(--zd-text-secondary)]">
                      {{ stripTags(item.excerpt) }}
                    </p>
                  }
                </a>
              </li>
            }
          </ul>
        }
      </div>
    </dialog>
  `,
})
export class SearchDialog {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly store = inject(ContentStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('inputEl');

  private pagefind: PagefindModule | null = null;
  private pagefindPromise: Promise<PagefindModule | null> | null = null;
  private fallbackIndex: Array<{ title: string; description: string; originalPath: string; haystack: string }> | null = null;
  private searchToken = 0;
  private debounceId: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.debounceId) {
        clearTimeout(this.debounceId);
        this.debounceId = null;
      }
    });
  }

  readonly query = signal('');
  readonly results = signal<PagefindResultItem[]>([]);
  readonly statusMessage = signal('');

  async open(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    this.inputRef()?.nativeElement.focus();
    await this.ensurePagefind();
  }

  close(): void {
    this.dialogRef()?.nativeElement.close();
  }

  onBackdropClick(event: MouseEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && event.target === dialog) {
      this.close();
    }
  }

  onQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    if (this.debounceId) {
      clearTimeout(this.debounceId);
    }
    this.debounceId = setTimeout(() => {
      void this.runSearch(value);
    }, 180);
  }

  navigate(event: MouseEvent, rawUrl: string): void {
    event.preventDefault();
    this.close();
    const cleaned = rawUrl.replace(/\/index\.html$/, '/') || '/';
    void this.router.navigateByUrl(cleaned);
  }

  stripTags(html: string): string {
    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return doc.body.textContent ?? '';
    }
    return html;
  }

  private normalizeForMatch(value: string): string {
    return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  }

  private async ensurePagefind(): Promise<PagefindModule | null> {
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
        // Do not latch permanently so transient network errors can recover on retry.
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
