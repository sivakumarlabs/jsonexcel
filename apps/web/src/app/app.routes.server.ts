import { RenderMode, ServerRoute } from '@angular/ssr';
import { GUIDES } from './pages/guides/guide-list';

/**
 * Every page is prerendered to static HTML at build time, so crawlers and
 * no-JavaScript visitors get the full content. Unknown URLs fall back to
 * client rendering; /404 is prerendered and served by the host as 404.html.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'json-to-csv', renderMode: RenderMode.Prerender },
  { path: 'csv-to-json', renderMode: RenderMode.Prerender },
  { path: 'excel-to-json', renderMode: RenderMode.Prerender },
  { path: 'json-compare', renderMode: RenderMode.Prerender },
  { path: 'flatten-json', renderMode: RenderMode.Prerender },
  { path: 'json-schema-generator', renderMode: RenderMode.Prerender },
  { path: 'json-schema-validator', renderMode: RenderMode.Prerender },
  { path: 'jsonpath', renderMode: RenderMode.Prerender },
  { path: 'json-filter', renderMode: RenderMode.Prerender },
  { path: 'json-sample-data', renderMode: RenderMode.Prerender },
  { path: 'xml-viewer', renderMode: RenderMode.Prerender },
  { path: 'xml-formatter', renderMode: RenderMode.Prerender },
  { path: 'xml-validator', renderMode: RenderMode.Prerender },
  { path: 'xml-compare', renderMode: RenderMode.Prerender },
  { path: 'xml-to-json', renderMode: RenderMode.Prerender },
  { path: 'json-to-xml', renderMode: RenderMode.Prerender },
  { path: 'json-to-yaml', renderMode: RenderMode.Prerender },
  { path: 'json-to-typescript', renderMode: RenderMode.Prerender },
  { path: 'json-to-sql', renderMode: RenderMode.Prerender },
  { path: 'json-minify', renderMode: RenderMode.Prerender },
  { path: 'json-repair', renderMode: RenderMode.Prerender },
  { path: 'json-escape', renderMode: RenderMode.Prerender },
  { path: 'json-unescape', renderMode: RenderMode.Prerender },
  { path: 'jsonl-to-json', renderMode: RenderMode.Prerender },
  { path: 'json-to-jsonl', renderMode: RenderMode.Prerender },
  { path: 'jwt-decoder', renderMode: RenderMode.Prerender },
  { path: 'xml-to-excel', renderMode: RenderMode.Prerender },
  { path: 'xpath-tester', renderMode: RenderMode.Prerender },
  { path: 'json-formatter', renderMode: RenderMode.Prerender },
  { path: 'json-validator', renderMode: RenderMode.Prerender },
  { path: 'json-viewer', renderMode: RenderMode.Prerender },
  { path: 'tools', renderMode: RenderMode.Prerender },
  { path: 'privacy', renderMode: RenderMode.Prerender },
  { path: 'terms', renderMode: RenderMode.Prerender },
  { path: 'guides', renderMode: RenderMode.Prerender },
  ...GUIDES.map((g) => ({ path: `guides/${g.slug}`, renderMode: RenderMode.Prerender as const })),
  { path: '404', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
