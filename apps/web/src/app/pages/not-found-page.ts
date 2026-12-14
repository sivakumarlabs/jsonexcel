import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="container nf" aria-labelledby="nf-h">
      <h1 id="nf-h">Page not found</h1>
      <p class="lead">That page doesn't exist. These do:</p>
      <ul>
        <li><a routerLink="/">Convert JSON to Excel</a></li>
        <li><a routerLink="/json-formatter">JSON Formatter</a></li>
        <li><a routerLink="/json-validator">JSON Validator</a></li>
        <li><a routerLink="/tools">All JSON tools</a></li>
      </ul>
    </section>
  `,
  styles: `
    .nf {
      padding-top: 56px;
      padding-bottom: 80px;
      display: grid;
      gap: 16px;
    }
    h1 {
      font-size: 30px;
    }
    ul {
      margin: 0;
      padding-left: 20px;
      display: grid;
      gap: 8px;
    }
  `,
})
export class NotFoundPage {}
