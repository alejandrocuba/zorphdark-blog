import { ChangeDetectionStrategy, Component, effect, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BrandMark } from './brand-mark';
import { SearchDialog } from './search-dialog';

@Component({
  selector: 'zd-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, BrandMark, SearchDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="relative z-20 w-full">
      <div class="mx-auto flex min-h-[var(--zd-header-height)] max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-8">
        <zd-brand-mark />

        <nav aria-label="Navegación principal" class="flex items-center gap-1 sm:gap-5">
          <button
            type="button"
            (click)="openSearch()"
            aria-label="Buscar"
            class="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" stroke-linecap="round" />
            </svg>
          </button>

          <a
            routerLink="/archivo"
            routerLinkActive="text-[var(--zd-accent-sage)]"
            class="inline-flex min-h-11 items-center px-2 text-base text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-text-primary)] hover:no-underline"
          >
            Archivo
          </a>
          <a
            routerLink="/p/publicaciones.html"
            routerLinkActive="text-[var(--zd-accent-sage)]"
            class="inline-flex min-h-11 items-center px-2 text-base text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-text-primary)] hover:no-underline"
          >
            Libro
          </a>
          <a
            routerLink="/p/me.html"
            routerLinkActive="text-[var(--zd-accent-sage)]"
            class="inline-flex min-h-11 items-center px-2 text-base text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-text-primary)] hover:no-underline"
          >
            Contacto
          </a>
        </nav>
      </div>
    </header>

    @defer (when searchRequested()) {
      <zd-search-dialog #searchDialog />
    }
  `,
})
export class SiteHeader {
  private readonly searchDialog = viewChild<SearchDialog>('searchDialog');
  readonly searchRequested = signal(false);
  private pendingOpen = false;

  constructor() {
    effect(() => {
      const dialog = this.searchDialog();
      if (dialog && this.pendingOpen) {
        this.pendingOpen = false;
        void dialog.open();
      }
    });
  }

  openSearch(): void {
    const dialog = this.searchDialog();
    if (dialog) {
      void dialog.open();
      return;
    }
    this.pendingOpen = true;
    this.searchRequested.set(true);
  }
}
