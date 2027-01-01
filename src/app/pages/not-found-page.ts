import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoMeta } from '../layout/seo-meta';

@Component({
  selector: 'zd-not-found-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="zd-reading-lane flex min-h-[58vh] flex-col justify-center gap-6 py-20 text-center">
      <h1 class="zd-display-title m-0">404 — Página no encontrada</h1>
      <p class="m-0 text-base text-[var(--zd-text-secondary)]">
        La dirección solicitada no existe en este archivo.
      </p>
      <div class="flex flex-wrap justify-center gap-4 pt-2">
        <a
          routerLink="/"
          class="inline-flex min-h-11 items-center rounded-full border border-[var(--zd-border-strong)] px-6 py-2.5 text-base text-[var(--zd-text-primary)] hover:border-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage)] hover:no-underline"
        >
          Volver al inicio
        </a>
        <a
          routerLink="/archivo"
          class="inline-flex min-h-11 items-center rounded-full border border-[var(--zd-border-hairline)] px-6 py-2.5 text-base text-[var(--zd-accent-sage)] hover:border-[var(--zd-accent-sage)] hover:no-underline"
        >
          Explorar archivo
        </a>
      </div>
    </section>
  `,
})
export class NotFoundPage implements OnInit {
  private readonly seo = inject(SeoMeta);

  ngOnInit(): void {
    this.seo.update({
      title: '404 — Página no encontrada | ZorphDark',
      description: 'La dirección solicitada no existe en ZorphDark.',
      path: '/404',
      type: 'website',
      noindex: true,
    });
  }
}
