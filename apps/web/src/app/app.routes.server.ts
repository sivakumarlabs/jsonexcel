import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Every page is prerendered to static HTML at build time, so crawlers and
 * no-JavaScript visitors get the full content. Unknown URLs fall back to
 * client rendering (the host serves 404.html for them).
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'json-to-csv', renderMode: RenderMode.Prerender },
  { path: 'json-formatter', renderMode: RenderMode.Prerender },
  { path: 'json-validator', renderMode: RenderMode.Prerender },
  { path: 'json-viewer', renderMode: RenderMode.Prerender },
  { path: 'tools', renderMode: RenderMode.Prerender },
  { path: 'privacy', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
