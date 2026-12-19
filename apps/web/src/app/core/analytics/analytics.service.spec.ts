import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Analytics, isCountedHost, optedOut } from './analytics.service';
import { setAnalyticsSink, track } from './events';

@Component({ template: '' })
class Blank {}

function fakeWindow() {
  const beacons: { url: string; body: unknown[] }[] = [];
  const win = {
    location: { hostname: 'jsonexcel.com' },
    navigator: {
      sendBeacon: (url: string, body: string) => {
        beacons.push({ url, body: JSON.parse(body) });
        return true;
      },
    },
    addEventListener: () => undefined,
    fetch: () => Promise.resolve(),
  } as unknown as Window;
  return { win, beacons };
}

describe('Analytics', () => {
  afterEach(() => setAnalyticsSink(null));

  it('counts only on the live site and its Pages hosts', () => {
    expect(isCountedHost('jsonexcel.com')).toBe(true);
    expect(isCountedHost('staging.jsonexcel.pages.dev')).toBe(true);
    expect(isCountedHost('localhost')).toBe(false);
    expect(isCountedHost('jsonexcel.com.evil.example')).toBe(false);
  });

  it('honours Do Not Track and Global Privacy Control', () => {
    const win = {} as Window;
    expect(optedOut({ globalPrivacyControl: true } as unknown as Navigator, win)).toBe(true);
    expect(optedOut({ doNotTrack: '1' } as unknown as Navigator, win)).toBe(true);
    expect(optedOut({ doNotTrack: '0' } as unknown as Navigator, win)).toBe(false);
    expect(optedOut({} as Navigator, { doNotTrack: '1' } as unknown as Window)).toBe(true);
  });

  it('does not start in tests or on localhost', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(Analytics).init();
    // No sink was set: tracking is a no-op.
    expect(() => track({ kind: 'copy' })).not.toThrow();
  });

  it('counts page views, once-per-view use, downloads and handoffs, in one batch', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'json-formatter', component: Blank },
          { path: 'json-viewer', component: Blank },
          { path: '**', component: Blank },
        ]),
      ],
    });
    const { win, beacons } = fakeWindow();
    const analytics = TestBed.inject(Analytics);
    analytics.start(win);
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/json-formatter');
    track({ kind: 'problem', codes: ['missing-comma'] }); // the page's own sample: not counted
    track({ kind: 'use', via: 'type', bytes: 10 });
    track({ kind: 'use', via: 'type', bytes: 20 });
    track({ kind: 'use', via: 'file', bytes: 2 * 1024 * 1024 });
    track({
      kind: 'problem',
      codes: ['missing-comma', 'trailing-comma', 'empty', 'Unexpected token at secret'],
    });
    track({ kind: 'problem', codes: ['missing-comma', 'missing-close-brace'] });
    track({ kind: 'download', fileName: 'Acme customers.json' });
    track({ kind: 'handoff' });
    await router.navigateByUrl('/json-viewer?x=1');
    await router.navigateByUrl('/json-viewer?x=2');
    await router.navigateByUrl('/customers/acme');
    track({ kind: 'copy' }); // not a tool page: not counted
    analytics.flush();

    expect(beacons.length).toBe(1);
    expect(beacons[0].url).toBe('/api/event');
    expect(beacons[0].body).toEqual([
      { e: 'page', p: '/json-formatter', r: 'direct' },
      { e: 'use', t: 'json-formatter', via: 'type', s: '<100KB' },
      { e: 'use', t: 'json-formatter', via: 'file', s: '1-10MB' },
      { e: 'problem', t: 'json-formatter', c: 'json-punctuation' },
      { e: 'problem', t: 'json-formatter', c: 'other' },
      { e: 'problem', t: 'json-formatter', c: 'json-brackets' },
      { e: 'download', t: 'json-formatter', f: 'json' },
      { e: 'handoff', t: 'json-formatter', to: 'json-viewer' },
      { e: 'page', p: '/json-viewer', r: 'internal' },
      { e: 'page', p: '/404', r: 'internal' },
    ]);
  });
});
