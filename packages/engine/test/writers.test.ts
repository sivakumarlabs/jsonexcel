import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  buildPlan,
  columnLetter,
  convertToCsv,
  convertToXlsx,
  materialize,
  safeFileName,
  writeCsv,
  writeCsvZip,
  writeXlsx,
  type SheetData,
  type WorkbookData,
} from '../src';
import { ordersDocument } from './fixtures';

const created = new Date('2026-12-14T00:00:00Z');

function readBack(bytes: Uint8Array) {
  return XLSX.read(bytes, { type: 'array', cellDates: true, cellStyles: true });
}

function sheet(rows: SheetData['rows'], headers: string[], types: SheetData['columns'][number]['type'][] = []): SheetData {
  return {
    id: '$[*]',
    name: 'data',
    columns: headers.map((header, i) => ({ id: header, header, type: types[i] ?? 'general', kind: 'value' })),
    rows,
    totalRows: rows.length,
  };
}

describe('columnLetter', () => {
  it('maps indexes to Excel letters', () => {
    expect([0, 25, 26, 51, 701, 702, 16383].map(columnLetter)).toEqual(['A', 'Z', 'AA', 'AZ', 'ZZ', 'AAA', 'XFD']);
  });
});

describe('writeXlsx', () => {
  const doc = ordersDocument();
  const { bytes, workbook } = convertToXlsx(doc, {}, { created });
  const book = readBack(bytes);

  it('writes every sheet in order', () => {
    expect(book.SheetNames).toEqual(['orders', 'items', 'meta']);
    expect(workbook.sheets.map((s) => s.name)).toEqual(book.SheetNames);
  });

  it('round-trips values with the right cell types', () => {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets['orders'] as XLSX.WorkSheet);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({
      id: 'ORD-1042',
      status: 'shipped',
      paid: true,
      'customer.address.city': 'Chennai',
      total: 98,
      tags: 'priority; gift',
    });
    expect(rows[0]?.['createdAt']).toBeInstanceOf(Date);
    // Excel dates have no time zone; SheetJS reads them as local wall-clock time.
    const when = rows[0]?.['createdAt'] as Date;
    expect([when.getFullYear(), when.getMonth() + 1, when.getDate(), when.getHours(), when.getMinutes()]).toEqual([2026, 11, 2, 9, 14]);
    expect(rows[2]?.['total']).toBe('61.50');
    expect(rows[3]?.['customer.address.city']).toBe('São Paulo');
    expect(rows[0]).not.toHaveProperty('coupon');

    const items = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets['items'] as XLSX.WorkSheet);
    expect(items[1]).toEqual({ order_id: 'ORD-1042', sku: 'CB-010', name: 'USB-C cable', qty: 2, price: 9.5 });
  });

  it('bolds and freezes the header row and sizes columns', () => {
    const files = unzipSync(bytes);
    const sheetXml = strFromU8(files['xl/worksheets/sheet1.xml'] as Uint8Array);
    expect(sheetXml).toContain('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>');
    expect(sheetXml).toMatch(/<c r="A1" t="s" s="1">/);
    expect(sheetXml).toMatch(/<col min="1" max="1" width="\d+" customWidth="1"\/>/);
    expect(strFromU8(files['xl/styles.xml'] as Uint8Array)).toContain('<font><b/>');
    expect(Object.keys(files).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'docProps/app.xml',
      'docProps/core.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/sharedStrings.xml',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
      'xl/worksheets/sheet3.xml',
    ]);
  });

  it('can switch header styling off and add filters', () => {
    const plain = writeXlsx(workbook, { boldHeader: false, freezeHeader: false, autoFitColumns: false, autoFilter: true, created });
    const files = unzipSync(plain);
    const xml = strFromU8(files['xl/worksheets/sheet1.xml'] as Uint8Array);
    expect(xml).not.toContain('state="frozen"');
    expect(xml).not.toContain('<cols>');
    expect(xml).toContain('<autoFilter ref="A1:K5"/>');
    expect(strFromU8(files['xl/workbook.xml'] as Uint8Array)).toContain("'orders'!$A$1:$K$5");
  });

  it('applies number formats for dates and decimals', () => {
    const data: WorkbookData = {
      sheets: [
        sheet(
          [[{ kind: 'date', serial: 46023, text: '2026-01-01' }, { kind: 'date', serial: 46023.5, text: 'x' }, 1.5]],
          ['day', 'moment', 'amount'],
          ['date', 'datetime', 'decimal2'],
        ),
      ],
      notes: [],
    };
    const ws = readBack(writeXlsx(data, { created })).Sheets['data'] as XLSX.WorkSheet;
    expect(ws['A2']?.z).toBe('yyyy-mm-dd');
    expect(ws['B2']?.z).toBe('yyyy-mm-dd hh:mm:ss');
    expect(ws['C2']).toMatchObject({ t: 'n', v: 1.5, z: '0.00' });
  });

  it('survives special characters, unicode and XML-hostile text', () => {
    const tricky = [
      '<b>&"quotes"\'</b>',
      'São Paulo · 東京 · 😀 · مرحبا',
      'bell\u0007char',
      '  padded  ',
      '_x0041_ literal',
      '=SUM(A1:A2)',
      'line1\nline2',
      'lone\ud800surrogate',
    ];
    const data: WorkbookData = { sheets: [sheet(tricky.map((t) => [t]), ['text'])], notes: [] };
    const ws = readBack(writeXlsx(data, { created })).Sheets['data'] as XLSX.WorkSheet;
    const values = XLSX.utils.sheet_to_json<{ text: string }>(ws).map((r) => r.text);
    expect(values).toEqual([
      '<b>&"quotes"\'</b>',
      'São Paulo · 東京 · 😀 · مرحبا',
      'bellchar',
      '  padded  ',
      '_x0041_ literal',
      '=SUM(A1:A2)',
      'line1\nline2',
      'lonesurrogate',
    ]);
    expect(ws['F2']?.f).toBeUndefined();
  });

  it('writes integers beyond 15 digits as text so Excel cannot round them', () => {
    const data: WorkbookData = { sheets: [sheet([[9007199254740991], [123456789012345], [1e21]], ['id'])], notes: [] };
    const ws = readBack(writeXlsx(data, { created })).Sheets['data'] as XLSX.WorkSheet;
    expect(ws['A2']).toMatchObject({ t: 's', v: '9007199254740991' });
    expect(ws['A3']).toMatchObject({ t: 'n', v: 123456789012345 });
    expect(ws['A4']).toMatchObject({ t: 's', v: '1e+21' });
  });

  it('sizes columns for long values far down the sheet', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => [i < 4990 ? 'x' : 'a much longer value near the end']);
    const files = unzipSync(writeXlsx({ sheets: [sheet(rows, ['v'])], notes: [] }, { created }));
    const width = /<col min="1" max="1" width="(\d+)"/.exec(strFromU8(files['xl/worksheets/sheet1.xml'] as Uint8Array))?.[1];
    expect(Number(width)).toBeGreaterThanOrEqual('a much longer value near the end'.length);
  });

  it('leaves empty cells out and handles empty sheets', () => {
    const data: WorkbookData = {
      sheets: [sheet([[1, null, 3]], ['a', 'b', 'c']), { ...sheet([], []), id: 'x', name: 'empty' }],
      notes: [],
    };
    const book2 = readBack(writeXlsx(data, { created }));
    const ws = book2.Sheets['data'] as XLSX.WorkSheet;
    expect(ws['B2']).toBeUndefined();
    expect(ws['C2']?.v).toBe(3);
    expect(book2.SheetNames).toEqual(['data', 'empty']);
    expect(readBack(writeXlsx({ sheets: [], notes: [] })).SheetNames).toEqual(['Sheet1']);
  });

  it('escapes sheet names with apostrophes and ampersands', () => {
    const data: WorkbookData = { sheets: [{ ...sheet([[1]], ['a']), name: "Bob's & Co" }], notes: [] };
    expect(readBack(writeXlsx(data, { created, autoFilter: true })).SheetNames).toEqual(["Bob's & Co"]);
  });
});

