import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TagRef } from '../data/content.model';
import { formatSpanishDate, postTitleTransitionName, readingMinutes } from '../data/slug-utils';

@Component({
  selector: 'zd-article-header',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="mb-10 flex flex-col gap-5">
      <nav aria-label="Migas de pan" class="flex flex-wrap items-center gap-2 text-base text-[var(--zd-text-secondary)]">
        <a routerLink="/" class="text-[var(--zd-text-secondary)] hover:text-[var(--zd-accent-sage)]">Inicio</a>
        <span aria-hidden="true">/</span>
        <a
          [routerLink]="'/' + year()"
          aria-current="false"
          class="tabular-nums text-[var(--zd-text-secondary)] hover:text-[var(--zd-accent-sage)]"
        >{{ year() }}</a>
      </nav>

      <h1
        class="zd-display-title m-0"
        [style.view-transition-name]="transitionName()"
        [innerHTML]="titleHtml() || title()"
      ></h1>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-[var(--zd-text-secondary)]">
        <time [attr.datetime]="date()">{{ formattedDate() }}</time>
        <span aria-hidden="true">·</span>
        <span>{{ readTimeLabel() }}</span>
        @if (wordCount() > 0) {
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">{{ wordCount() }} palabras</span>
        }
      </div>

      @if (tags().length > 0) {
        <div class="flex flex-wrap gap-x-4 gap-y-2">
          @for (tag of tags(); track tag.slug) {
            <a
              [routerLink]="'/etiqueta/' + tag.slug"
              class="inline-flex min-h-11 items-center text-base text-[var(--zd-accent-sage)]"
            >
              #{{ tag.name }}
            </a>
          }
        </div>
      }
    </header>
  `,
})
export class ArticleHeader {
  readonly title = input.required<string>();
  readonly titleHtml = input<string | undefined>(undefined);
  readonly slug = input.required<string>();
  readonly year = input.required<number>();
  readonly date = input.required<string>();
  readonly wordCount = input<number>(0);
  readonly tags = input<TagRef[]>([]);

  transitionName(): string {
    return postTitleTransitionName(this.slug());
  }

  formattedDate(): string {
    return formatSpanishDate(this.date());
  }

  readTimeLabel(): string {
    const mins = readingMinutes(this.wordCount());
    return `${mins} min de lectura`;
  }
}
