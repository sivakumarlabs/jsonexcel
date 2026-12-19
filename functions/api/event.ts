/**
 * Cloudflare Pages Function for POST /api/event: anonymous, cookie-free
 * counts of page views and tool use. All checks live in collect.ts, which
 * accepts only the fixed values listed in events.ts.
 *
 * Needs an Analytics Engine binding named ANALYTICS (Cloudflare dashboard:
 * Workers & Pages → jsonexcel → Settings → Bindings). Without it, requests
 * are accepted and nothing is stored.
 */
import { collect, type CollectEnv } from '../../apps/web/src/app/core/analytics/collect';

export const onRequest = (context: { request: Request; env: CollectEnv }): Promise<Response> =>
  collect(context.request, context.env);
