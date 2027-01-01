import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentStore } from '../data/content-store';

@Component({
  selector: 'zd-footer',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="mt-24 border-t border-[var(--zd-border-hairline)] bg-[var(--zd-bg-canvas)] py-12">
      <div class="zd-reading-lane flex flex-col gap-6">
        <nav aria-label="Archivo por año" class="flex flex-wrap gap-x-4 gap-y-2">
          @for (entry of years; track entry.year) {
            <a
              [routerLink]="'/' + entry.year"
              class="inline-flex min-h-11 items-center text-base text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)]"
            >
              {{ entry.year }}
            </a>
          }
        </nav>

        <div class="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--zd-border-hairline)] pt-6 text-base text-[var(--zd-text-secondary)]">
          <p class="m-0">ZorphDark · Alejandro Cuba Ruiz</p>
          <nav aria-label="Enlaces del pie" class="flex flex-wrap items-center gap-5">
            <a routerLink="/archivo" class="text-base text-[var(--zd-text-secondary)] hover:text-[var(--zd-accent-sage)]">
              Archivo
            </a>
            <a href="/rss.xml" class="text-base text-[var(--zd-text-secondary)] hover:text-[var(--zd-accent-sage)]">
              RSS
            </a>
            <a routerLink="/p/me.html" class="text-base text-[var(--zd-text-secondary)] hover:text-[var(--zd-accent-sage)]">
              Contacto
            </a>
          </nav>
        </div>
      </div>
    </footer>
  `,
})
export class SiteFooter {
  private readonly store = inject(ContentStore);
  readonly years = this.store.getYears();
}
