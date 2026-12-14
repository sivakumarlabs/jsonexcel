import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'vitest';
import { convertToXlsx, writeXlsx, type WorkbookData } from '../src';
import { makeRecords, ordersDocument } from './fixtures';

/**
 * Writes sample workbooks for manual or automated checks in real spreadsheet
 * apps (Excel, LibreOffice, Numbers). Runs only when JSONEXCEL_SAMPLES_DIR is set.
 */
const dir = process.env['JSONEXCEL_SAMPLES_DIR'];

describe.runIf(Boolean(dir))('sample workbooks', () => {
  it('writes samples', () => {
    const out = dir as string;
    mkdirSync(out, { recursive: true });

    writeFileSync(join(out, 'orders.xlsx'), convertToXlsx(ordersDocument(), {
      sheets: { '$.orders[*]': { columns: { 'value:["total"]': { header: 'Total (USD)', type: 'decimal2' } } } },
    }, { autoFilter: true }).bytes);

    const tricky: WorkbookData = {
      sheets: [
        {
          id: 'x',
          name: "Bob's & <Co>",
          columns: [
            { id: 'a', header: 'text', type: 'text', kind: 'value' },
            { id: 'b', header: 'when', type: 'datetime', kind: 'value' },
            { id: 'c', header: 'day', type: 'date', kind: 'value' },
            { id: 'd', header: 'flag', type: 'boolean', kind: 'value' },
          ],
          rows: [
            ['São Paulo · 東京 · 😀 · مرحبا', { kind: 'date', serial: 46023.5, text: '' }, { kind: 'date', serial: 46023, text: '' }, true],
            ['=SUM(1,2)', null, null, false],
            ['_x0041_ & <tag> "q"', null, null, null],
            ['bell\u0007 line1\nline2', null, null, null],
          ],
          totalRows: 4,
        },
      ],
      notes: [],
    };
    writeFileSync(join(out, 'tricky.xlsx'), writeXlsx(tricky));
    writeFileSync(join(out, 'large.xlsx'), convertToXlsx(makeRecords(100_000)).bytes);
    writeFileSync(join(out, 'edge.xlsx'), convertToXlsx({ a: [], b: { c: {} }, d: [[1, 2], [3]], e: 12345678901234567890 }).bytes);
  }, 120_000);
});
