import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

export interface StubData {
  heading: string;
  intro: string;
}

/**
 * Temporary page body while each tool is built: the page's real H1 and intro
 * from the mockups. Replaced screen by screen; never shipped to production.
 */
@Component({
  selector: 'app-page-stub',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="container stub" [attr.aria-labelledby]="'page-h'">
      <h1 id="page-h">{{ data.heading }}</h1>
      <p class="lead">{{ data.intro }}</p>
      <p class="badge">Coming soon</p>
    </section>
  `,
  styles: `
    .stub {
      padding-top: 40px;
      padding-bottom: 64px;
      display: grid;
      gap: 12px;
      justify-items: start;
    }
    h1 {
      font-size: 30px;
      letter-spacing: -0.02em;
    }
  `,
})
export class PageStub {
  protected readonly data = inject(ActivatedRoute).snapshot.data['stub'] as StubData;
}
