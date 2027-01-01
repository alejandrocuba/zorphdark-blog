import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { FeedPostItem } from '../data/content.model';
import { CANONICAL_ORIGIN, postTitleTransitionName } from '../data/slug-utils';

@Component({
  selector: 'zd-article-card',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="flex flex-col gap-5">
      @if (useH1()) {
        <h1
          class="zd-display-title m-0"
          [style.view-transition-name]="transitionName()"
        >
          <a
            [routerLink]="post().originalPath"
            class="text-inherit no-underline transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
            [innerHTML]="post().titleHtml || post().title"
          ></a>
        </h1>
      } @else {
        <h2
          class="zd-card-title m-0"
          [style.view-transition-name]="transitionName()"
        >
          <a [routerLink]="post().originalPath" [innerHTML]="post().titleHtml || post().title"></a>
        </h2>
      }

      <div class="zd-prose" [innerHTML]="safeExcerpt()"></div>

      @if (post().isTruncated) {
        <div>
          <a
            [routerLink]="post().originalPath"
            class="inline-flex min-h-11 items-center text-base font-medium text-[var(--zd-accent-sage)]"
          >
            Leer entrada completa →
          </a>
        </div>
      }

      <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          @for (tag of post().tags; track tag.slug) {
            <a
              [routerLink]="'/etiqueta/' + tag.slug"
              class="inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage-hover)]"
            >
              #{{ tag.name }}
            </a>
          }
        </div>

        <button
          type="button"
          (click)="share()"
          [attr.aria-label]="copied() ? 'Enlace copiado' : 'Compartir ' + post().title"
          class="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2 text-base text-[var(--zd-text-secondary)] transition-colors hover:text-[var(--zd-accent-sage)]"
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
