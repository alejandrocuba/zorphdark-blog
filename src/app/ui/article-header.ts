import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { postTitleTransitionName } from '../data/slug-utils';

@Component({
  selector: 'zd-article-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <h1
        class="zd-display-title m-0"
        [style.view-transition-name]="transitionName()"
        [innerHTML]="titleHtml() || title()"
      ></h1>
    </header>
  `,
})
export class ArticleHeader {
  readonly title = input.required<string>();
  readonly titleHtml = input<string | undefined>(undefined);
  readonly slug = input.required<string>();

  transitionName(): string {
    return postTitleTransitionName(this.slug());
  }
}
