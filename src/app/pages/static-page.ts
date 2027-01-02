import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import type { StaticPageContent } from '../data/content.model';
import { SeoMeta } from '../layout/seo-meta';
import { ContactForm } from '../ui/contact-form';
import { NotFoundPage } from './not-found-page';

@Component({
  selector: 'zd-static-page',
  standalone: true,
  imports: [ContactForm, NotFoundPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (page(); as entry) {
      <article class="zd-reading-lane py-12 sm:py-16">
        <header class="mb-10">
          <h1 class="zd-display-title m-0">{{ entry.title }}</h1>
        </header>
        <div class="zd-prose" [innerHTML]="safeContent(entry.contentHtml)"></div>
        @if (entry.slug === 'me') {
          @defer (hydrate on viewport) {
            <zd-contact-form />
          }
        }
      </article>
    } @else if (notFound()) {
      <zd-not-found-page />
    } @else {
      <div class="zd-reading-lane py-16 text-base text-[var(--zd-text-secondary)]">
        Cargando página…
      </div>
    }
  `,
})
export class StaticPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoMeta);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly page = signal<StaticPageContent | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      const entry = (data['page'] as StaticPageContent | null | undefined) ?? null;
      if (!entry) {
        this.page.set(null);
        this.notFound.set(true);
        return;
      }
      this.notFound.set(false);
      this.page.set(entry);
      this.seo.update({
        title: `${entry.title} — ZorphDark`,
        description: entry.description,
        path: entry.originalPath,
        type: 'website',
        noindex: false,
      });
    });
  }

  safeContent(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
