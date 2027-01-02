import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import type { FullPost, LegacyComment, PostNavLink, TagRef } from '../data/content.model';
import { CANONICAL_ORIGIN } from '../data/slug-utils';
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
      <article class="zd-reading-lane py-12 sm:py-16">
        <zd-article-header
          [title]="entry.title"
          [titleHtml]="entry.titleHtml"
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
            @if (adjacent().prev; as prev) {
              <p class="m-0 text-base text-[var(--zd-text-secondary)]">Anterior</p>
              <a [routerLink]="prev.originalPath" class="mt-1 inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]">
                ← <span class="ml-1" [innerHTML]="prev.titleHtml || prev.title"></span>
              </a>
            }
          </div>
          <div class="sm:text-right">
            @if (adjacent().next; as next) {
              <p class="m-0 text-base text-[var(--zd-text-secondary)]">Siguiente</p>
              <a [routerLink]="next.originalPath" class="mt-1 inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]">
                <span class="mr-1" [innerHTML]="next.titleHtml || next.title"></span> →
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
  private readonly seo = inject(SeoMeta);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly post = signal<FullPost | null>(null);
  readonly adjacent = signal<{ prev: PostNavLink | null; next: PostNavLink | null }>({ prev: null, next: null });
  readonly comments = signal<LegacyComment[]>([]);
  readonly notFound = signal(false);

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
}
