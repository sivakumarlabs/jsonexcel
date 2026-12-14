import { Routes } from '@angular/router';
import type { PageSeo } from './core/seo.service';
import { SITE } from './core/site';
import type { StubData } from './pages/page-stub';
import { FAQS } from './pages/home/home-content';

const stub = () => import('./pages/page-stub').then((m) => m.PageStub);

function page(seo: PageSeo, stubData?: StubData) {
  return stubData ? { seo, stub: stubData } : { seo };
}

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
          publisher: { '@type': 'Organization', name: SITE.publisher },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        },
      ],
    }),
  },
  {
    path: 'json-to-csv',
    loadComponent: stub,
    data: page(
      {
        title: 'JSON to CSV Converter – Nested JSON to CSV Online | JsonExcel',
        description:
          'Turn a JSON array into CSV you can open anywhere. Nested fields become columns, with your choice of delimiter. Runs in your browser; nothing is uploaded.',
        path: '/json-to-csv',
      },
      {
        heading: 'JSON to CSV converter',
        intro: 'Turn a JSON array into a CSV file you can open anywhere. Nested fields become columns. Runs in your browser, nothing is uploaded.',
      },
    ),
  },
  {
    path: 'json-formatter',
    loadComponent: stub,
    data: page(
      {
        title: 'JSON Formatter & Beautifier – Pretty Print or Minify | JsonExcel',
        description:
          'Pretty print or minify JSON with 2 spaces, 4 spaces or tabs, and optionally sort keys. Numbers and escapes are kept exactly. Private, in your browser.',
        path: '/json-formatter',
      },
      { heading: 'JSON Formatter', intro: 'Pretty print or minify JSON with your preferred indentation.' },
    ),
  },
  {
    path: 'json-validator',
    loadComponent: stub,
    data: page(
      {
        title: 'JSON Validator – Find Errors by Line and Column | JsonExcel',
        description:
          'Check JSON for syntax errors with the exact line and column, a plain-English explanation and a one-click fix. Runs privately in your browser.',
        path: '/json-validator',
      },
      { heading: 'JSON Validator', intro: 'Find syntax errors with exact line and column, explained in plain English.' },
    ),
  },
  {
    path: 'json-viewer',
    loadComponent: stub,
    data: page(
      {
        title: 'JSON Viewer – Explore JSON as a Searchable Tree | JsonExcel',
        description:
          'Explore any JSON as a collapsible tree. Search keys and values, and copy paths as JSONPath, JavaScript, Python or jq. Private, in your browser.',
        path: '/json-viewer',
      },
      { heading: 'JSON Viewer', intro: 'Explore any JSON as a tree. Click a node to see its path and value.' },
    ),
  },
  {
    path: 'tools',
    loadComponent: stub,
    data: page(
      {
        title: 'Free JSON Tools – Convert, Format, Validate, View | JsonExcel',
        description:
          'Every JsonExcel tool runs entirely in your browser: JSON to Excel, JSON to CSV, formatter, validator and viewer. No sign-up and no uploads.',
        path: '/tools',
      },
      {
        heading: 'JSON tools',
        intro: 'Every tool runs entirely in your browser. No sign-up, no uploads, no limits on how often you use them.',
      },
    ),
  },
  {
    path: 'privacy',
    loadComponent: stub,
    data: page(
      {
        title: 'About and Privacy – Your Data Stays on Your Device | JsonExcel',
        description:
          'JsonExcel converts JSON inside your browser tab. There is no upload server, no accounts and no tracking cookies. Here is how to verify it yourself.',
        path: '/privacy',
      },
      {
        heading: "Your data stays on your device. That's the whole design.",
        intro:
          'Every tool here runs inside your browser, so there is nothing for us to see, store or lose.',
      },
    ),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
    data: page({
      title: 'Page not found | JsonExcel',
      description: 'This page does not exist. Try the JSON to Excel converter or one of the other JSON tools.',
      path: '/404',
      noindex: true,
    }),
  },
];
