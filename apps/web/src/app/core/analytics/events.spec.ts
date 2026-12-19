import { serverRoutes } from '../../app.routes.server';
import {
  PAGES,
  TOOLS,
  checkEvent,
  formatOf,
  pageOf,
  referrerOf,
  setAnalyticsSink,
  sizeBucket,
  toolOf,
  track,
} from './events';

describe('analytics events', () => {
  it('lists every prerendered page, so new pages are counted', () => {
    const routes = serverRoutes
      .map((r) => r.path)
      .filter((p) => p !== '**')
      .map((p) => `/${p}`)
      .sort();
    expect([...PAGES].sort()).toEqual(routes);
  });

  it('maps URLs to pages and tools', () => {
    expect(pageOf('/')).toBe('/');
    expect(pageOf('/json-compare/')).toBe('/json-compare');
    expect(pageOf('/json-diff')).toBe('/404');
    expect(pageOf('/secret/customer-names.json')).toBe('/404');
    expect(toolOf('/')).toBe('json-to-excel');
    expect(toolOf('/xml-viewer')).toBe('xml-viewer');
    expect(toolOf('/privacy')).toBeNull();
    expect(TOOLS).toContain('json-to-excel');
    expect(TOOLS).not.toContain('tools');
  });

  it('buckets sizes', () => {
    expect(sizeBucket(0)).toBe('<100KB');
    expect(sizeBucket(100 * 1024)).toBe('100KB-1MB');
    expect(sizeBucket(5 * 1024 * 1024)).toBe('1-10MB');
    expect(sizeBucket(20 * 1024 * 1024)).toBe('10-50MB');
    expect(sizeBucket(300 * 1024 * 1024)).toBe('>50MB');
  });

  it('keeps only the extension of a download name', () => {
    expect(formatOf('Acme payroll 2026.xlsx')).toBe('xlsx');
    expect(formatOf('orders-csv.zip')).toBe('zip');
    expect(formatOf('notes.docx')).toBe('other');
    expect(formatOf('no extension')).toBe('other');
  });

  it('keeps only the referring host name', () => {
    expect(referrerOf('', 'jsonexcel.com')).toBe('direct');
    expect(referrerOf('https://jsonexcel.com/tools', 'jsonexcel.com')).toBe('internal');
    expect(referrerOf('https://www.google.com/search?q=private+words', 'jsonexcel.com')).toBe(
      'google.com',
    );
    expect(referrerOf('http://localhost:3000/x', 'jsonexcel.com')).toBe('other');
    expect(referrerOf('not a url', 'jsonexcel.com')).toBe('direct');
  });

  it('accepts exactly the allowed shapes', () => {
    expect(checkEvent({ e: 'page', p: '/', r: 'direct' })).toEqual({ e: 'page', p: '/', r: 'direct' });
    expect(checkEvent({ e: 'use', t: 'xml-viewer', via: 'file', s: '1-10MB' })).not.toBeNull();
    expect(checkEvent({ e: 'download', t: 'json-to-excel', f: 'xlsx' })).not.toBeNull();
    expect(checkEvent({ e: 'handoff', t: 'json-formatter', to: 'json-viewer' })).not.toBeNull();
    expect(checkEvent({ e: 'copy', t: 'jsonpath' })).not.toBeNull();
    expect(checkEvent({ e: 'problem', t: 'json-validator' })).not.toBeNull();
    expect(checkEvent({ e: 'feedback', t: 'json-to-excel', a: 'no' })).not.toBeNull();
    expect(checkEvent({ e: 'feedback', t: 'json-to-excel', a: 'nesting' })).not.toBeNull();
  });

  it('refuses anything else: extra keys, free text, unknown values', () => {
    const bad = [
      null,
      'page',
      [],
      { e: 'page', p: '/', r: 'direct', name: 'orders.json' },
      { e: 'page', p: '/customers', r: 'direct' },
      { e: 'page', p: '/', r: 'https://google.com/search?q=x' },
      { e: 'use', t: 'xml-viewer', via: 'file', s: '12345 bytes' },
      { e: 'use', t: 'my-tool', via: 'file', s: '<100KB' },
      { e: 'download', t: 'json-to-excel', f: 'Acme.xlsx' },
      { e: 'problem', t: 'json-validator', message: 'Unexpected token at "secret"' },
      { e: 'handoff', t: 'json-formatter', to: 'tools' },
      { e: 'click', t: 'jsonpath' },
      { e: 'feedback', t: 'json-to-excel', a: 'the totals column is wrong' },
      { e: 'feedback', t: 'json-to-excel', a: 'no', text: 'row 37 has Acme' },
    ];
    for (const b of bad) expect(checkEvent(b)).toBeNull();
  });

  it('does nothing without a sink and never throws from one', () => {
    setAnalyticsSink(null);
    expect(() => track({ kind: 'copy' })).not.toThrow();
    setAnalyticsSink(() => {
      throw new Error('broken');
    });
    expect(() => track({ kind: 'copy' })).not.toThrow();
    setAnalyticsSink(null);
  });
});
