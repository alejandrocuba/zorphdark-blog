import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import type { FullPost, LegacyComment, PostNavLink, TagRef } from '../data/content.model';
import { CANONICAL_ORIGIN, formatSpanishDate, hasMeaningfulUpdate } from '../data/slug-utils';
import { DEFAULT_OG_IMAGE, SeoMeta } from '../layout/seo-meta';
import { ArticleHeader } from '../ui/article-header';
import { CommentsSection } from '../ui/comments-section';
import { NotFoundPage } from './not-found-page';

export function extractFirstImageUrl(html: string): string | null {
  for (const match of html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    const raw = match[1]?.trim();
    if (!raw || /^data:/i.test(raw)) {
      continue;
    }
    if (raw.startsWith('/')) {
      return `${CANONICAL_ORIGIN}${raw}`;
    }
    if (/^https:\/\//i.test(raw)) {
      return raw;
    }
  }
  return null;
}

@Component({
  selector: 'zd-post-page',
  standalone: true,
  imports: [RouterLink, ArticleHeader, CommentsSection, NotFoundPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (post(); as entry) {
      <article class="group/post zd-reading-lane py-12 sm:py-16">
        <div class="mb-8 flex items-center justify-between gap-4">
          <zd-article-header
            class="min-w-0"
            [title]="entry.title"
            [titleHtml]="entry.titleHtml"
            [slug]="entry.slug"
          />
          <button
            type="button"
            (click)="share(entry)"
            [attr.title]="copied() ? 'Enlace copiado' : 'Compartir'"
            [attr.aria-label]="copied() ? 'Enlace copiado' : 'Compartir ' + entry.title"
            class="-me-3 inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-base text-[var(--zd-text-secondary)] transition-[opacity,color] duration-150 hover:text-[var(--zd-accent-sage)] focus-visible:opacity-100 group-hover/post:opacity-100 max-sm:opacity-100 [@media(hover:none)]:opacity-100"
            [class.opacity-0]="!copied()"
            [class.opacity-100]="copied()"
          >
            @if (copied()) {
              <span>Copiado</span>
            } @else {
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
              </svg>
            }
          </button>
        </div>

        <div class="zd-prose" [innerHTML]="safeContent(entry.contentHtml)"></div>

        <footer class="mt-8 flex flex-col">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-snug text-[var(--zd-text-secondary)]">
            <time [attr.datetime]="entry.date">
              {{ datePrefix(entry) }}
              <a
                [routerLink]="'/' + entry.year"
                class="tabular-nums text-[var(--zd-text-secondary)] no-underline transition-colors hover:text-[var(--zd-accent-sage)] hover:underline hover:underline-offset-4"
              >{{ entry.year }}</a>
            </time>
            @if (showUpdated(entry)) {
              <span>
                (actualizado el
                <time [attr.datetime]="entry.updated">{{ formatDate(entry.updated) }}</time>)
              </span>
            }
          </div>

          @if (tagRefs(entry).length > 0) {
            <nav aria-label="Etiquetas del post" class="-ms-2.5 mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0">
              @for (tag of tagRefs(entry); track tag.slug) {
                <a
                  [routerLink]="'/etiqueta/' + tag.slug"
                  rel="tag"
                  class="inline-flex min-h-11 items-center rounded-[var(--zd-radius-sm)] px-2.5 py-2 text-base text-[var(--zd-text-primary)] transition-colors hover:bg-[var(--zd-accent-sage-soft)] hover:text-[var(--zd-accent-sage)] hover:no-underline"
                >
                  #{{ tag.name }}
                </a>
              }
            </nav>
          }
        </footer>

        @if (entry.related?.length) {
          <hr class="mt-12 mb-12" />
          <aside
            aria-labelledby="related-posts-heading"
            data-pagefind-ignore
          >
            <h2 id="related-posts-heading" class="zd-eyebrow-heading m-0 mb-4">
              Posts relacionados
            </h2>
            <nav aria-label="Posts relacionados">
              <ul class="m-0 list-disc space-y-0.5 ps-5 marker:text-[var(--zd-text-muted)]">
                @for (item of entry.related; track item.originalPath) {
                  <li>
                    <div class="inline-flex min-h-11 flex-wrap items-baseline gap-x-2">
                      <a
                        [routerLink]="item.originalPath"
                        class="text-base text-[var(--zd-text-primary)] no-underline hover:text-[var(--zd-accent-sage)] hover:underline hover:underline-offset-4"
                        [innerHTML]="item.titleHtml || item.title"
                      ></a>
                      @if (item.year) {
                        <time
                          [attr.datetime]="item.year"
                          class="text-base tabular-nums text-[var(--zd-text-secondary)]"
                        >{{ item.year }}</time>
                      }
                    </div>
                  </li>
                }
              </ul>
            </nav>
          </aside>
        }

        @if (comments().length > 0) {
          @defer (hydrate on viewport) {
            <zd-comments-section [comments]="comments()" />
          }
        }
      </article>
    } @else if (notFound()) {
      <zd-not-found-page />
    } @else {
      <div class="zd-reading-lane py-16 text-base text-[var(--zd-text-secondary)]">
        Cargando post…
      </div>
    }
  `,
})
export class PostPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoMeta);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly post = signal<FullPost | null>(null);
  readonly adjacent = signal<{ prev: PostNavLink | null; next: PostNavLink | null }>({ prev: null, next: null });
  readonly comments = signal<LegacyComment[]>([]);
  readonly notFound = signal(false);
  readonly copied = signal(false);

  ngOnInit(): void {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      const resolved = data['resolved'] as
        | {
            post: FullPost | null;
            adjacent?: { prev: PostNavLink | null; next: PostNavLink | null };
            comments: LegacyComment[];
          }
        | undefined;
      const entry = resolved?.post ?? null;
      if (!entry) {
        this.post.set(null);
        this.adjacent.set({ prev: null, next: null });
        this.comments.set([]);
        this.notFound.set(true);
        return;
      }

      this.notFound.set(false);
      this.post.set(entry);
      this.adjacent.set(resolved?.adjacent ?? { prev: null, next: null });
      this.comments.set(resolved?.comments ?? []);

      const postImage = extractFirstImageUrl(entry.contentHtml) ?? DEFAULT_OG_IMAGE;

      this.seo.update({
        title: `${entry.title} — ZorphDark`,
        description: entry.description,
        path: entry.originalPath,
        type: 'article',
        image: postImage,
        imageAlt: entry.title,
        noindex: false,
        publishedTime: entry.date,
        modifiedTime: entry.updated || entry.date,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: entry.title,
            description: entry.description,
            image: postImage,
            datePublished: entry.date,
            dateModified: entry.updated || entry.date,
            inLanguage: 'es',
            wordCount: entry.wordCount,
            ...(entry.tags.length > 0 ? { keywords: entry.tags } : {}),
            ...(entry.commentCount > 0 ? { commentCount: entry.commentCount } : {}),
            ...(entry.related?.length
              ? { relatedLink: entry.related.map((item) => `${CANONICAL_ORIGIN}${item.originalPath}`) }
              : {}),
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
              logo: {
                '@type': 'ImageObject',
                url: `${CANONICAL_ORIGIN}/icon-512.png`,
                width: 512,
                height: 512,
              },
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

  formatDate(iso: string): string {
    return formatSpanishDate(iso);
  }

  datePrefix(entry: FullPost): string {
    const formatted = formatSpanishDate(entry.date);
    const yearStr = String(entry.year);
    return formatted.endsWith(yearStr) ? formatted.slice(0, -yearStr.length).trimEnd() : formatted;
  }

  showUpdated(entry: FullPost): boolean {
    return hasMeaningfulUpdate(entry.date, entry.updated);
  }

  async share(entry: FullPost): Promise<void> {
    const url = `${CANONICAL_ORIGIN}${entry.originalPath}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: entry.title, url });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed native share
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 1800);
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    }
  }
}
