import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentStore } from '../data/content-store';
import { SeoMeta } from '../layout/seo-meta';

@Component({
  selector: 'zd-archive-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="zd-reading-lane py-12 sm:py-16">
      <header class="mb-12 border-b border-[var(--zd-border-hairline)] pb-8">
        <h1 class="zd-display-title m-0">Archivo</h1>
        <p class="mt-3 text-base text-[var(--zd-text-secondary)]">
          {{ totalPosts }} entradas publicadas entre {{ minYear }} y {{ maxYear }}, organizadas por año y etiqueta.
        </p>
      </header>

      <section aria-labelledby="archive-years-heading" class="mb-14">
        <h2 id="archive-years-heading" class="mb-6 text-3xl text-[var(--zd-text-primary)]">Por año</h2>
        <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          @for (entry of years; track entry.year) {
            <li>
              <a
                [routerLink]="'/' + entry.year"
                class="flex min-h-11 items-baseline justify-between rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-hairline)] px-4 py-2.5 text-base text-[var(--zd-text-primary)] transition-colors hover:border-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage)] hover:no-underline"
              >
                <span>{{ entry.year }}</span>
                <span class="tabular-nums text-[var(--zd-text-secondary)]">{{ entry.count }}</span>
              </a>
            </li>
          }
        </ul>
      </section>

      <section aria-labelledby="archive-tags-heading">
        <h2 id="archive-tags-heading" class="mb-6 text-3xl text-[var(--zd-text-primary)]">Por etiqueta</h2>
        <ul class="flex flex-wrap gap-x-5 gap-y-2">
          @for (tag of tags; track tag.slug) {
            <li>
              <a
                [routerLink]="'/etiqueta/' + tag.slug"
                class="inline-flex min-h-11 items-center gap-1.5 text-base text-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage-hover)]"
              >
                <span>#{{ tag.name }}</span>
                <span class="tabular-nums text-[var(--zd-text-secondary)]">({{ tag.count }})</span>
              </a>
            </li>
          }
        </ul>
      </section>
    </section>
  `,
})
export class ArchivePage implements OnInit {
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);

  readonly years = this.store.getYears();
  readonly tags = this.store.getTags();
  readonly totalPosts = this.store.index.totalPosts;
  readonly maxYear = this.years.length > 0 ? this.years[0].year : new Date().getUTCFullYear();
  readonly minYear = this.years.length > 0 ? this.years[this.years.length - 1].year : this.maxYear;

  ngOnInit(): void {
    this.seo.update({
      title: 'Archivo — ZorphDark',
      description: `Índice completo de ${this.totalPosts} entradas de ZorphDark organizadas por año y etiqueta.`,
      path: '/archivo/',
      type: 'website',
      noindex: false,
    });
  }
}
