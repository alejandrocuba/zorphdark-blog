import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { ContentStore } from '../data/content-store';
import type { StaticPageContent } from '../data/content.model';
import { SeoMeta } from '../layout/seo-meta';
import { NotFoundPage } from './not-found-page';

@Component({
  selector: 'zd-static-page',
  standalone: true,
  imports: [NotFoundPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (page(); as entry) {
      <article class="zd-reading-lane py-12 sm:py-16">
        <header class="mb-10">
          <h1 class="zd-display-title m-0">{{ entry.title }}</h1>
        </header>
        <div class="zd-prose" [innerHTML]="safeContent(entry.contentHtml)"></div>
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
  private readonly store = inject(ContentStore);
  private readonly seo = inject(SeoMeta);
  private readonly sanitizer = inject(DomSanitizer);

  readonly page = signal<StaticPageContent | null>(null);
  readonly notFound = signal(false);

  async ngOnInit(): Promise<void> {
    this.route.paramMap.subscribe(async (params) => {
      const slug = (params.get('slug') || '').replace(/\.html$/, '');
      const entry = await this.store.loadPage(slug);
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
        noindex: entry.noindex,
      });
    });
  }

  safeContent(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }
}
