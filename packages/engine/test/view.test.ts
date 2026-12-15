import { describe, expect, it } from 'vitest';
import { EngineSession, ViewDocument, pathKey, type ViewRow, type ViewState } from '../src';

const ORDERS = JSON.stringify({
  meta: { source: 'shop', page: 1, total: 3 },
  orders: [
    {
      id: 'ORD-1042',
      paid: true,
      customer: { name: 'Priya Raman', address: { city: 'Chennai', country: 'IN' } },
      items: [{ sku: 'A', qty: 1 }],
      total: 98.5,
      coupon: null,
    },
    { id: 'ORD-1043', paid: false, customer: { name: 'Daniel Okafor', address: { city: 'Lagos' } }, items: [], total: 12 },
    { id: 'ORD-1044', paid: true, customer: { name: 'Lena Fischer' }, items: [], total: 40 },
  ],
});

function load(text: string): { doc: ViewDocument; expanded: string[] } {
  const { doc, result } = ViewDocument.load(text);
  if (!doc || !result.ok) throw new Error('expected valid JSON');
  return { doc, expanded: result.expanded };
}

const label = (r: ViewRow) =>
  r.kind === 'more'
    ? `${'  '.repeat(r.depth)}… ${r.remaining} more`
    : `${'  '.repeat(r.depth)}${r.key ?? 'root'}${r.text !== undefined ? `: ${r.text}` : ` ${r.type === 'array' ? '[' : '{'}${r.size}${r.type === 'array' ? ']' : '}'}`}${r.expanded ? '' : r.hint ? ` ${r.hint}` : ''}`;