describe('writeCsv', () => {
  it('quotes per RFC 4180 and uses CRLF', () => {
    const csv = writeCsv(sheet([['a,b', 'say "hi"', 'multi\nline', ' pad', null, true, 1.5]], ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7']));
    expect(csv).toBe('h1,h2,h3,h4,h5,h6,h7\r\n"a,b","say ""hi""","multi\nline"," pad",,true,1.5\r\n');
  });

  it('supports other delimiters, LF and a BOM', () => {
    const csv = writeCsv(sheet([['x;y', 'z']], ['a', 'b']), { delimiter: ';', lineEnding: '\n', bom: true });
    expect(csv).toBe('﻿a;b\n"x;y";z\n');
  });

  it('protects against formula injection but leaves numbers alone', () => {
    const csv = writeCsv(sheet([['=HYPERLINK("x")'], ['+1 555'], ['-12.5'], ['@cmd'], ['-']], ['v']), { lineEnding: '\n' });
    expect(csv).toBe(`v\n"'=HYPERLINK(""x"")"\n'+1 555\n-12.5\n'@cmd\n'-\n`);
    expect(writeCsv(sheet([['=1+1']], ['v']), { protectFormulas: false, lineEnding: '\n' })).toBe('v\n=1+1\n');
  });

  it('writes dates as their original text and keeps unicode', () => {
    const csv = writeCsv(sheet([[{ kind: 'date', serial: 1, text: '2026-11-02T09:14:00Z' }, '東京 😀']], ['d', 'u']));
    expect(csv).toBe('d,u\r\n2026-11-02T09:14:00Z,東京 😀\r\n');
  });

  it('converts the orders document to a single CSV or a zip of CSVs', () => {
    const doc = ordersDocument();
    const single = convertToCsv(doc, { options: { objectArrays: 'join', includeOtherData: false } });
    expect(single.file.kind).toBe('csv');
    if (single.file.kind === 'csv') expect(single.file.text.split('\r\n')[0]).toContain('customer.address.city');

    const multi = convertToCsv(doc);
    expect(multi.file.kind).toBe('zip');
    if (multi.file.kind === 'zip') {
      const files = unzipSync(multi.file.bytes);
      expect(Object.keys(files)).toEqual(['orders.csv', 'items.csv', 'meta.csv']);
      expect(strFromU8(files['items.csv'] as Uint8Array).split('\r\n')[1]).toBe('ORD-1042,KB-201,Mechanical keyboard,1,79');
    }
  });

  it('makes zip entry names safe and unique', () => {
    const data = materialize([{ a: 1 }], buildPlan([{ a: 1 }]));
    const twice: WorkbookData = {
      sheets: [
        { ...(data.sheets[0] as SheetData), name: 'a:b' },
        { ...(data.sheets[0] as SheetData), name: 'A_b' },
      ],
      notes: [],
    };
    expect(Object.keys(unzipSync(writeCsvZip(twice, { delimiter: '\t' })))).toEqual(['a_b.tsv', 'A_b (2).tsv']);
    expect(safeFileName('con')).toBe('con_sheet');
  });
});
