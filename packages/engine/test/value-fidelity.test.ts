/**
 * Values that spreadsheets and JavaScript like to change quietly: long IDs,
 * leading zeros, formula-looking text, formula results and negative numbers.
 * Each test drives a whole path users take (the converter session, the
 * single tools, the readers), so a change anywhere along it shows up here.
 */
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { EngineSession, formatJson, jsonToCsv, jsonToSql, jsonToYaml, readCsv, readXlsx, type JsonToCsvResult } from '../src';

/** Two records covering every case; row 2 has the "ordinary" value of each column. */
const DOC = `[
  {"id": 12345678901234567890, "card": 4111111111111111, "maxSafe": 9007199254740991, "small": 123456789012345,
   "code": "00123", "zip": "02134",
   "neg": -42, "negDec": -0.5, "negBig": -12345678901234567890, "negExp": -1.5e-7,
   "f1": "=SUM(A1:A2)", "f2": "+1 555", "f3": "-1+2", "f4": "@cmd", "negText": "-5", "idText": "9007199254740993"},
  {"id": 98765432109876543210, "card": 5500000000000004, "maxSafe": 1, "small": 2,
   "code": "0007", "zip": "10001",
   "neg": -1, "negDec": -1000.25, "negBig": -1, "negExp": -2,
   "f1": "=1+1", "f2": "+", "f3": "-", "f4": "@", "negText": "-0.5", "idText": "1"}
]`;

function exportedWorkbook() {
  const session = new EngineSession();
  const loaded = session.load(DOC);
  expect(loaded.ok).toBe(true);
  return session.exportXlsx({}).bytes;
}

/** "type:value" of a column's two data cells, read back with SheetJS. */
function cells(bytes: Uint8Array) {
  const wb = XLSX.read(bytes, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]!]!;
  const range = XLSX.utils.decode_range(ws['!ref']!);
  const out: Record<string, [string, string]> = {};
  for (let c = range.s.c; c <= range.e.c; c++) {
    const header = String(ws[XLSX.utils.encode_cell({ r: 0, c })]?.v);
    const at = (r: number) => {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      return cell ? `${cell.t}:${String(cell.v)}` : 'empty';
    };
    out[header] = [at(1), at(2)];
  }
  return out;
}

describe('JSON to Excel keeps every value as written', () => {
  const bytes = exportedWorkbook();
  const c = cells(bytes);

  it('writes IDs Excel would round (more than 15 digits) as text with every digit', () => {
    expect(c['id']).toEqual(['s:12345678901234567890', 's:98765432109876543210']);
    expect(c['card']).toEqual(['s:4111111111111111', 's:5500000000000004']);
    expect(c['maxSafe']![0]).toBe('s:9007199254740991');
    expect(c['idText']).toEqual(['s:9007199254740993', 's:1']); // a JSON string stays text
  });

  it('keeps 15-digit and small integers as numbers', () => {
    expect(c['small']).toEqual(['n:123456789012345', 'n:2']);
    expect(c['maxSafe']![1]).toBe('n:1');
  });

  it('keeps leading zeros', () => {
    expect(c['code']).toEqual(['s:00123', 's:0007']);
    expect(c['zip']).toEqual(['s:02134', 's:10001']);
  });

  it('writes negative numbers as number cells, and long negative integers as exact text', () => {
    expect(c['neg']).toEqual(['n:-42', 'n:-1']);
    expect(c['negDec']).toEqual(['n:-0.5', 'n:-1000.25']);
    expect(c['negExp']).toEqual(['n:-1.5e-7', 'n:-2']);
    expect(c['negBig']).toEqual(['s:-12345678901234567890', 'n:-1']);
    expect(c['negText']).toEqual(['s:-5', 's:-0.5']); // JSON strings that look negative stay text
  });

  it('never writes a formula: text starting with = + - @ stays text', () => {
    expect(c['f1']).toEqual(['s:=SUM(A1:A2)', 's:=1+1']);
    expect(c['f2']).toEqual(['s:+1 555', 's:+']);
    expect(c['f3']).toEqual(['s:-1+2', 's:-']);
    expect(c['f4']).toEqual(['s:@cmd', 's:@']);
    for (const [name, file] of Object.entries(unzipSync(bytes))) {
      if (name.startsWith('xl/worksheets/')) expect(strFromU8(file)).not.toMatch(/<f[ >]/);
    }
  });

  it('reads back through Excel to JSON with the same values', () => {
    const r = readXlsx(bytes);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [first, second] = r.sheets[0]!.value as Record<string, unknown>[];
    expect(first).toMatchObject({
      id: '12345678901234567890',
      card: '4111111111111111',
      small: 123456789012345,
      code: '00123',
      zip: '02134',
      neg: -42,
      negDec: -0.5,
      negBig: '-12345678901234567890',
      f1: '=SUM(A1:A2)',
      negText: '-5',
    });
    expect(second).toMatchObject({ code: '0007', neg: -1, negDec: -1000.25, f3: '-' });
  });
});

