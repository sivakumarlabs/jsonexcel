import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../core/site';

interface FooterLink {
  label: string;
  path?: string;
  href?: string;
}

interface FooterColumn {
  title: string;
  links: FooterLink[];
}

/**
 * Footer from the mockups. Links to pages that don't exist yet (CSV to JSON,
 * Excel to JSON, guides, changelog) are added as those pages ship, so the
 * site never links to a 404.
 */
export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    title: 'Converters',
    links: [
      { label: 'JSON to Excel', path: '/' },
      { label: 'JSON to CSV', path: '/json-to-csv' },
    ],
  },
  {
    title: 'Tools',
    links: [
      { label: 'Formatter', path: '/json-formatter' },
      { label: 'Validator', path: '/json-validator' },
      { label: 'Viewer', path: '/json-viewer' },
      { label: 'All tools', path: '/tools' },
    ],
  },
  {
    title: 'JsonExcel',
    links: [
      { label: 'About and privacy', path: '/privacy' },
      { label: 'Terms of use', path: '/terms' },
      { label: 'Third-party licences', href: '/third-party-licenses.txt' },
      { label: 'GitHub', href: SITE.github },
    ],
  },
];

@Component({
  selector: 'app-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.css',
})
export class SiteFooter {
  protected readonly columns = FOOTER_COLUMNS;
  protected readonly year = 2026;
  protected readonly owner = SITE.owner;
  protected readonly brand = SITE.brand;
}
