import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { ContentStore } from '../data/content-store';
import type { FullPost, LegacyComment, TagRef } from '../data/content.model';
import { CANONICAL_ORIGIN } from '../data/slug-utils';
import { SeoMeta } from '../layout/seo-meta';
import { ArticleHeader } from '../ui/article-header';
import { CommentsSection } from '../ui/comments-section';
import { NotFoundPage } from './not-found-page';

@Component({
  selector: 'zd-post-page',
  standalone: true,
  imports: [RouterLink, ArticleHeader, CommentsSection, NotFoundPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (post(); as entry) {
      <article class="zd-reading-lane py-12 sm:py-16">
        <zd-article-header
          [title]="entry.title"
          [slug]="entry.slug"
          [year]="entry.year"
          [date]="entry.date"
          [wordCount]="entry.wordCount"
          [tags]="tagRefs(entry)"
        />

        <div class="zd-prose" [innerHTML]="safeContent(entry.contentHtml)"></div>

        <nav
          aria-label="Navegación entre entradas"
          class="mt-16 grid grid-cols-1 gap-6 border-t border-[var(--zd-border-hairline)] pt-8 sm:grid-cols-2"
          data-pagefind-ignore
        >
          <div>
            @if (entry.prevPost; as prev) {
              <p class="m-0 text-base text-[var(--zd-text-secondary)]">Anterior</p>
              <a [routerLink]="prev.originalPath" class="mt-1 inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]">
                ← {{ prev.title }}
              </a>
            }
          </div>
          <div class="sm:text-right">
            @if (entry.nextPost; as next) {
              <p class="m-0 text-base text-[var(--zd-text-secondary)]">Siguiente</p>
              <a [routerLink]="next.originalPath" class="mt-1 inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]">
                {{ next.title }} →
              </a>
            }
          </div>
        </nav>

        <zd-comments-section [comments]="comments()" />
      </article>
    } @else if (notFound()) {
      <zd-not-found-page />
    } @else {
      <div class="zd-reading-lane py-16 text-base text-[var(--zd-text-secondary)]">
        Cargando entrada…
      </div>
    }
  `,
})
export class PostPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);
  private readonly sanitizer = inject(DomSanitizer);

  readonly post = signal<FullPost | null>(null);
  readonly comments = signal<LegacyComment[]>([]);
  readonly notFound = signal(false);

  async ngOnInit(): Promise<void> {
    this.route.paramMap.subscribe(async (params) => {
      const year = params.get('year') || '';
      const month = params.get('month') || '';
      const rawSlug = params.get('slug') || '';
      const slug = rawSlug.replace(/\.html$/, '');

      const entry = await this.store.loadPost(year, month, slug);
      if (!entry) {
        this.post.set(null);
        this.comments.set([]);
        this.notFound.set(true);
        return;
      }

      this.notFound.set(false);
      this.post.set(entry);

      this.seo.update({
        title: `${entry.title} — ZorphDark`,
        description: entry.description,
        path: entry.originalPath,
        type: 'article',
        noindex: entry.noindex,
        publishedTime: entry.date,
        modifiedTime: entry.updated || entry.date,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: entry.title,
            description: entry.description,
            datePublished: entry.date,
            dateModified: entry.updated || entry.date,
            inLanguage: 'es',
            wordCount: entry.wordCount,
            mainEntityOfPage: entry.canonicalUrl,
            url: entry.canonicalUrl,
            author: {
              '@type': 'Person',
              name: entry.author || 'Alejandro Cuba Ruiz',
            },
            publisher: {
              '@type': 'Organization',
              name: 'ZorphDark',
              url: `${CANONICAL_ORIGIN}/`,
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: `${CANONICAL_ORIGIN}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: String(entry.year),
                item: `${CANONICAL_ORIGIN}/${entry.year}/`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: entry.title,
                item: entry.canonicalUrl,
              },
            ],
          },
        ],
      });

      if (entry.commentCount > 0) {
        const loadedComments = await this.store.loadComments(entry.commentKey);
        this.comments.set(loadedComments);
      } else {
        this.comments.set([]);
      }
    });
  }

  tagRefs(entry: FullPost): TagRef[] {
    return entry.tags.map((name, idx) => ({
      name,
      slug: entry.tagSlugs[idx] || name.toLowerCase(),
    }));
  }

  safeContent(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