describe('JSON to CSV keeps every value as written', () => {
  const HEADER = 'id,card,maxSafe,small,code,zip,neg,negDec,negBig,negExp,f1,f2,f3,f4,negText,idText';
  const ROW1 =
    "12345678901234567890,4111111111111111,9007199254740991,123456789012345,00123,02134,-42,-0.5,-12345678901234567890,-1.5e-7,'=SUM(A1:A2),'+1 555,'-1+2,'@cmd,-5,9007199254740993";
  const ROW2 = "98765432109876543210,5500000000000004,1,2,0007,10001,-1,-1000.25,-1,-2,'=1+1,'+,'-,'@,-0.5,1";
  const expected = `${HEADER}\r\n${ROW1}\r\n${ROW2}\r\n`;

  it('in the converter: exact digits, leading zeros, plain negatives, formulas made safe', () => {
    const session = new EngineSession();
    session.load(DOC);
    const csv = session.exportCsv({});
    expect(csv.file.kind).toBe('csv');
    if (csv.file.kind === 'csv') expect(csv.file.text).toBe(expected);
  });

  it('in the JSON to CSV tool, the same', () => {
    const r: JsonToCsvResult = jsonToCsv(DOC);
    expect(r.ok && r.text).toBe(expected);
  });
});

describe('Excel to JSON reads formula results and keeps text as text', () => {
  function workbook(): Uint8Array {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([['qty', 'price', 'total', 'label', 'diff', 'code', 'id', 'neg']]);
    XLSX.utils.sheet_add_aoa(
      ws,
      [
        [
          2,
          91,
          { t: 'n', v: 182, f: 'A2*B2' },
          { t: 's', v: 'big', f: 'IF(C2>100,"big","small")' },
          { t: 'n', v: -89, f: 'A2-B2' },
          { t: 's', v: '00123' },
          { t: 's', v: '12345678901234567890' },
          -3.25,
        ],
        [
          0,
          5,
          { t: 'n', v: 0, f: 'A3*B3' },
          { t: 'b', v: false, f: 'C3>1' },
          { t: 'e', v: 7, f: 'B3/A3' },
          { t: 's', v: '0' },
          { t: 'n', v: 4111111111111111 },
          -0.001,
        ],
      ],
      { origin: 'A2' },
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  }

  it('gives each formula its calculated value (number, text, true/false or the error shown)', () => {
    const r = readXlsx(workbook());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sheets[0]!.value).toEqual([
      { qty: 2, price: 91, total: 182, label: 'big', diff: -89, code: '00123', id: '12345678901234567890', neg: -3.25 },
      { qty: 0, price: 5, total: 0, label: false, diff: '#DIV/0!', code: '0', id: 4111111111111111, neg: -0.001 },
    ]);
  });
});

describe('CSV to JSON types numbers but keeps what a number would change', () => {
  const CSV =
    'id,code,neg,negDec,big,formula,dash,plus\n' +
    '1,00123,-42,-0.5,12345678901234567890,=1+1,-,+5\n' +
    '2,0,-7,-1e3,9007199254740993,@x,--1,1.50\n';

  it('keeps leading zeros and long IDs as text, and reads negative numbers as numbers', () => {
    const r = readCsv(CSV);
    expect(r.ok && r.value).toEqual([
      { id: 1, code: '00123', neg: -42, negDec: -0.5, big: '12345678901234567890', formula: '=1+1', dash: '-', plus: '+5' },
      // Each value is typed on its own: a plain "0" is a number, so a column can mix numbers and text.
      { id: 2, code: 0, neg: -7, negDec: -1000, big: '9007199254740993', formula: '@x', dash: '--1', plus: 1.5 },
    ]);
  });

  it('with type detection off, keeps every value exactly as written', () => {
    const r = readCsv(CSV, { inferTypes: false });
    expect(r.ok && r.value).toEqual([
      { id: '1', code: '00123', neg: '-42', negDec: '-0.5', big: '12345678901234567890', formula: '=1+1', dash: '-', plus: '+5' },
      { id: '2', code: '0', neg: '-7', negDec: '-1e3', big: '9007199254740993', formula: '@x', dash: '--1', plus: '1.50' },
    ]);
  });
});

describe('Other JSON tools keep long IDs, leading zeros and negatives', () => {
  const SMALL = '{"id": 12345678901234567890, "neg": -12345678901234567890, "n": -0.5, "code": "007", "f": "=1+1"}';

  it('the formatter keeps every digit and the minus sign', () => {
    const r = formatJson(SMALL);
    expect(r.ok && r.text).toBe(
      '{\n  "id": 12345678901234567890,\n  "neg": -12345678901234567890,\n  "n": -0.5,\n  "code": "007",\n  "f": "=1+1"\n}',
    );
  });

  it('JSON to YAML keeps the digits and quotes text YAML would read as a number', () => {
    const r = jsonToYaml(SMALL);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // The key "n" is quoted because YAML 1.1 reads a bare n as false.
    expect(r.text).toBe('id: 12345678901234567890\nneg: -12345678901234567890\n"n": -0.5\ncode: "007"\nf: =1+1\n');
  });

  it('JSON to SQL stores long integers as exact text and keeps negatives as numbers', () => {
    const r = jsonToSql(`[${SMALL}]`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text).toContain("'12345678901234567890'");
    expect(r.text).toContain("'-12345678901234567890'");
    expect(r.text).toContain('-0.5');
    expect(r.text).toContain("'007'");
    expect(r.text).toContain("'=1+1'");
  });
});
