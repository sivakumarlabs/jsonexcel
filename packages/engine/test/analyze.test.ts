import { describe, expect, it } from 'vitest';
import { analyzeJson, findTableCandidates, inferSchema, inferValueType, summarizeStructure } from '../src';
import { ordersDocument } from './fixtures';

describe('summarizeStructure', () => {
  it('counts the document', () => {
    const summary = summarizeStructure({ a: [1, { b: null }], c: {}, d: [] });
    expect(summary).toMatchObject({
      rootKind: 'object',
      maxDepth: 3,
      objects: 3,
      arrays: 2,
      properties: 4,
      numbers: 1,
      nulls: 1,
      emptyObjects: 1,
      emptyArrays: 1,
    });
  });

  it('handles very deep nesting without recursion', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 50_000; i++) deep = [deep];
    expect(summarizeStructure(deep as never).maxDepth).toBe(50_000);
  });
});

describe('table detection', () => {
  it('finds $.orders in the orders document', () => {
    const candidates = findTableCandidates(ordersDocument());
    expect(candidates[0]).toMatchObject({ label: '$.orders', kind: 'array', length: 4, objectItems: 4 });
    expect(candidates.at(-1)).toMatchObject({ label: '$', kind: 'object' });
  });

  it('uses a root array directly', () => {
    expect(analyzeJson([{ a: 1 }, { a: 2 }]).table).toMatchObject({ label: '$', kind: 'array', length: 2 });
  });

  it('falls back to the root object as a single record', () => {
    expect(analyzeJson({ name: 'x', nested: { a: 1 } }).table).toMatchObject({ kind: 'object', length: 1 });
  });

  it('treats a root object without record arrays as one record', () => {
    expect(analyzeJson({ a: [], b: { c: {} }, d: [[1, 2], [3]], e: 1 }).table).toMatchObject({ label: '$', kind: 'object' });
    expect(analyzeJson({ ids: [1, 2], other: [3] }).table).toMatchObject({ label: '$', kind: 'object' });
  });

  it('unwraps a root object that only holds one list of values', () => {
    expect(analyzeJson({ ids: [1, 2, 3], total: 3 }).table).toMatchObject({ label: '$.ids', kind: 'array' });
  });

  it('prefers arrays of objects over arrays of values', () => {
    const table = analyzeJson({ ids: [1, 2, 3, 4, 5], data: { rows: [{ a: 1 }] } }).table;
    expect(table.label).toBe('$.data.rows');
  });

  it('can analyze a chosen table', () => {
    const analysis = analyzeJson(ordersDocument(), { tablePath: ['meta'] });
    expect(analysis.table).toMatchObject({ label: '$.meta', kind: 'object' });
    expect(analysis.recordCount).toBe(1);
  });

  it('throws for a path that does not exist', () => {
    expect(() => analyzeJson({ a: 1 }, { tablePath: ['nope'] })).toThrow('Nothing found at $.nope');
  });
});

describe('type inference', () => {
  it('decides by majority', () => {
    expect(inferValueType(inferSchema([1, 2, 3]))).toBe('integer');
    expect(inferValueType(inferSchema([1, 2.5]))).toBe('number');
    expect(inferValueType(inferSchema([1, 2, 'x']))).toBe('integer');
    expect(inferValueType(inferSchema([true, false, null]))).toBe('boolean');
    expect(inferValueType(inferSchema(['2026-01-01', '2026-02-01']))).toBe('date');
    expect(inferValueType(inferSchema(['2026-01-01T10:00:00Z', '2026-02-01']))).toBe('datetime');
    expect(inferValueType(inferSchema(['a', 'b']))).toBe('text');
    expect(inferValueType(inferSchema([1, 'a']))).toBe('mixed');
    expect(inferValueType(inferSchema([null, null]))).toBe('empty');
    expect(inferValueType(inferSchema([{}, { a: 1 }]))).toBe('object');
    expect(inferValueType(inferSchema([[1], [2]]))).toBe('array');
    expect(inferValueType(inferSchema([[1], { a: 1 }]))).toBe('mixed');
  });

  it('rejects impossible dates', () => {
    expect(inferValueType(inferSchema(['2026-02-30', '2026-13-01']))).toBe('text');
  });
});

describe('JSON Intelligence report', () => {
  const analysis = analyzeJson(ordersDocument());

  it('lists nested fields with dotted and [] labels', () => {
    const labels = analysis.fields.map((f) => f.label);
    expect(labels).toEqual([
      'id',
      'createdAt',
      'status',
      'paid',
      'customer',
      'customer.name',
      'customer.email',
      'customer.address',
      'customer.address.city',
      'customer.address.country',
      'items',
      'items[].sku',
      'items[].name',
      'items[].qty',
      'items[].price',
      'total',
      'tags',
      'coupon',
    ]);
  });

  it('describes each field', () => {
    const byLabel = new Map(analysis.fields.map((f) => [f.label, f]));
    expect(byLabel.get('createdAt')).toMatchObject({ valueType: 'datetime', present: 4, missing: 0 });
    expect(byLabel.get('customer.email')).toMatchObject({ valueType: 'text', present: 3, missing: 1, possible: 4 });
    expect(byLabel.get('total')).toMatchObject({ valueType: 'number' });
    expect(byLabel.get('coupon')).toMatchObject({ nulls: 3 });
    expect(byLabel.get('items')).toMatchObject({ valueType: 'array', arrayItems: 'objects', maxArrayLength: 2, emptyArrays: 1 });
    expect(byLabel.get('tags')).toMatchObject({ arrayItems: 'primitives', emptyArrays: 1 });
    expect(byLabel.get('items[].sku')).toMatchObject({ present: 4, possible: 4, depth: 2 });
    expect(byLabel.get('id')?.samples).toEqual(['ORD-1042', 'ORD-1043', 'ORD-1044']);
  });

  it('reports problems, most severe first', () => {
    const codes = analysis.issues.map((i) => `${i.severity}:${i.code}:${i.field ?? ''}`);
    expect(codes).toContain('warning:missing-field:customer.email');
    expect(codes).toContain('warning:mixed-types:total');
    expect(codes).toContain('info:has-nulls:coupon');
    expect(codes).toContain('info:empty-arrays:items');
    expect(codes).toContain('info:empty-arrays:tags');
    // The missing email is nested, so every order still has the same top-level fields.
    expect(codes).not.toContain('info:inconsistent-shapes:');
    const severities = analysis.issues.map((i) => i.severity);
    expect(severities.indexOf('info')).toBeGreaterThan(severities.lastIndexOf('warning'));
    const mixed = analysis.issues.find((i) => i.code === 'mixed-types');
    expect(mixed?.message).toBe('"total" mixes types: 1 string and 3 numbers.');
  });

  it('counts record shapes', () => {
    expect(analysis.shapes.distinct).toBe(1);
    const varied = analyzeJson([{ a: 1 }, { a: 1, b: 2 }, { b: 3, a: 2 }]);
    expect(varied.shapes).toEqual({ distinct: 2, dominantShare: 2 / 3 });
  });

  it('flags records that are not objects', () => {
    const issue = analyzeJson([{ a: 1 }, 'loose', 3]).issues.find((i) => i.code === 'non-object-records');
    expect(issue?.count).toBe(2);
  });

  it('flags always-null fields and empty tables', () => {
    expect(analyzeJson([{ a: null }, { a: null }]).issues.map((i) => i.code)).toContain('always-null');
    expect(analyzeJson([]).issues.map((i) => i.code)).toContain('no-records');
  });
});
