import { describe, expect, it } from 'vitest';
import { analyzeJson, buildPlan, materialize, sanitizeSheetName, singular, uniqueSheetNames, type SheetPlan } from '../src';
import { ordersDocument } from './fixtures';

const headers = (sheet: SheetPlan | undefined) => sheet?.columns.filter((c) => c.include).map((c) => c.header);

describe('buildPlan: defaults', () => {
  const plan = buildPlan(ordersDocument());
  const [orders, items, meta] = plan.sheets;

  it('creates a main sheet, a linked child sheet and a sheet for the rest', () => {
    expect(plan.sheets.map((s) => [s.id, s.name])).toEqual([
      ['$.orders[*]', 'orders'],
      ['$.orders[*].items[*]', 'items'],
      ['$.meta', 'meta'],
    ]);
  });

  it('flattens nested objects into dotted columns and joins value arrays', () => {
    expect(headers(orders)).toEqual([
      'id',
      'createdAt',
      'status',
      'paid',
      'customer.name',
      'customer.email',
      'customer.address.city',
      'customer.address.country',
      'total',
      'tags',
      'coupon',
    ]);
    const byHeader = new Map(orders?.columns.map((c) => [c.header, c]));
    expect(byHeader.get('createdAt')?.type).toBe('datetime');
    expect(byHeader.get('paid')?.type).toBe('boolean');
    expect(byHeader.get('total')?.type).toBe('number');
    expect(byHeader.get('tags')).toMatchObject({ kind: 'join', source: 'tags[]', type: 'text' });
    expect(byHeader.get('coupon')?.type).toBe('text');
  });

  it('links the child sheet by the parent id, like the results mockup', () => {
    expect(items?.parent).toMatchObject({ sheetId: '$.orders[*]', via: ['items'], keyColumnId: 'value:["id"]', keyLabel: 'orders.id' });
    expect(headers(items)).toEqual(['order_id', 'sku', 'name', 'qty', 'price']);
    expect(meta?.columns.map((c) => c.header)).toEqual(['page', 'perPage', 'source']);
  });

  it('lists array fields with their allowed strategies', () => {
    expect(orders?.arrays.map((a) => [a.source, a.itemKind, a.strategy, a.allowed.join('|')])).toEqual([
      ['items[]', 'objects', 'sheet', 'sheet|rows|join|json'],
      ['tags[]', 'primitives', 'join', 'join|columns|sheet|json'],
    ]);
  });

  it('reuses an existing analysis', () => {
    const doc = ordersDocument();
    const analysis = analyzeJson(doc);
    expect(buildPlan(doc, {}, analysis).sheets.map((s) => s.id)).toEqual(plan.sheets.map((s) => s.id));
  });
});

