import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { ContentStore } from '../data/content-store';
import type { FeedPostItem, PostSummary } from '../data/content.model';
import { CANONICAL_ORIGIN } from '../data/slug-utils';
import { SeoMeta } from '../layout/seo-meta';
import { ArticleCard } from '../ui/article-card';

@Component({
  selector: 'zd-year-page',
  standalone: true,
  imports: [RouterLink, ArticleCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="zd-reading-lane pt-14 pb-6 text-center sm:pt-20">
      <div class="flex items-center justify-between gap-4">
        <div class="min-w-20 text-start">
          @if (prevYear(); as prev) {
            <a
              [routerLink]="'/' + prev"
              class="inline-flex min-h-11 items-center text-base tabular-nums text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
            >
              ← {{ prev }}
            </a>
          }
        </div>

        <h1 class="zd-section-title m-0 tabular-nums">{{ year() ?? '' }}</h1>

        <div class="min-w-20 text-end">
          @if (nextYear(); as next) {
            <a
              [routerLink]="'/' + next"
              class="inline-flex min-h-11 items-center text-base tabular-nums text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
            >
              {{ next }} →
            </a>
          }
        </div>
      </div>

      <p class="mt-3 mb-0 text-base text-[var(--zd-text-secondary)]">
        {{ posts().length }} post{{ posts().length === 1 ? '' : 's' }} publicado{{ posts().length === 1 ? '' : 's' }} en {{ year() ?? '' }}
      </p>

      <nav aria-label="Filtrar por año" class="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        @for (entry of allYears; track entry.year) {
          <a
            [routerLink]="'/' + entry.year"
            [attr.aria-current]="entry.year === year() ? 'page' : null"
            class="inline-flex min-h-9 items-center px-1.5 text-sm tabular-nums transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
            [class.text-[var(--zd-accent-sage)]]="entry.year === year()"
            [class.font-medium]="entry.year === year()"
            [class.text-[var(--zd-text-muted)]]="entry.year !== year()"
          >
            {{ entry.year }}
          </a>
        }
      </nav>
    </section>

    <section aria-label="Posts del año" class="zd-reading-lane py-10">
      <div class="flex flex-col">
        @for (post of posts(); track post.originalPath; let isLast = $last) {
          <div class="py-12">
            <zd-article-card [post]="toFeedItem(post)" />
          </div>
          @if (!isLast) {
            <hr />
          }
        }
      </div>

      <nav aria-label="Navegación entre años" class="mt-12 flex items-center justify-between gap-4 border-t border-[var(--zd-border-hairline)] pt-8">
        <div>
          @if (prevYear(); as prev) {
            <a [routerLink]="'/' + prev" class="inline-flex min-h-11 items-center text-base tabular-nums text-[var(--zd-accent-sage)]">
              ← {{ prev }}
            </a>
          }
        </div>
        <span class="inline-flex min-h-11 items-center text-base tabular-nums text-[var(--zd-text-secondary)]">
          {{ year() ?? '' }}
        </span>
        <div>
          @if (nextYear(); as next) {
            <a [routerLink]="'/' + next" class="inline-flex min-h-11 items-center text-base tabular-nums text-[var(--zd-accent-sage)]">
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

  readonly allYears = this.store.getYears();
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
          description: `Posts publicados en ZorphDark durante el año ${validYear} (${yearPosts.length}).`,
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

  toFeedItem(post: PostSummary): FeedPostItem {
    return {
      title: post.title,
      titleHtml: post.titleHtml,
      slug: post.slug,
      originalPath: post.originalPath,
      date: post.date,
      description: post.description,
      excerptHtml: post.excerptHtml ?? `<p>${post.description}</p>`,
      isTruncated: post.isTruncated ?? false,
      tags: post.tags,
      wordCount: post.wordCount,
    };
  }
}
