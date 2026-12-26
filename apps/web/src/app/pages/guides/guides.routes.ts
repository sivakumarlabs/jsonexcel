import type { Routes } from '@angular/router';
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd } from '../../shared/faq-json-ld';
import { GUIDES } from './guide-list';

/**
 * /guides and every guide, loaded only when a guide page is opened, so the
 * list of titles and descriptions stays out of the first download.
 */
export const GUIDE_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./guides-page').then((m) => m.GuidesPage),
    data: {
      seo: {
        title: 'JSON and XML Guides – Errors Explained and How-tos | JsonExcel',
        description:
          'Practical guides: JSON error messages explained, JSON in Excel, and step-by-step how-tos for converting, checking and comparing JSON and XML.',
        path: '/guides',
        jsonLd: [
          breadcrumbJsonLd([
            ['Home', '/'],
            ['Guides', '/guides'],
          ]),
        ],
      },
    },
  },
  // One route per guide; the FAQ structured data loads with the article.
  ...GUIDES.map((g) => ({
    path: g.slug,
    loadComponent: () => import('./guide-page').then((m) => m.GuidePage),
    resolve: {
      faqLd: () => import('./guides-content').then((m) => faqJsonLd(m.GUIDE_ARTICLES[g.slug]!.faqs)),
    },
    data: {
      slug: g.slug,
      seo: {
        title: g.title,
        description: g.description,
        path: `/guides/${g.slug}`,
        jsonLd: [
          articleJsonLd({ headline: g.title.replace(/ \| JsonExcel$/, ''), description: g.description, path: `/guides/${g.slug}`, published: g.published, modified: g.modified }),
          breadcrumbJsonLd([
            ['Home', '/'],
            ['Guides', '/guides'],
            [g.name, `/guides/${g.slug}`],
          ]),
        ],
      },
    },
  })),
];
