import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { ContentStore } from '../data/content-store';
import type { PostSummary } from '../data/content.model';
import { CANONICAL_ORIGIN, formatSpanishDate } from '../data/slug-utils';
import { SeoMeta } from '../layout/seo-meta';

@Component({
  selector: 'zd-tag-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="zd-hero-backdrop py-16 sm:py-20">
      <img
        src="/images/hero-tag.webp"
        alt=""
        width="1344"
        height="756"
        loading="eager"
        decoding="async"
        class="zd-hero-image"
      />
      <div class="zd-hero-scrim" aria-hidden="true"></div>

      <div class="zd-reading-lane relative z-10 text-center">
        <h1 class="zd-display-title m-0 text-[var(--zd-accent-sage)]">
          #{{ tagName() }}
        </h1>
        <p class="mt-3 text-base text-[var(--zd-text-secondary)]">
          {{ posts().length }} entrada{{ posts().length === 1 ? '' : 's' }} con esta etiqueta
        </p>
      </div>
    </section>

    <section class="zd-reading-lane pb-16">
      <hr class="mb-6" />
      <ul class="flex flex-col divide-y divide-[var(--zd-border-hairline)]">
        @for (post of posts(); track post.originalPath) {
          <li class="py-7">
            <h2 class="zd-card-title m-0">
              <a [routerLink]="post.originalPath" [innerHTML]="post.titleHtml || post.title"></a>
            </h2>
            <p class="mt-3 text-base text-[var(--zd-text-secondary)]">{{ post.description }}</p>
            <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-[var(--zd-text-secondary)]">
              <time [attr.datetime]="post.date">{{ formatDate(post.date) }}</time>
              @for (tag of post.tags; track tag.slug) {
                <a
                  [routerLink]="'/etiqueta/' + tag.slug"
                  class="inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]"
                >
                  #{{ tag.name }}
                </a>
              }
            </div>
          </li>
        }
      </ul>
    </section>
  `,
})
export class TagPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);
  private readonly destroyRef = inject(DestroyRef);

  readonly tagSlug = signal('');
  readonly tagName = signal('');
  readonly posts = signal<PostSummary[]>([]);

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.data])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, data]) => {
        const slug = params.get('tag') || '';
        const info = this.store.findTag(slug);
        const list = (data['posts'] as PostSummary[] | undefined) ?? [];
        this.tagSlug.set(slug);
        this.tagName.set(info?.name || slug);
        this.posts.set(list);

        this.seo.update({
          title: `#${this.tagName()} — ZorphDark`,
          description: `Entradas de ZorphDark etiquetadas con #${this.tagName()} (${list.length} artículos).`,
          path: `/etiqueta/${slug}/`,
          type: 'website',
          noindex: false,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${CANONICAL_ORIGIN}/` },
              { '@type': 'ListItem', position: 2, name: 'Archivo', item: `${CANONICAL_ORIGIN}/archivo/` },
              { '@type': 'ListItem', position: 3, name: `#${this.tagName()}`, item: `${CANONICAL_ORIGIN}/etiqueta/${slug}/` },
            ],
          },
        });
      });
  }

  formatDate(iso: string): string {
    return formatSpanishDate(iso);
  }
}
