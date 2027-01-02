import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteHeader } from './layout/header';
import { SiteFooter } from './layout/footer';

@Component({
  selector: 'zorphdark-root',
  standalone: true,
  imports: [RouterOutlet, SiteHeader, SiteFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#main-content" class="zd-skip-link">Saltar al contenido</a>
    <div class="flex min-h-screen flex-col bg-[var(--zd-bg-canvas)] text-[var(--zd-text-primary)]">
      <zd-header />
      <main id="main-content" class="flex-1 pt-[var(--zd-header-height)] pb-24" data-pagefind-body>
        <router-outlet />
      </main>
      @defer (hydrate on idle) {
        <zd-footer />
      } @placeholder {
        <zd-footer />
      }
    </div>
  `,
})
export class AppRoot {}
