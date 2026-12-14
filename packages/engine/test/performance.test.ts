import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { analyzeJson, convertToCsv, convertToXlsx, parseJson } from '../src';
import { makeRecords } from './fixtures';

/**
 * Smoke tests for large inputs. Budgets are generous so they don't flake on
 * slow CI machines; they catch accidental quadratic behaviour, not micro-regressions.
 */
describe('large inputs', () => {
  const records = makeRecords(100_000);
  const text = JSON.stringify(records);

  it('parses, analyzes and converts 100,000 nested records', () => {
    const started = Date.now();
    const parsed = parseJson(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const analysis = analyzeJson(parsed.value);
    expect(analysis.recordCount).toBe(100_000);

    const { workbook, bytes } = convertToXlsx(parsed.value, {}, {}, analysis);
    expect(workbook.sheets.map((s) => [s.name, s.totalRows])).toEqual([
      ['data', 100_000],
      ['orders', 200_000],
    ]);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeLessThan(30_000);

    const book = XLSX.read(bytes, { type: 'array', sheetRows: 3 });
    expect(book.SheetNames).toEqual(['data', 'orders']);
    console.info(`100k records: ${(text.length / 1e6).toFixed(1)} MB JSON → ${(bytes.length / 1e6).toFixed(1)} MB xlsx in ${elapsed} ms`);
  }, 60_000);

  it('writes CSV for the same data', () => {
    const result = convertToCsv(records, { options: { objectArrays: 'join' } });
    expect(result.file.kind).toBe('csv');
    if (result.file.kind === 'csv') expect(result.file.text.split('\r\n')).toHaveLength(100_002);
  }, 60_000);

  it('reports errors in a large invalid document quickly', () => {
    const broken = `${text.slice(0, -1)},]`;
    const started = Date.now();
    const result = parseJson(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.code).toBe('trailing-comma');
    expect(Date.now() - started).toBeLessThan(15_000);
  }, 30_000);
});
