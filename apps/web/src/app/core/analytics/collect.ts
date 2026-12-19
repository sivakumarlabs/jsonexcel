/**
 * Server side of analytics, run by the Cloudflare Pages Function at
 * /api/event (functions/api/event.ts). Kept here, next to the event list, so
 * the same checks are tested with the app. Not part of the browser bundle.
 *
 * Stores only events that pass checkEvent, as counts in Workers Analytics
 * Engine. Never stores the IP address, user agent, country or any header.
 */
import { MAX_BODY_BYTES, MAX_EVENTS, checkEvent, type AnalyticsEvent } from './events';

/** The part of the Workers Analytics Engine binding that is used. */
export interface AnalyticsDataset {
  writeDataPoint(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
}

export interface CollectEnv {
  /** Analytics Engine binding, added in the Cloudflare dashboard. Without it, nothing is stored. */
  ANALYTICS?: AnalyticsDataset;
}

const NO_STORE = { 'Cache-Control': 'no-store' };

function reply(status: number, extra: Record<string, string> = {}): Response {
  return new Response(null, { status, headers: { ...NO_STORE, ...extra } });
}

/** Which deployment counted the event: the live site, or a preview (staging). */
export function siteOf(host: string): 'production' | 'preview' {
  return host === 'jsonexcel.com' ? 'production' : 'preview';
}

/** The stored data point for one event: fixed values only. */
export function dataPoint(event: AnalyticsEvent, site: string) {
  const fields: string[] = (() => {
    switch (event.e) {
      case 'page':
        return [event.p, event.r];
      case 'use':
        return [event.t, event.via, event.s];
      case 'download':
        return [event.t, event.f];
      case 'handoff':
        return [event.t, event.to];
      case 'feedback':
        return [event.t, event.a];
      case 'problem':
        return event.c ? [event.t, event.c] : [event.t];
      default:
        return [event.t];
    }
  })();
  return { indexes: [event.e], blobs: [site, event.e, ...fields], doubles: [1] };
}

export async function collect(request: Request, env: CollectEnv): Promise<Response> {
  if (request.method !== 'POST') return reply(405, { Allow: 'POST' });

  const url = new URL(request.url);
  // Browsers send Origin on POST: only this site's own pages may count.
  const origin = request.headers.get('Origin');
  if (origin !== null) {
    let host = '';
    try {
      host = new URL(origin).host;
    } catch {
      // An unreadable origin is refused below.
    }
    if (host !== url.host) return reply(403);
  }

  const declared = Number(request.headers.get('Content-Length') ?? '0');
  if (declared > MAX_BODY_BYTES) return reply(413);
  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) return reply(413);

  let list: unknown;
  try {
    list = JSON.parse(body);
  } catch {
    return reply(400);
  }
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_EVENTS) return reply(400);

  const site = siteOf(url.hostname);
  for (const item of list) {
    const event = checkEvent(item);
    if (!event) continue; // Anything not on the list is dropped, never stored.
    try {
      env.ANALYTICS?.writeDataPoint(dataPoint(event, site));
    } catch {
      // Counting is best effort.
    }
  }
  return reply(204);
}
