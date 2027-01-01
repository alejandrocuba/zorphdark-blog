import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import type { LegacyComment } from '../data/content.model';
import { formatSpanishDate } from '../data/slug-utils';

@Component({
  selector: 'zd-comments-section',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-labelledby="zd-comments-heading"
      class="mt-16 border-t border-[var(--zd-border-hairline)] pt-10"
      data-pagefind-ignore
    >
      <h2 id="zd-comments-heading" class="mb-6 text-3xl text-[var(--zd-text-primary)]">
        Comentarios del archivo ({{ comments().length }})
      </h2>

      @if (comments().length === 0) {
        <p class="text-base text-[var(--zd-text-secondary)]">
          Esta entrada no conserva comentarios históricos de Blogger.
        </p>
      } @else {
        <ol class="flex flex-col divide-y divide-[var(--zd-border-hairline)]">
          @for (comment of comments(); track comment.id) {
            <li class="py-6">
              <div class="mb-2 flex flex-wrap items-baseline gap-x-3 text-base">
                <strong class="font-semibold text-[var(--zd-text-primary)]">{{ comment.author }}</strong>
                <time [attr.datetime]="comment.date" class="text-[var(--zd-text-secondary)]">
                  {{ formatDate(comment.date) }}
                </time>
              </div>
              <div class="zd-prose text-base text-[var(--zd-text-secondary)]" [innerHTML]="safeHtml(comment.contentHtml)"></div>
            </li>
          }
        </ol>
      }
      <!-- Optional future Giscus mount point (disabled by default to protect CWV / Lighthouse 100) -->
    </section>
  `,
})
export class CommentsSection {
  private readonly sanitizer = inject(DomSanitizer);
  readonly comments = input<LegacyComment[]>([]);

  formatDate(iso: string): string {
    return formatSpanishDate(iso);
  }

  safeHtml(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
