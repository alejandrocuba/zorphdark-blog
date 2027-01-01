import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { ContentStore } from '../data/content-store';
import type { PostSummary } from '../data/content.model';
import { CANONICAL_ORIGIN, formatSpanishDate } from '../data/slug-utils';
import { SeoMeta } from '../layout/seo-meta';

@Component({
  selector: 'zd-year-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="zd-reading-lane py-12 sm:py-16">
      <header class="mb-10 border-b border-[var(--zd-border-hairline)] pb-8">
        <p class="m-0 text-base text-[var(--zd-text-secondary)]">Archivo cronológico</p>
        <h1 class="zd-display-title mt-2 mb-3">{{ year() ?? '' }}</h1>
        <p class="m-0 text-base text-[var(--zd-text-secondary)]">
          {{ posts().length }} entrada{{ posts().length === 1 ? '' : 's' }} publicada{{ posts().length === 1 ? '' : 's' }} en {{ year() ?? '' }}.
        </p>
      </header>

      <ul class="flex flex-col divide-y divide-[var(--zd-border-hairline)]">
        @for (post of posts(); track post.originalPath) {
          <li class="py-5">
            <a
              [routerLink]="post.originalPath"
              class="block text-xl font-medium text-[var(--zd-text-primary)] transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
              [innerHTML]="post.titleHtml || post.title"
            ></a>
            <div class="mt-1 flex flex-wrap items-center gap-x-3 text-base text-[var(--zd-text-secondary)]">
              <time [attr.datetime]="post.date">{{ formatDate(post.date) }}</time>
              <span aria-hidden="true">·</span>
              <span class="tabular-nums">{{ post.wordCount }} palabras</span>
            </div>
          </li>
        }
      </ul>

      <nav aria-label="Navegación entre años" class="mt-12 flex items-center justify-between gap-4 border-t border-[var(--zd-border-hairline)] pt-8">
        <div>
          @if (prevYear(); as prev) {
            <a [routerLink]="'/' + prev" class="inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]">
              ← {{ prev }}
            </a>
          }
        </div>
        <a routerLink="/archivo" class="inline-flex min-h-11 items-center text-base text-[var(--zd-text-secondary)] hover:text-[var(--zd-accent-sage)]">
          Todo el archivo
        </a>
        <div>
          @if (nextYear(); as next) {
            <a [routerLink]="'/' + next" class="inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]">
              {{ next }} →
            </a>
          }
        </div>
      </nav>
    </section>
  `,
})
export class YearPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);
  private readonly destroyRef = inject(DestroyRef);

  readonly year = signal<number | null>(null);
  readonly posts = signal<PostSummary[]>([]);
  readonly prevYear = signal<number | null>(null);
  readonly nextYear = signal<number | null>(null);

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.data])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, data]) => {
        const yearNum = Number(params.get('year'));
        const validYear = Number.isFinite(yearNum) ? yearNum : 0;
        const yearPosts = (data['posts'] as PostSummary[] | undefined) ?? [];
        this.year.set(validYear);
        this.posts.set(yearPosts);
        const adj = this.store.getAdjacentYears(validYear);
        this.prevYear.set(adj.prev);
        this.nextYear.set(adj.next);

        this.seo.update({
          title: `Archivo ${validYear} — ZorphDark`,
          description: `Entradas publicadas en ZorphDark durante el año ${validYear} (${yearPosts.length} artículos).`,
          path: `/${validYear}/`,
          type: 'website',
          noindex: false,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${CANONICAL_ORIGIN}/` },
              { '@type': 'ListItem', position: 2, name: String(validYear), item: `${CANONICAL_ORIGIN}/${validYear}/` },
            ],
          },
        });
      });
  }

  formatDate(iso: string): string {
    return formatSpanishDate(iso);
  }
}
