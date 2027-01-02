import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { BrandMark } from './brand-mark';

@Component({
  selector: 'zd-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, BrandMark],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="fixed inset-x-0 top-0 z-30 w-full transition-[transform,opacity] duration-200 ease-out will-change-transform"
      [class.-translate-y-full]="!isVisible()"
      [class.opacity-0]="!isVisible()"
      [class.pointer-events-none]="!isVisible()"
      [class.translate-y-0]="isVisible()"
      [class.opacity-100]="isVisible()"
      [class.border-b]="isScrolled()"
      [class.border-[var(--zd-border-hairline)]]="isScrolled()"
      [class.bg-[var(--zd-bg-overlay)]]="isScrolled()"
      [class.backdrop-blur-sm]="isScrolled()"
      [attr.inert]="!isVisible() ? '' : null"
    >
      <div class="mx-auto flex min-h-[var(--zd-header-height)] max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <zd-brand-mark />

        <nav aria-label="Navegación principal" class="flex items-center gap-2 sm:gap-5">
          <a
            routerLink="/archivo"
            routerLinkActive="text-[var(--zd-accent-sage)]"
            class="group inline-flex min-h-11 items-center gap-1.5 px-2 text-base text-[var(--zd-text-secondary)] no-underline transition-colors hover:text-[var(--zd-text-primary)] hover:no-underline"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" stroke-linecap="round" />
            </svg>
            <span class="group-hover:underline group-hover:underline-offset-4">Archivo</span>
          </a>
          <a
            routerLink="/p/publicaciones.html"
            routerLinkActive="text-[var(--zd-accent-sage)]"
            class="inline-flex min-h-11 items-center px-2 text-base text-[var(--zd-text-secondary)] no-underline transition-colors hover:text-[var(--zd-text-primary)] hover:underline hover:underline-offset-4"
          >
            Libro
          </a>
          <a
            routerLink="/p/me.html"
            routerLinkActive="text-[var(--zd-accent-sage)]"
            class="inline-flex min-h-11 items-center px-2 text-base text-[var(--zd-text-secondary)] no-underline transition-colors hover:text-[var(--zd-text-primary)] hover:underline hover:underline-offset-4"
          >
            Contacto
          </a>
        </nav>
      </div>
    </header>
  `,
})
export class SiteHeader {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  private lastScrollY = 0;
  private rafId: number | null = null;
  readonly isVisible = signal(true);
  readonly isScrolled = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.isVisible.set(true);
        if (isPlatformBrowser(this.platformId)) {
          this.lastScrollY = Math.max(0, window.scrollY);
          this.isScrolled.set(this.lastScrollY > 16);
        }
      });

    if (isPlatformBrowser(this.platformId)) {
      const isHomeRoute = () => {
        const path = this.router.url.split(/[?#]/)[0] || '/';
        return path === '/' || path === '';
      };

      const borderThreshold = () => {
        if (!isHomeRoute()) {
          return 16;
        }
        const h1 = this.doc.querySelector('main h1');
        if (h1) {
          const h1Top = h1.getBoundingClientRect().top + window.scrollY;
          return Math.max(16, h1Top);
        }
        return window.innerHeight * 0.5;
      };

      this.lastScrollY = Math.max(0, window.scrollY);
      this.isScrolled.set(this.lastScrollY > borderThreshold());
      let rafPending = false;

      const update = () => {
        rafPending = false;
        this.rafId = null;
        const currentY = Math.max(0, window.scrollY);
        const delta = currentY - this.lastScrollY;
        this.isScrolled.set(currentY > borderThreshold());

        if (currentY <= 80) {
          this.isVisible.set(true);
          this.lastScrollY = currentY;
        } else if (delta > 24) {
          this.isVisible.set(false);
          this.lastScrollY = currentY;
        } else if (delta < -24) {
          this.isVisible.set(true);
          this.lastScrollY = currentY;
        }
      };

      const onScroll = () => {
        if (!rafPending) {
          rafPending = true;
          const id = requestAnimationFrame(update);
          if (rafPending) {
            this.rafId = id;
          }
        }
      };

      window.addEventListener('scroll', onScroll, { passive: true });
      this.destroyRef.onDestroy(() => {
        window.removeEventListener('scroll', onScroll);
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      });
    }
  }
}
