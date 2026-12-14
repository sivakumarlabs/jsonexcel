import { describe, expect, it } from 'vitest';
import { buildPlan, convertCell, materialize, parseIsoDate, type Cell } from '../src';
import { ordersDocument } from './fixtures';

const defaults: { nullHandling: 'empty' | 'text'; nullText: string; convertDates: boolean } = {
  nullHandling: 'empty',
  nullText: 'null',
  convertDates: true,
};

function convert(raw: Parameters<typeof convertCell>[0], type: Parameters<typeof convertCell>[1], options = defaults) {
  const state = { ok: true };
  const cell = convertCell(raw, type, options, state);
  return { cell, ok: state.ok };
}

describe('materialize the orders document', () => {
  const doc = ordersDocument();
  const data = materialize(doc, buildPlan(doc));
  const [orders, items, meta] = data.sheets;

  it('produces every sheet with totals', () => {
    expect(data.sheets.map((s) => [s.name, s.totalRows, s.columns.length])).toEqual([
      ['orders', 4, 11],
      ['items', 4, 5],
      ['meta', 1, 3],
    ]);
  });

  it('writes typed cells', () => {
    const row = orders?.rows[0] as Cell[];
    expect(row.slice(0, 4)).toEqual([
      'ORD-1042',
      { kind: 'date', serial: parseIsoDate('2026-11-02T09:14:00Z')?.serial, text: '2026-11-02T09:14:00Z' },
      'shipped',
      true,
    ]);
    expect(row.slice(4)).toEqual(['Priya Raman', 'priya@example.com', 'Chennai', 'IN', 98, 'priority; gift', null]);
    expect(orders?.rows[2]?.[5]).toBeNull();
    expect(orders?.rows[3]?.[6]).toBe('São Paulo');
  });

  it('links child rows to the parent id', () => {
    expect(items?.rows).toEqual([
      ['ORD-1042', 'KB-201', 'Mechanical keyboard', 1, 79],
      ['ORD-1042', 'CB-010', 'USB-C cable', 2, 9.5],
      ['ORD-1043', 'MN-270', '27-inch monitor', 1, 249],
      ['ORD-1044', 'KB-201', 'Mechanical keyboard', 1, 61.5],
    ]);
    expect(meta?.rows).toEqual([[1, 120, 'shop-api/v2']]);
  });

  it('explains values that do not fit the column type, with row numbers', () => {
    const note = data.notes.find((n) => n.code === 'type-mismatch');
    expect(note).toMatchObject({ sheetName: 'orders', columnId: 'value:["total"]', count: 1, rows: [3] });
    expect(note?.message).toBe('1 value in "total" isn\'t numbers (row 3). It was kept unchanged, so nothing is lost.');
    expect(orders?.rows[2]?.[8]).toBe('61.50');
  });

  it('notes excluded columns', () => {
    const plan = buildPlan(doc, { sheets: { '$.orders[*]': { columns: { 'value:["customer","email"]': { include: false } } } } });
    const note = materialize(doc, plan).notes.find((n) => n.code === 'excluded-columns');
    expect(note?.message).toBe('1 column was excluded by your settings: customer.email');
  });

  it('skips excluded sheets but still fills their children', () => {
    const plan = buildPlan(doc, { sheets: { '$.orders[*]': { include: false } } });
    const result = materialize(doc, plan);
    expect(result.sheets.map((s) => s.name)).toEqual(['items', 'meta']);
    expect(result.sheets[0]?.totalRows).toBe(4);
  });

  it('limits rows for previews but counts them all', () => {
    const preview = materialize(doc, buildPlan(doc), { maxRowsPerSheet: 2 });
    expect(preview.sheets[0]?.rows).toHaveLength(2);
    expect(preview.sheets[0]?.totalRows).toBe(4);
  });

  it('writes null as text when asked', () => {
    const plan = buildPlan(doc, { options: { nullHandling: 'text', nullText: 'NULL' } });
    expect(materialize(doc, plan).sheets[0]?.rows[0]?.[10]).toBe('NULL');
  });

  it('keeps dates as text when conversion is off', () => {
    const plan = buildPlan(doc, { options: { convertDates: false } });
    expect(materialize(doc, plan).sheets[0]?.rows[0]?.[1]).toBe('2026-11-02T09:14:00Z');
  });
});

describe('convertCell', () => {
  it('handles missing values and nulls', () => {
    expect(convert(undefined, 'number')).toEqual({ cell: null, ok: true });
    expect(convert(null, 'text')).toEqual({ cell: null, ok: true });
    expect(convert(null, 'text', { ...defaults, nullHandling: 'text' })).toEqual({ cell: 'null', ok: true });
  });

  it('converts to the column type or keeps the value and reports it', () => {
    expect(convert(5, 'number')).toEqual({ cell: 5, ok: true });
    expect(convert('5', 'number')).toEqual({ cell: '5', ok: false });
    expect(convert('', 'number')).toEqual({ cell: null, ok: true });
    expect(convert(true, 'boolean')).toEqual({ cell: true, ok: true });
    expect(convert('yes', 'boolean')).toEqual({ cell: 'yes', ok: false });
    expect(convert(5, 'text')).toEqual({ cell: '5', ok: true });
    expect(convert(false, 'text')).toEqual({ cell: 'false', ok: true });
    expect(convert('x', 'general')).toEqual({ cell: 'x', ok: true });
    expect(convert({ a: 1 }, 'general')).toEqual({ cell: '{"a":1}', ok: true });
    expect(convert([1], 'number')).toEqual({ cell: '[1]', ok: false });
    expect(convert('2026-01-01', 'date').cell).toMatchObject({ kind: 'date', text: '2026-01-01' });
    expect(convert('soon', 'date')).toEqual({ cell: 'soon', ok: false });
  });
});

describe('parseIsoDate', () => {
  it('computes Excel serial numbers', () => {
    expect(parseIsoDate('1900-03-01')?.serial).toBe(61);
    expect(parseIsoDate('2026-01-01')).toEqual({ serial: 46023, hasTime: false });
    expect(parseIsoDate('2026-01-01T12:00:00Z')).toEqual({ serial: 46023.5, hasTime: true });
    expect(parseIsoDate('2026-01-01 06:00')?.serial).toBe(46023.25);
  });

  it('keeps the written wall-clock time, ignoring offsets', () => {
    expect(parseIsoDate('2026-01-01T12:00:00+05:30')?.serial).toBe(46023.5);
    expect(parseIsoDate('2026-01-01T12:00:00.250-0800')?.serial).toBeCloseTo(46023.5 + 0.25 / 86400, 10);
  });

  it('rejects what Excel cannot show or what is not a date', () => {
    for (const text of ['1899-12-31', '1900-02-28', '2026-02-29', '2026-04-31', '2026-01-01T24:00', '2026-1-1', 'tomorrow', '20260101']) {
      expect(parseIsoDate(text), text).toBeNull();
    }
    expect(parseIsoDate('2028-02-29')?.hasTime).toBe(false);
  });
});
