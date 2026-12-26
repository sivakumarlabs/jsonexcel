import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GUIDE_GROUPS, GUIDES } from './guide-list';
import { GuideNav } from './guide-nav';

/** "/guides": the side menu, and each topic's guides with a one-line summary. */
@Component({
  selector: 'app-guides-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, GuideNav],
  template: `
    <div class="container page guide docs">
      <app-guide-nav class="aside" />
      <article class="main">
        <nav class="crumbs" aria-label="Breadcrumb">
          <ol>
            <li><a routerLink="/">Home</a></li>
            <li aria-current="page">Guides</li>
          </ol>
        </nav>
        <h1>Guides</h1>
        <p class="lead-in">Practical answers to common JSON errors, and step-by-step how-tos for every tool: converting, checking, comparing and querying JSON and XML. Each has worked examples and a link to the tool, which runs in your browser.</p>
        @for (g of groups; track g.label) {
          <section [attr.aria-labelledby]="'h-' + g.kind">
            <h2 [id]="'h-' + g.kind">{{ g.label }}</h2>
            <ul class="index">
              @for (item of g.items; track item.slug) {
                <li>
                  <a [routerLink]="'/guides/' + item.slug">{{ item.name }}</a>
                  <p>{{ item.summary }}</p>
                </li>
              }
            </ul>
          </section>
        }
      </article>
    </div>
  `,
  styleUrls: ['../privacy/privacy-page.css', './guide-page.css'],
})
export class GuidesPage {
  protected readonly groups = GUIDE_GROUPS.map((g) => ({ ...g, items: GUIDES.filter((x) => x.kind === g.kind) }));
}
