import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GUIDES } from './guide-list';

/** "/guides": every guide, errors first, then how-tos. */
@Component({
  selector: 'app-guides-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <article class="container page guide">
      <nav class="crumbs" aria-label="Breadcrumb">
        <ol>
          <li><a routerLink="/">Home</a></li>
          <li aria-current="page">Guides</li>
        </ol>
      </nav>
      <h1>JSON guides: errors explained, and getting JSON into Excel</h1>
      <p class="lead-in">Short, practical answers to the questions people search for most, each with examples and a tool to check your own data in the browser.</p>
      <section aria-labelledby="errors-h">
        <h2 id="errors-h">JSON error messages</h2>
        <ul class="index">
          @for (g of errors; track g.slug) {
            <li>
              <a [routerLink]="'/guides/' + g.slug"><strong>{{ g.name }}</strong><span>{{ g.summary }}</span></a>
            </li>
          }
        </ul>
      </section>
      <section aria-labelledby="howto-h">
        <h2 id="howto-h">JSON and Excel</h2>
        <ul class="index">
          @for (g of howTos; track g.slug) {
            <li>
              <a [routerLink]="'/guides/' + g.slug"><strong>{{ g.name }}</strong><span>{{ g.summary }}</span></a>
            </li>
          }
        </ul>
      </section>
    </article>
  `,
  styleUrls: ['../privacy/privacy-page.css', './guide-page.css'],
})
export class GuidesPage {
  protected readonly errors = GUIDES.filter((g) => g.kind === 'error');
  protected readonly howTos = GUIDES.filter((g) => g.kind === 'how-to');
}
