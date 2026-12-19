import { DOCUMENT, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import {
  type AnalyticsEvent,
  MAX_EVENTS,
  type PagePath,
  type Signal,
  type Tool,
  formatOf,
  pageOf,
  problemCategory,
  referrerOf,
  setAnalyticsSink,
  sizeBucket,
  toolOf,
} from './events';

/** The endpoint, on this site (the CSP allows connections to 'self' only). */
export const ANALYTICS_URL = '/api/event';
/** Events wait this long so a burst goes in one request. */
const FLUSH_DELAY_MS = 5000;

/** Hosts that count: the live site and its Cloudflare Pages hosts (staging). Never localhost. */
export function isCountedHost(host: string): boolean {
  return (
    host === 'jsonexcel.com' || host === 'jsonexcel.pages.dev' || host.endsWith('.jsonexcel.pages.dev')
  );
}

/** True when the browser asks not to be tracked (Do Not Track or Global Privacy Control). */
export function optedOut(nav: Navigator, win: Window): boolean {
  const n = nav as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const w = win as Window & { doNotTrack?: string };
  return (
    n.globalPrivacyControl === true ||
    n.doNotTrack === '1' ||
    n.doNotTrack === 'yes' ||
    n.msDoNotTrack === '1' ||
    w.doNotTrack === '1'
  );
}

/**
 * Cookie-free, anonymous counts of page views and tool use (see events.ts for
 * the complete list). Nothing is stored in the browser, there is no visitor
 * ID, and browsers sending Do Not Track or Global Privacy Control send nothing.
 */
@Injectable({ providedIn: 'root' })
export class Analytics {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private page: PagePath | null = null;
  /** Events already counted on this page view (typing and pasting count once per view). */
  private readonly seen = new Set<string>();
  private handoffFrom: Tool | null = null;
  /** The visitor pasted, typed or opened a file on this page view (samples alone never count). */
  private used = false;
  private queue: AnalyticsEvent[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private win: Window | null = null;

  init(): void {
    if (!this.browser || this.win) return;
    const win = this.doc.defaultView;
    if (!win || !isCountedHost(win.location.hostname) || optedOut(win.navigator, win)) return;
    this.start(win);
  }

  /** Starts counting (separate from init so tests can run it on any host). */
  start(win: Window): void {
    this.win = win;
    setAnalyticsSink((s) => this.onSignal(s));
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.onPage(e.urlAfterRedirects);
    });
    const flush = () => this.flush();
    win.addEventListener('pagehide', flush);
    this.doc.addEventListener('visibilitychange', () => {
      if (this.doc.visibilityState === 'hidden') flush();
    });
  }

  private onPage(url: string): void {
    const page = pageOf(url.split(/[?#]/)[0] || '/');
    // The converter's steps change only the query: still the same page view.
    if (page === this.page) return;
    const first = this.page === null;
    const to = toolOf(page);
    if (this.handoffFrom && to && to !== this.handoffFrom) {
      this.push({ e: 'handoff', t: this.handoffFrom, to });
    }
    this.handoffFrom = null;
    this.page = page;
    this.seen.clear();
    this.used = false;
    const r = first ? referrerOf(this.doc.referrer, this.win?.location.hostname ?? '') : 'internal';
    this.push({ e: 'page', p: page, r });
  }

  private onSignal(signal: Signal): void {
    const t = this.page ? toolOf(this.page) : null;
    if (!t) return;
    switch (signal.kind) {
      case 'use':
        this.used = true;
        if (signal.via !== 'file' && !this.once(`use:${signal.via}`)) return;
        this.push({ e: 'use', t, via: signal.via, s: sizeBucket(signal.bytes) });
        return;
      case 'problem':
        // Only problems in the visitor's own input (not a page's broken sample), each
        // category once per page view; the codes themselves are never sent.
        if (!this.used) return;
        for (const code of signal.codes) {
          const c = problemCategory(code);
          if (c && this.once(`problem:${c}`)) this.push({ e: 'problem', t, c });
        }
        return;
      case 'download':
        this.push({ e: 'download', t, f: formatOf(signal.fileName) });
        return;
      case 'copy':
        this.push({ e: 'copy', t });
        return;
      case 'handoff':
        this.handoffFrom = t;
        return;
      case 'feedback':
        this.push({ e: 'feedback', t, a: signal.answer });
        return;
    }
  }

  private once(key: string): boolean {
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    return true;
  }

  private push(event: AnalyticsEvent): void {
    this.queue.push(event);
    if (this.queue.length >= MAX_EVENTS) {
      this.flush();
    } else if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), FLUSH_DELAY_MS);
    }
  }

  /** Sends the waiting events in one request; never retries, never throws. */
  flush(): void {
    const win = this.win;
    if (!win) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    while (this.queue.length) {
      const body = JSON.stringify(this.queue.splice(0, MAX_EVENTS));
      try {
        const sent = win.navigator.sendBeacon?.(ANALYTICS_URL, body);
        if (!sent) {
          void win
            .fetch(ANALYTICS_URL, { method: 'POST', body, keepalive: true, credentials: 'omit' })
            .catch(() => undefined);
        }
      } catch {
        // Counting is best effort.
      }
    }
  }
}
