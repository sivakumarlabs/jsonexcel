import { describe, expect, it } from 'vitest';
import { EngineSession, excelToJson, findLinks, nestSheets, type JsonValue } from '../src';

/** JSON → the converter's workbook → Excel to JSON with nesting on. */
function roundTrip(doc: JsonValue, sheet: string | null | undefined = undefined) {
  const s = new EngineSession();
  s.load(JSON.stringify(doc));
  const bytes = s.exportXlsx({}).bytes;
  const r = excelToJson(bytes, { nested: true, sheet });
  if (!r.ok) throw new Error(r.title);
  return { value: JSON.parse(r.text) as JsonValue, result: r };
}

describe('Excel to nested JSON', () => {
  it('rebuilds objects and linked sheets the converter wrote', () => {
    const doc = [
      { id: 1041, customer: { name: 'Ana', address: { city: 'Lisbon' } }, items: [{ sku: 'A1', qty: 2, opts: [{ k: 'gift' }] }, { sku: 'B2', qty: 1, opts: [] }], paid: true },
      { id: 1042, customer: { name: 'Ben', address: { city: 'Seoul' } }, items: [{ sku: 'C3', qty: 5, opts: [] }], paid: false },
    ];
    const { value, result } = roundTrip(doc);
    expect(value).toEqual(doc);
    expect(result.nestable).toBe(true);
    expect(result.sheets.map((s) => [s.name, s.nestedIn])).toEqual([['data', undefined], ['items', 'data'], ['opts', 'items']]);
    expect(result.notes).toContain('Put the rows of items back under each row of data (matched by data_id).');
  });

  it('drops the row_id the converter added to link records without ids', () => {
    const doc = [{ name: 'a', items: [{ n: 1 }, { n: 2 }] }, { name: 'b', items: [{ n: 3 }] }];
    expect(roundTrip(doc).value).toEqual(doc);
  });

  it('shows only the top sheets for All sheets, with the rest inside them', () => {
    const { value } = roundTrip({ store: 'x', orders: [{ id: 1, lines: [{ q: 1 }, { q: 2 }] }, { id: 2, lines: [] }] }, null);
    expect(value).toEqual({ orders: [{ id: 1, lines: [{ q: 1 }, { q: 2 }] }, { id: 2, lines: [] }], info: [{ store: 'x' }] });
  });

  it('keeps lists of plain values as the joined text the converter wrote', () => {
    const { value } = roundTrip([{ id: 1, tags: ['x', 'y'] }]);
    expect(value).toEqual([{ id: 1, tags: 'x; y' }]);
  });

  it('leaves the output flat when nesting is off, but says the workbook could be nested', () => {
    const s = new EngineSession();
    s.load(JSON.stringify([{ id: 1, customer: { name: 'Ana' }, items: [{ q: 1 }] }]));
    const r = excelToJson(s.exportXlsx({}).bytes, {});
    if (!r.ok) throw new Error(r.title);
    expect(JSON.parse(r.text)).toEqual([{ id: 1, 'customer.name': 'Ana' }]);
    expect(r.nestable).toBe(true);
    expect(r.sheets.every((x) => x.nestedIn === undefined)).toBe(true);
  });

  it('round-trips random nested documents', () => {
    let seed = 11;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) % n);
    const word = () => ['ana', 'ben', 'café', 'x y', '00123', 'yes'][rand(6)]!;
    for (let run = 0; run < 40; run++) {
      let next = 1;
      // The first record has items in every list: a list that is empty everywhere has no sheet to come back from.
      const record = (depth: number, withId: boolean, first: boolean): Record<string, JsonValue> => {
        const r: Record<string, JsonValue> = {};
        if (withId) r['id'] = next++;
        r['name'] = word();
        r['n'] = rand(1000);
        r['ok'] = rand(2) === 0;
        r['meta'] = { a: word(), deep: { b: rand(50) } };
        if (depth < 2) r[`list${depth}`] = Array.from({ length: first ? 1 + rand(2) : rand(3) }, (_, i) => record(depth + 1, withId, first && i === 0));
        return r;
      };
      const withId = rand(2) === 0;
      const doc = Array.from({ length: 1 + rand(4) }, (_, i) => record(0, withId, i === 0));
      expect(roundTrip(doc).value).toEqual(doc);
    }
  });

  it('keeps a sheet as its own list when its rows do not all match, or keys repeat', () => {
    const orphan = nestSheets([
      { name: 'orders', value: [{ id: 1 }, { id: 2 }] },
      { name: 'items', value: [{ order_id: 1, q: 1 }, { order_id: 9, q: 2 }] },
    ]);
    expect(orphan.roots).toEqual(['orders', 'items']);
    expect(orphan.notes).toContain("Kept items as its own list: 1 of its rows don't match a row in orders.");
    expect(orphan.sheets.get('items')![0]).toEqual({ order_id: 1, q: 1 });

    const repeated = nestSheets([
      { name: 'orders', value: [{ id: 1 }, { id: 1 }] },
      { name: 'items', value: [{ order_id: 1 }] },
    ]);
    expect(repeated.links).toEqual([]);
    expect(repeated.notes[0]).toMatch(/repeated values/);
  });

  it('works on workbooks that follow the pattern without our converter, and ignores plain ones', () => {
    const n = nestSheets([
      { name: 'Customers', value: [{ _id: 'c1', 'address.city': 'Porto' }] },
      { name: 'Orders', value: [{ customer_id: 'c1', total: 9 }] },
    ]);
    expect(n.sheets.get('Customers')).toEqual([{ _id: 'c1', address: { city: 'Porto' }, Orders: [{ total: 9 }] }]);
    expect(findLinks([{ name: 'a', value: [{ x: 1 }] }, { name: 'b', value: [{ y: 2 }] }])).toEqual({ links: [], dotted: false });
  });
});
