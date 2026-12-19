import { collect, dataPoint, siteOf, type AnalyticsDataset } from './collect';

function dataset() {
  const points: Parameters<AnalyticsDataset['writeDataPoint']>[0][] = [];
  return { points, ds: { writeDataPoint: (p: (typeof points)[number]) => void points.push(p) } };
}

const post = (body: string, headers: Record<string, string> = {}, url = 'https://jsonexcel.com/api/event') =>
  new Request(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain', ...headers } });

describe('collect (/api/event)', () => {
  it('stores allowed events as fixed values only', async () => {
    const { points, ds } = dataset();
    const res = await collect(
      post(
        JSON.stringify([
          { e: 'page', p: '/xml-viewer', r: 'google.com' },
          { e: 'use', t: 'xml-viewer', via: 'paste', s: '<100KB' },
          { e: 'download', t: 'json-to-excel', f: 'xlsx' },
        ]),
        { Origin: 'https://jsonexcel.com' },
      ),
      { ANALYTICS: ds },
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(points).toEqual([
      { indexes: ['page'], blobs: ['production', 'page', '/xml-viewer', 'google.com'], doubles: [1] },
      { indexes: ['use'], blobs: ['production', 'use', 'xml-viewer', 'paste', '<100KB'], doubles: [1] },
      { indexes: ['download'], blobs: ['production', 'download', 'json-to-excel', 'xlsx'], doubles: [1] },
    ]);
  });

  it('drops events that are not on the list', async () => {
    const { points, ds } = dataset();
    const res = await collect(
      post(JSON.stringify([{ e: 'use', t: 'xml-viewer', via: 'paste', s: '<100KB', name: 'a.xml' }, { e: 'copy', t: 'jsonpath' }])),
      { ANALYTICS: ds },
    );
    expect(res.status).toBe(204);
    expect(points.map((p) => p.indexes?.[0])).toEqual(['copy']);
  });

  it('refuses other methods, other origins, bad and oversized bodies', async () => {
    const { points, ds } = dataset();
    const env = { ANALYTICS: ds };
    expect((await collect(new Request('https://jsonexcel.com/api/event'), env)).status).toBe(405);
    expect((await collect(post('[]', { Origin: 'https://evil.example' }), env)).status).toBe(403);
    expect((await collect(post('not json'), env)).status).toBe(400);
    expect((await collect(post('[]'), env)).status).toBe(400);
    expect((await collect(post('{"e":"copy","t":"jsonpath"}'), env)).status).toBe(400);
    const many = JSON.stringify(Array.from({ length: 21 }, () => ({ e: 'copy', t: 'jsonpath' })));
    expect((await collect(post(many), env)).status).toBe(400);
    expect((await collect(post('x'.repeat(5000)), env)).status).toBe(413);
    expect(points).toEqual([]);
  });

  it('accepts and stores nothing when the binding is missing', async () => {
    expect((await collect(post('[{"e":"copy","t":"jsonpath"}]'), {})).status).toBe(204);
  });

  it('labels staging separately from production', () => {
    expect(siteOf('jsonexcel.com')).toBe('production');
    expect(siteOf('staging.jsonexcel.pages.dev')).toBe('preview');
    expect(dataPoint({ e: 'feedback', t: 'json-to-excel', a: 'values' }, 'production').blobs).toEqual([
      'production',
      'feedback',
      'json-to-excel',
      'values',
    ]);
    expect(dataPoint({ e: 'handoff', t: 'xml-formatter', to: 'xml-to-json' }, 'preview').blobs).toEqual([
      'preview',
      'handoff',
      'xml-formatter',
      'xml-to-json',
    ]);
    expect(dataPoint({ e: 'problem', t: 'xml-validator', c: 'xml-tags' }, 'production').blobs).toEqual([
      'production',
      'problem',
      'xml-validator',
      'xml-tags',
    ]);
    expect(dataPoint({ e: 'problem', t: 'xml-validator' }, 'production').blobs).toEqual(['production', 'problem', 'xml-validator']);
  });
});
