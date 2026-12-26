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
 * Footer from the mockups. Links to pages that don't exist yet (guides,
 * changelog) are added as those pages ship, so the site never links to a 404.
 * Every other tool is one click away under "All tools".
 */
export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    title: 'Converters',
    links: [
      { label: 'JSON to Excel', path: '/' },
      { label: 'JSON to CSV', path: '/json-to-csv' },
      { label: 'CSV to JSON', path: '/csv-to-json' },
      { label: 'Excel to JSON', path: '/excel-to-json' },
      { label: 'JSON to SQL', path: '/json-to-sql' },
      { label: 'JSON to YAML', path: '/json-to-yaml' },
      { label: 'JSON to TypeScript', path: '/json-to-typescript' },
      { label: 'JSONL to JSON', path: '/jsonl-to-json' },
    ],
  },
  {
    title: 'Tools',
    links: [
      { label: 'Formatter', path: '/json-formatter' },
      { label: 'Validator', path: '/json-validator' },
      { label: 'Viewer', path: '/json-viewer' },
      { label: 'JSON Compare', path: '/json-compare' },
      { label: 'JWT Decoder', path: '/jwt-decoder' },
      { label: 'JSON Minify', path: '/json-minify' },
      { label: 'JSON Repair', path: '/json-repair' },
      { label: 'All tools', path: '/tools' },
    ],
  },
  {
    title: 'XML tools',
    links: [
      { label: 'XML Viewer', path: '/xml-viewer' },
      { label: 'XML Formatter', path: '/xml-formatter' },
      { label: 'XML Compare', path: '/xml-compare' },
      { label: 'XML to JSON', path: '/xml-to-json' },
      { label: 'XML to Excel', path: '/xml-to-excel' },
    ],
  },
  {
    title: 'JsonExcel',
    links: [
      { label: 'Guides', path: '/guides' },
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
