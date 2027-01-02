import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'zd-brand-mark',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink="/"
      aria-label="ZorphDark — Inicio"
      class="zd-brand-wordmark inline-flex min-h-11 items-center px-1 text-[var(--zd-text-primary)] transition-colors hover:text-[var(--zd-accent-sage)] hover:no-underline"
    >
      <span aria-hidden="true">ZorphDark</span>
    </a>
  `,
})
export class BrandMark {}
