import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { LegacyComment } from '../data/content.model';
import { formatSpanishDate } from '../data/slug-utils';

@Component({
  selector: 'zd-comments-section',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (comments().length > 0) {
      <section
        aria-labelledby="zd-comments-heading"
        class="mt-14"
        data-pagefind-ignore
      >
        <h2 id="zd-comments-heading" class="zd-eyebrow-heading m-0 mb-2">
          Comentarios archivados
        </h2>
        <p class="m-0 mb-6 text-sm text-[var(--zd-text-secondary)]">
          Los siguientes comentarios son archivados de la versión anterior alojada en Blogger. Actualmente los comentarios están deshabilitados. Usa el
          <a
            routerLink="/p/me.html"
            class="text-[var(--zd-accent-sage)] no-underline hover:underline hover:underline-offset-4"
          >formulario de contacto</a>
          para enviar un mensaje.
        </p>

        <ol class="flex flex-col divide-y divide-[var(--zd-border-hairline)]">
          @for (comment of comments(); track comment.id) {
            <li class="py-6">
              <article>
                <header class="mb-2 flex flex-wrap items-baseline gap-x-3 text-base">
                  <strong class="font-semibold text-[var(--zd-text-primary)]">{{ comment.author }}</strong>
                  <time [attr.datetime]="comment.date" class="text-[var(--zd-text-secondary)]">
                    {{ formatDate(comment.date) }}
                  </time>
                </header>
                <div class="zd-prose text-base text-[var(--zd-text-secondary)]" [innerHTML]="safeHtml(comment.contentHtml)"></div>
              </article>
            </li>
          }
        </ol>
        <!-- Optional future Giscus mount point (disabled by default to protect CWV / Lighthouse 100) -->
      </section>
    }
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