describe('ViewDocument', () => {
  it('opens the root, the main array and its first item with nested objects', () => {
    const { doc, expanded } = load(ORDERS);
    const rows = doc.rows({ expandAll: false, toggled: expanded }).rows.map(label);
    expect(rows).toEqual([
      'root {2}',
      '  meta {3}',
      '  orders [3]',
      '    0 {6}',
      '      id: "ORD-1042"',
      '      paid: true',
      '      customer {2}',
      '        name: "Priya Raman"',
      '        address {2}',
      '          city: "Chennai"',
      '          country: "IN"',
      '      items [1]',
      '      total: 98.5',
      '      coupon: null',
      '    1 {5} ORD-1043 · Daniel Okafor',
      '    2 {5} ORD-1044 · Lena Fischer',
    ]);
  });

  it('shows numbers exactly as written and copies them that way', () => {
    const { doc } = load('{"total": 98.00, "big": 12345678901234567890, "exp": 1E3, "list": [1.50, 2]}');
    const rows = doc.rows({ expandAll: true, toggled: [] }).rows.filter((r) => r.kind === 'node' && r.text);
    expect(rows.map((r) => (r.kind === 'node' ? `${r.key}=${r.text}:${r.type}` : ''))).toEqual([
      'total=98.00:number',
      'big=12345678901234567890:number',
      'exp=1E3:number',
      '0=1.50:number',
      '1=2:number',
    ]);
    expect(doc.node(['big'])).toMatchObject({ type: 'number', display: '12345678901234567890' });
    expect(doc.valueText([])).toBe(
      '{\n  "total": 98.00,\n  "big": 12345678901234567890,\n  "exp": 1E3,\n  "list": [\n    1.50,\n    2\n  ]\n}',
    );
    expect(load('98.00').doc.valueText([])).toBe('98.00');
  });

  it('pages long arrays and shows the next page on request', () => {
    const { doc } = load(JSON.stringify({ list: Array.from({ length: 120 }, (_, i) => i) }));
    const state: ViewState = { expandAll: false, toggled: [pathKey([]), pathKey(['list'])] };
    let rows = doc.rows(state).rows;
    expect(rows).toHaveLength(2 + 50 + 1);
    expect(rows.at(-1)).toMatchObject({ kind: 'more', remaining: 70, next: 100 });
    rows = doc.rows({ ...state, shown: { [pathKey(['list'])]: 100 } }).rows;
    expect(rows.at(-1)).toMatchObject({ kind: 'more', remaining: 20, next: 120 });
    // A revealed item past the page stays visible.
    rows = doc.rows({ ...state, reveal: ['list', 110] }).rows;
    expect(rows.at(-2)).toMatchObject({ kind: 'node', key: 110 });
    expect(rows.at(-1)).toMatchObject({ kind: 'more', remaining: 9 });
  });

  it('expands everything with exceptions, and caps the rows', () => {
    const { doc } = load(ORDERS);
    const all = doc.rows({ expandAll: true, toggled: [pathKey(['orders'])] }).rows.map(label);
    expect(all).toEqual(['root {2}', '  meta {3}', '    source: "shop"', '    page: 1', '    total: 3', '  orders [3]']);
    const capped = doc.rows({ expandAll: true, toggled: [] }, 10);
    expect(capped.rows).toHaveLength(10);
    expect(capped.truncated).toBe(true);
  });

  it('describes a node: type, length, depth and how often its key appears', () => {
    const { doc } = load(ORDERS);
    expect(doc.node(['orders', 0, 'customer', 'address', 'city'])).toEqual({
      path: ['orders', 0, 'customer', 'address', 'city'],
      type: 'string',
      display: '"Chennai"',
      displayTruncated: false,
      length: 7,
      depth: 5,
      sameKey: { present: 2, total: 3, label: 'orders' },
    });
    expect(doc.node(['orders'])).toMatchObject({ type: 'array', display: '[3 items]', length: 3 });
    expect(doc.node(['nope'])).toBeNull();
    expect(doc.valueText(['orders', 0, 'customer', 'name'])).toBe('Priya Raman');
    expect(doc.valueText(['orders', 0, 'customer'])).toBe(
      '{\n  "name": "Priya Raman",\n  "address": {\n    "city": "Chennai",\n    "country": "IN"\n  }\n}',
    );
  });

  it('searches keys and values in tree order, case-insensitively', () => {
    const { doc } = load(ORDERS);
    expect(doc.search('CITY')).toEqual({
      matches: [
        ['orders', 0, 'customer', 'address', 'city'],
        ['orders', 1, 'customer', 'address', 'city'],
      ],
      total: 2,
      capped: false,
    });
    expect(doc.search('lena').matches).toEqual([['orders', 2, 'customer', 'name']]);
    expect(doc.search('98.5').matches).toEqual([['orders', 0, 'total']]);
    expect(doc.search('orders').matches).toEqual([['orders']]);
    expect(doc.search('  ').total).toBe(0);
  });

  it('builds the table the converter would make for the selected array', () => {
    const { doc } = load(ORDERS);
    const main = doc.table(['orders', 0, 'id']);
    expect(main.tablePath).toEqual(['orders']);
    const sheet = main.workbook.sheets[0]!;
    expect(sheet.totalRows).toBe(3);
    expect(sheet.columns.map((c) => c.header)).toContain('customer.address.city');
    expect(doc.table(null).tablePath).toEqual(['orders']);
  });

  it('keeps a key named __proto__ as data', () => {
    const { doc } = load('{"__proto__": {"x": 1}, "a": 2}');
    expect(doc.rows({ expandAll: true, toggled: [] }).rows.map(label)).toEqual([
      'root {2}',
      '  __proto__ {1}',
      '    x: 1',
      '  a: 2',
    ]);
  });

  it('reports syntax errors instead of loading', () => {
    const { doc, result } = ViewDocument.load('{"a": 1,}');
    expect(doc).toBeNull();
    expect(result.ok).toBe(false);
  });
});

describe('EngineSession viewer document', () => {
  it('is separate from the converter document', () => {
    const session = new EngineSession();
    session.handle({ op: 'load', text: '[{"a":1}]' });
    session.handle({ op: 'view-load', text: '{"b":2}' });
    expect(session.hasDocument).toBe(true);
    expect(session.handle({ op: 'view-node', path: ['b'] })).toMatchObject({ display: '2' });
    session.handle({ op: 'view-clear' });
    expect(() => session.handle({ op: 'view-node', path: ['b'] })).toThrow(/No JSON is loaded/);
    expect(session.hasDocument).toBe(true);
  });
});
