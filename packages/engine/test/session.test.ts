import { describe, expect, it } from 'vitest';
import { EngineSession, NoDocumentError, transferablesOf, type EngineRequest } from '../src';
import { BROKEN_USER, ordersDocument } from './fixtures';

const ordersText = () => JSON.stringify(ordersDocument());

describe('EngineSession', () => {
  it('loads, analyzes and keeps the schema out of what it returns', () => {
    const session = new EngineSession();
    const result = session.load(ordersText());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.analysis.table.label).toBe('$.orders');
    expect(result.analysis.recordCount).toBeGreaterThan(0);
    expect('schema' in result.analysis).toBe(false);
    // Everything returned must survive structured cloning (postMessage).
    expect(() => structuredClone(result)).not.toThrow();
  });

  it('reports syntax errors and holds no document afterwards', () => {
    const session = new EngineSession();
    session.load(ordersText());
    const result = session.load(BROKEN_USER);
    expect(result.ok).toBe(false);
    expect(session.hasDocument).toBe(false);
  });

  it('previews a limited number of rows but counts them all', () => {
    const session = new EngineSession();
    session.load(ordersText());
    const { plan, workbook } = session.preview({}, 1);
    expect(plan.sheets.map((s) => s.id)).toContain('$.orders[*]');
    const orders = workbook.sheets.find((s) => s.id === '$.orders[*]')!;
    expect(orders.rows).toHaveLength(1);
    expect(orders.totalRows).toBeGreaterThan(1);
    expect(() => structuredClone({ plan, workbook })).not.toThrow();
  });

  it('switches the main table on request', () => {
    const session = new EngineSession();
    session.load(ordersText());
    const view = session.analyze(['meta']);
    expect(view.table.label).toBe('$.meta');
    expect(view.recordCount).toBe(1);
  });

  it('exports xlsx and csv with sheet sizes', () => {
    const session = new EngineSession();
    session.load(ordersText());
    const xlsx = session.exportXlsx({});
    expect(xlsx.bytes[0]).toBe(0x50); // "PK" zip signature
    expect(xlsx.sheets.length).toBeGreaterThan(1);
    expect(transferablesOf(xlsx)).toEqual([xlsx.bytes.buffer]);

    const csvZip = session.exportCsv({});
    expect(csvZip.file.kind).toBe('zip');
    expect(transferablesOf(csvZip)).toHaveLength(1);

    const csv = session.exportCsv({ options: { objectArrays: 'join', primitiveArrays: 'join', includeOtherData: false } });
    expect(csv.file.kind).toBe('csv');
    expect(transferablesOf(csv)).toEqual([]);
  });

  it('refuses document operations before anything is loaded, and after clear', () => {
    const session = new EngineSession();
    expect(() => session.preview({})).toThrow(NoDocumentError);
    session.load('[1,2]');
    session.handle({ op: 'clear' });
    expect(() => session.exportXlsx({})).toThrow(NoDocumentError);
  });

  it('dispatches stateless requests without touching the document', () => {
    const session = new EngineSession();
    session.load(ordersText());
    const requests: EngineRequest[] = [
      { op: 'validate', text: '{"a":1,}' },
      { op: 'format', text: '{"a":1}', options: { indent: 4 } },
      { op: 'minify', text: '{ "b": 1, "a": 2 }', sortKeys: true },
      { op: 'repair', text: "{a:'x'}" },
    ];
    const [validated, formatted, minified, repaired] = requests.map((r) => session.handle(r));
    expect(validated).toMatchObject({ ok: false });
    expect(formatted).toEqual({ ok: true, text: '{\n    "a": 1\n}' });
    expect(minified).toEqual({ ok: true, text: '{"a":2,"b":1}' });
    expect(repaired).toMatchObject({ ok: true, text: '{"a":"x"}', changed: true });
    expect(session.hasDocument).toBe(true);
  });
});
