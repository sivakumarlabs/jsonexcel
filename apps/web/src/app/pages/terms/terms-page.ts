import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/site';

/** Shown on the page; change it whenever the terms change. */
export const TERMS_UPDATED = '15 December 2026';

/**
 * "/terms": Terms of Use. No mockup exists; it follows the Privacy page's layout.
 * The text is a plain-language starting draft, not legal advice: have it reviewed
 * before adding paid features.
 */
@Component({
  selector: 'app-terms-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './terms-page.html',
  styleUrl: './terms-page.css',
})
export class TermsPage {
  protected readonly owner = SITE.owner;
  protected readonly brand = SITE.brand;
  protected readonly country = SITE.country;
  protected readonly site = SITE.url.replace('https://', '');
  protected readonly github = SITE.github;
  protected readonly issues = `${SITE.github}/issues`;
  protected readonly updated = TERMS_UPDATED;
}
