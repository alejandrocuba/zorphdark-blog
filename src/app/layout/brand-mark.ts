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
      class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--zd-text-primary)] bg-[var(--zd-bg-surface)]/70 font-[family-name:var(--zd-font-display)] text-lg tracking-tight text-[var(--zd-text-primary)] transition-colors hover:border-[var(--zd-accent-sage)] hover:text-[var(--zd-accent-sage)] hover:no-underline"
    >
      <span aria-hidden="true">zD</span>
    </a>
  `,
})
export class BrandMark {}
