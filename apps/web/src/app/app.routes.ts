import { Routes } from '@angular/router';
import type { PageSeo } from './core/seo.service';
import { SITE } from './core/site';
import { FAQS } from './pages/home/home-content';
import { FORMATTER_GUIDE } from './pages/formatter/formatter-content';
import { VALIDATOR_GUIDE } from './pages/validator/validator-content';
import { VIEWER_GUIDE } from './pages/viewer/viewer-content';
import { JSON_TO_CSV_GUIDE } from './pages/json-to-csv/json-to-csv-content';
import { TOOLS } from './pages/tools/tools-content';
import { breadcrumbJsonLd, faqJsonLd } from './shared/faq-json-ld';

function page(seo: PageSeo) {
  return { seo };
}

const notFound = {
  loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
  data: page({
    title: 'Page not found | JsonExcel',
    description:
      'This page does not exist. Try the JSON to Excel converter or one of the other JSON tools.',
    path: '/404',
    noindex: true,
  }),
};

/**
 * One URL per search intent (design spec, "Sitemap and SEO mapping").
 * Converter steps 02–05 are states of "/", not URLs. Old or alternative
 * URLs (/json-to-excel, /json-explorer, /about) are 301-redirected by the
 * host (public/_redirects), so they never compete with the canonical page.
 */

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home-page').then((m) => m.HomePage),
    data: page({
      title: 'JSON to Excel Converter – Free, Private, No Upload | JsonExcel',
      description:
        'Convert JSON to Excel (.xlsx) or CSV in your browser. Nested objects and arrays become clean columns and linked sheets. Nothing is uploaded.',
      path: '/',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'JsonExcel – JSON to Excel converter',
          url: `${SITE.url}/`,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Any (runs in the browser)',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          publisher: { '@type': 'Person', name: SITE.owner },
        },
        faqJsonLd(FAQS),
      ],
    }),
  },
  {
    path: 'json-to-csv',
    loadComponent: () => import('./pages/json-to-csv/json-to-csv-page').then((m) => m.JsonToCsvPage),
    data: page({
      title: 'JSON to CSV Converter – Nested JSON to CSV Online | JsonExcel',
      description:
        'Turn a JSON array into CSV you can open anywhere. Nested fields become columns, with your choice of delimiter. Runs in your browser; nothing is uploaded.',
      path: '/json-to-csv',
      jsonLd: [
        faqJsonLd(JSON_TO_CSV_GUIDE.faqs),
        breadcrumbJsonLd([
          ['Home', '/'],
          ['Tools', '/tools'],
          ['JSON to CSV', '/json-to-csv'],
        ]),
      ],
    }),
  },
  {
    path: 'json-formatter',
    loadComponent: () => import('./pages/formatter/formatter-page').then((m) => m.FormatterPage),
    data: page({
      title: 'JSON Formatter & Beautifier – Pretty Print or Minify | JsonExcel',
      description:
        'Pretty print or minify JSON with 2 spaces, 4 spaces or tabs, and optionally sort keys. Numbers and escapes are kept exactly. Private, in your browser.',
      path: '/json-formatter',
      jsonLd: [faqJsonLd(FORMATTER_GUIDE.faqs)],
    }),
  },
  {
    path: 'json-validator',
    loadComponent: () => import('./pages/validator/validator-page').then((m) => m.ValidatorPage),
    data: page({
      title: 'JSON Validator – Find Errors by Line and Column | JsonExcel',
      description:
        'Check JSON for syntax errors with the exact line and column, a plain-English explanation and a one-click fix. Runs privately in your browser.',
      path: '/json-validator',
      jsonLd: [faqJsonLd(VALIDATOR_GUIDE.faqs)],
    }),
  },
  {
    path: 'json-viewer',
    loadComponent: () => import('./pages/viewer/viewer-page').then((m) => m.ViewerPage),
    data: page({
      title: 'JSON Viewer – Explore JSON as a Searchable Tree | JsonExcel',
      description:
        'Explore any JSON as a collapsible tree. Search keys and values, and copy paths as JSONPath, JavaScript, Python or jq. Private, in your browser.',
      path: '/json-viewer',
      jsonLd: [faqJsonLd(VIEWER_GUIDE.faqs)],
    }),
  },
  {
    path: 'tools',
    loadComponent: () => import('./pages/tools/tools-page').then((m) => m.ToolsPage),
    data: page({
      title: 'Free JSON Tools – Convert, Format, Validate, View | JsonExcel',
      description:
        'Every JsonExcel tool runs entirely in your browser: JSON to Excel, JSON to CSV, formatter, validator and viewer. No sign-up and no uploads.',
      path: '/tools',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'JsonExcel tools',
          itemListElement: TOOLS.filter((t) => t.path).map((t, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: t.name,
            url: `${SITE.url}${t.path}`,
          })),
        },
      ],
    }),
  },
  {
    path: 'privacy',
    loadComponent: () => import('./pages/privacy/privacy-page').then((m) => m.PrivacyPage),
    data: page({
      title: 'About and Privacy – Your Data Stays on Your Device | JsonExcel',
      description:
        'JsonExcel converts JSON inside your browser tab. There is no upload server, no accounts and no tracking cookies. Here is how to verify it yourself.',
      path: '/privacy',
    }),
  },
  {
    path: 'terms',
    loadComponent: () => import('./pages/terms/terms-page').then((m) => m.TermsPage),
    data: page({
      title: 'Terms of Use | JsonExcel',
      description:
        'The terms for using JsonExcel, the free browser-based JSON tools: your data and output, the MIT-licensed code, no warranty, and Indian law.',
      path: '/terms',
    }),
  },
  // /404 is prerendered to 404.html, which the host serves for every unknown URL.
  { path: '404', ...notFound },
  { path: '**', ...notFound },
];