describe('buildPlan: strategies', () => {
  it('expands arrays of objects into rows', () => {
    const doc = ordersDocument();
    const id = '$.orders[*]::["items"]';
    const plan = buildPlan(doc, { arrayStrategies: { [id]: 'rows' }, options: { includeOtherData: false } });
    expect(plan.sheets).toHaveLength(1);
    expect(headers(plan.sheets[0])).toContain('items.sku');
    const data = materialize(doc, plan);
    // 2 + 1 + 1 items, plus one row for the order with no items.
    expect(data.sheets[0]?.totalRows).toBe(5);
    const sku = data.sheets[0]?.columns.findIndex((c) => c.header === 'items.sku') ?? -1;
    const id0 = data.sheets[0]?.columns.findIndex((c) => c.header === 'id') ?? -1;
    expect(data.sheets[0]?.rows.map((r) => [r[id0], r[sku]])).toEqual([
      ['ORD-1042', 'KB-201'],
      ['ORD-1042', 'CB-010'],
      ['ORD-1043', 'MN-270'],
      ['ORD-1044', 'KB-201'],
      ['ORD-1045', null],
    ]);
  });

  it('expands value arrays into numbered columns', () => {
    const plan = buildPlan(ordersDocument(), { options: { primitiveArrays: 'columns', includeOtherData: false } });
    expect(headers(plan.sheets[0])).toEqual(expect.arrayContaining(['tags[0]', 'tags[1]']));
    expect(headers(plan.sheets[0])).not.toContain('tags[2]');
  });

  it('caps expanded columns and warns', () => {
    const doc = [{ v: Array.from({ length: 80 }, (_, i) => i) }];
    const plan = buildPlan(doc, { options: { primitiveArrays: 'columns', maxExpandedColumns: 10 } });
    expect(plan.sheets[0]?.columns).toHaveLength(10);
    expect(plan.sheets[0]?.warnings[0]).toContain('only the first 10');
  });

  it('puts value arrays on their own sheet with a value column', () => {
    const plan = buildPlan(ordersDocument(), { options: { primitiveArrays: 'sheet', includeOtherData: false } });
    const tags = plan.sheets.find((s) => s.name === 'tags');
    expect(headers(tags)).toEqual(['order_id', 'value']);
  });

  it('keeps nested objects and arrays as JSON text when asked', () => {
    const plan = buildPlan(ordersDocument(), { options: { nestedObjects: 'json', objectArrays: 'json', includeOtherData: false } });
    expect(plan.sheets).toHaveLength(1);
    expect(headers(plan.sheets[0])).toEqual(['id', 'createdAt', 'status', 'paid', 'customer', 'items', 'total', 'tags', 'coupon']);
  });

  it('uses another separator for nested headers', () => {
    const plan = buildPlan(ordersDocument(), { options: { separator: '_' } });
    expect(headers(plan.sheets[0])).toContain('customer_address_city');
  });

  it('falls back to a row number when there is no unique id', () => {
    const doc = { groups: [{ name: 'a', members: [{ n: 1 }] }, { name: 'a', members: [{ n: 2 }] }] };
    const plan = buildPlan(doc);
    expect(headers(plan.sheets[0])).toEqual(['row_id', 'name']);
    expect(headers(plan.sheets[1])).toEqual(['group_row_id', 'n']);
    const data = materialize(doc, plan);
    expect(data.sheets[1]?.rows).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it('does not use a duplicated id as the link key', () => {
    const doc = [{ id: 1, kids: [{ x: 1 }] }, { id: 1, kids: [{ x: 2 }] }];
    expect(headers(buildPlan(doc).sheets[1])).toEqual(['data_row_id', 'x']);
  });

  it('links grandchild sheets', () => {
    const doc = [{ id: 'A', items: [{ sku: 'S1', parts: [{ p: 1 }, { p: 2 }] }] }];
    const plan = buildPlan(doc);
    expect(plan.sheets.map((s) => s.id)).toEqual(['$[*]', '$[*].items[*]', '$[*].items[*].parts[*]']);
    const data = materialize(doc, plan);
    // "sku" is unique among items, so it becomes the link key for parts.
    expect(data.sheets[2]?.columns.map((c) => c.header)).toEqual(['item_sku', 'p']);
    expect(data.sheets[2]?.rows).toEqual([
      ['S1', 1],
      ['S1', 2],
    ]);
    expect(data.sheets[1]?.columns.map((c) => c.header)).toEqual(['data_id', 'sku']);
  });

  it('collects loose values around the main array on an info sheet', () => {
    const doc = { status: 'ok', count: 2, tags: ['x', 'y'], data: { rows: [{ a: 1 }, { a: 2 }], page: 1 } };
    const plan = buildPlan(doc);
    const info = plan.sheets.find((s) => s.name === 'info');
    expect(headers(info)).toEqual(['status', 'count', 'tags', 'data.page']);
    const data = materialize(doc, plan);
    expect(data.sheets.find((s) => s.name === 'info')?.rows).toEqual([['ok', 2, 'x; y', 1]]);
  });
});

describe('buildPlan: customization', () => {
  it('renames, hides, retypes and reorders columns, and renames sheets', () => {
    const plan = buildPlan(ordersDocument(), {
      sheets: {
        '$.orders[*]': {
          name: 'Orders 2026',
          columnOrder: ['value:["total"]', 'value:["id"]'],
          columns: {
            'value:["id"]': { header: 'Order ID' },
            'value:["customer","email"]': { include: false },
            'value:["total"]': { header: 'Total (USD)', type: 'decimal2' },
          },
        },
        '$.meta': { include: false },
      },
    });
    const orders = plan.sheets[0];
    expect(orders?.name).toBe('Orders 2026');
    expect(headers(orders)?.slice(0, 3)).toEqual(['Total (USD)', 'Order ID', 'createdAt']);
    expect(headers(orders)).not.toContain('customer.email');
    expect(orders?.columns.find((c) => c.header === 'Total (USD)')?.type).toBe('decimal2');
    expect(plan.sheets.find((s) => s.id === '$.meta')?.include).toBe(false);
  });

  it('ignores unknown ids and disallowed strategies', () => {
    const plan = buildPlan(ordersDocument(), {
      arrayStrategies: { '$.orders[*]::["tags"]': 'rows', nope: 'sheet' },
      sheets: { nope: { name: 'x' } },
    });
    expect(plan.sheets[0]?.arrays.find((a) => a.source === 'tags[]')?.strategy).toBe('join');
  });

  it('chooses another main table', () => {
    const plan = buildPlan(ordersDocument(), { options: { tablePath: ['meta'], sheetName: 'Info' } });
    expect(plan.sheets[0]).toMatchObject({ id: '$.meta', name: 'Info' });
  });

  it('de-duplicates headers that collide', () => {
    const plan = buildPlan([{ 'a.b': 1, a: { b: 2 } }]);
    expect(headers(plan.sheets[0])).toEqual(['a.b', 'a.b (2)']);
  });
});

describe('sheet names', () => {
  it('follows Excel rules', () => {
    expect(sanitizeSheetName('Q1/Q2: [draft]?')).toBe('Q1_Q2_ _draft__');
    expect(sanitizeSheetName("'quoted'")).toBe('quoted');
    expect(sanitizeSheetName('')).toBe('Sheet');
    expect(sanitizeSheetName('History')).toBe('History_');
    expect(sanitizeSheetName('x'.repeat(40))).toHaveLength(31);
    expect(sanitizeSheetName(`${'x'.repeat(30)}😀`)).toBe('x'.repeat(30));
  });

  it('makes names unique, ignoring case', () => {
    expect(uniqueSheetNames(['items', 'Items', 'items', 'y'.repeat(31)])).toEqual(['items', 'Items (2)', 'items (3)', 'y'.repeat(31)]);
  });

  it('singularizes for key names', () => {
    expect(['orders', 'categories', 'address', 'status', 'data', 'items'].map(singular)).toEqual([
      'order',
      'category',
      'address',
      'status',
      'data',
      'item',
    ]);
  });
});
