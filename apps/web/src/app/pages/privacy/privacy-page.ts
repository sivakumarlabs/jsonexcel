import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/site';
import { Icon } from '../../shared/icon';

/** Shown on the page; change it whenever the policy text changes. */
export const PRIVACY_UPDATED = '15 December 2026';

/** "/privacy" (mockup 11): about JsonExcel and how data is handled. */
@Component({
  selector: 'app-privacy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RouterLink],
  templateUrl: './privacy-page.html',
  styleUrl: './privacy-page.css',
})
export class PrivacyPage {
  protected readonly github = SITE.github;
  protected readonly issues = `${SITE.github}/issues`;
  protected readonly publisher = SITE.publisher;
  protected readonly updated = PRIVACY_UPDATED;
}
