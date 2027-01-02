import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { FeedPostItem } from '../data/content.model';
import { CANONICAL_ORIGIN, formatSpanishDate, markPostTitleClick, postTitleTransitionName } from '../data/slug-utils';

@Component({
  selector: 'zd-article-card',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="group/post flex flex-col gap-5">
      <div class="flex items-center justify-between gap-4">
        @if (useH1()) {
          <h1
            class="zd-display-title m-0 min-w-0"
            [style.view-transition-name]="transitionName()"
          >
            <a
              [routerLink]="post().originalPath"
              (click)="onTitleClick()"
              class="text-inherit no-underline transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
              [innerHTML]="post().titleHtml || post().title"
            ></a>
          </h1>
        } @else {
          <h2
            class="zd-card-title m-0 min-w-0"
            [style.view-transition-name]="transitionName()"
          >
            <a [routerLink]="post().originalPath" (click)="onTitleClick()" [innerHTML]="post().titleHtml || post().title"></a>
          </h2>
        }

        <button
          type="button"
          (click)="share()"
          [attr.title]="copied() ? 'Enlace copiado' : 'Compartir'"
          [attr.aria-label]="copied() ? 'Enlace copiado' : 'Compartir ' + post().title"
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

      <div class="zd-prose" [innerHTML]="safeExcerpt()"></div>

      @if (post().isTruncated) {
        <div>
          <a
            [routerLink]="post().originalPath"
            class="inline-flex min-h-11 items-center text-base font-medium text-[var(--zd-accent-sage)]"
          >
            Leer post completo →
          </a>
        </div>
      }

      <footer class="flex flex-col pt-1">
        <time
          [attr.datetime]="post().date"
          class="text-base leading-snug text-[var(--zd-text-secondary)]"
        >
          {{ datePrefix() }}
          <a
            [routerLink]="'/' + postYear()"
            class="tabular-nums text-[var(--zd-text-secondary)] no-underline transition-colors hover:text-[var(--zd-accent-sage)] hover:underline hover:underline-offset-4"
          >{{ postYear() }}</a>
        </time>

        <nav aria-label="Etiquetas del post" class="-ms-2.5 mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0">
          @for (tag of post().tags; track tag.slug) {
            <a
              [routerLink]="'/etiqueta/' + tag.slug"
              rel="tag"
              class="inline-flex min-h-11 items-center rounded-[var(--zd-radius-sm)] px-2.5 py-2 text-base text-[var(--zd-text-primary)] transition-colors hover:bg-[var(--zd-accent-sage-soft)] hover:text-[var(--zd-accent-sage)] hover:no-underline"
            >
              #{{ tag.name }}
            </a>
          }
        </nav>
      </footer>
    </article>
  `,
})
export class ArticleCard {
  private readonly sanitizer = inject(DomSanitizer);

  readonly post = input.required<FeedPostItem>();
  readonly useH1 = input<boolean>(false);
  readonly copied = signal(false);

  safeExcerpt(): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(this.post().excerptHtml);
  }

  transitionName(): string {
    return postTitleTransitionName(this.post().slug);
  }

  onTitleClick(): void {
    markPostTitleClick();
  }

  formattedDate(): string {
    return formatSpanishDate(this.post().date);
  }

  postYear(): string {
    const d = new Date(this.post().date);
    return Number.isNaN(d.getTime()) ? this.post().date.slice(0, 4) : String(d.getUTCFullYear());
  }

  datePrefix(): string {
    const formatted = this.formattedDate();
    const yearStr = this.postYear();
    return formatted.endsWith(yearStr) ? formatted.slice(0, -yearStr.length).trimEnd() : formatted;
  }

  async share(): Promise<void> {
    const url = `${CANONICAL_ORIGIN}${this.post().originalPath}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: this.post().title, url });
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
