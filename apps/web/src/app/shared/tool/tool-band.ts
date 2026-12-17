import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The top of a single-purpose tool page (mockup 10): a surface band with the
 * breadcrumb, the H1 and a one-sentence intro, then the tool itself (projected).
 */
@Component({
  selector: 'app-tool-band',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="band">
      <div class="tool" [class.container]="!wide()" [class.container-wide]="wide()">
        <nav class="crumbs" aria-label="Breadcrumb">
          <ol>
            <li><a routerLink="/">Home</a></li>
            <li><a routerLink="/tools">Tools</a></li>
            <li aria-current="page">{{ crumb() }}</li>
          </ol>
        </nav>
        <h1>{{ heading() }}</h1>
        <p class="intro">{{ intro() }}</p>
        <ng-content />
      </div>
    </section>
  `,
  styles: `
    .band {
      border-bottom: 1px solid var(--bd);
      background: var(--bg2);
    }
    .tool {
      padding-top: 32px;
      padding-bottom: 48px;
    }
    .crumbs ol {
      display: flex;
      flex-wrap: wrap;
      margin: 0 0 16px;
      padding: 0;
      list-style: none;
      color: var(--tx2);
      font-size: 13px;
    }
    .crumbs li + li::before {
      content: '/';
      margin: 0 6px;
    }
    .crumbs a {
      color: inherit;
      text-decoration: none;
    }
    .crumbs a:hover {
      color: var(--tx);
      text-decoration: underline;
    }
    h1 {
      font-size: 40px;
      letter-spacing: -0.02em;
    }
    .intro {
      max-width: 660px;
      margin: 8px 0 28px;
      color: var(--tx2);
      font-size: 17px;
      line-height: 1.55;
    }
    @media (max-width: 767.98px) {
      .tool {
        padding-top: 20px;
        padding-bottom: 32px;
      }
      h1 {
        font-size: 28px;
      }
      .intro {
        font-size: 16px;
      }
    }
  `,
})
export class ToolBand {
  /** Breadcrumb label, e.g. "CSV to JSON". */
  readonly crumb = input.required<string>();
  readonly heading = input.required<string>();
  readonly intro = input.required<string>();
  readonly wide = input(false);
}
