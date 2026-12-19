import { strFromU8, unzipSync } from 'fflate';
import type { JsonObject, JsonValue } from '../types';
import { parseXml, xmlTextContent, type XmlElement } from '../xml/parse';

export interface XlsxReadOptions {
  /** Use the first row of each sheet as keys. Default true. */
  header?: boolean;
  /** Dates as ISO 8601 text (default) or as Excel serial numbers. */
  dates?: 'iso' | 'serial';
  /** Skip rows where every cell is empty. Default true. */
  skipEmptyRows?: boolean;
}

export interface XlsxSheetJson {
  name: string;
  /** Objects with a header row, otherwise arrays of values. */
  value: JsonValue[];
  rows: number;
  columns: string[];
  hidden: boolean;
}

export type XlsxReadResult =
  | { ok: true; sheets: XlsxSheetJson[]; notes: string[] }
  | { ok: false; title: string; explanation: string };

/** Excel's built-in number formats that show a date or time. */
const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
/** Built-in formats that show only a time of day (h:mm, h:mm:ss AM/PM, mm:ss…), and [h]:mm:ss, a duration. */
const BUILTIN_TIME_FORMATS = new Set([18, 19, 20, 21, 45, 47]);
const BUILTIN_ELAPSED_FORMATS = new Set([46]);

type DateKind = 'date' | 'time' | 'elapsed';
const MS_PER_DAY = 86_400_000;

function fail(title: string, explanation: string): XlsxReadResult {
  return { ok: false, title, explanation };
}

function child(el: XmlElement | undefined, local: string): XmlElement | undefined {
  if (!el) return undefined;
  for (const c of el.children) if (c.type === 'element' && localName(c.name) === local) return c;
  return undefined;
}

function children(el: XmlElement | undefined, local: string): XmlElement[] {
  if (!el) return [];
  const out: XmlElement[] = [];
  for (const c of el.children) if (c.type === 'element' && localName(c.name) === local) out.push(c);
  return out;
}

function localName(name: string): string {
  const i = name.indexOf(':');
  return i === -1 ? name : name.slice(i + 1);
}

function attr(el: XmlElement, local: string): string | undefined {
  for (const a of el.attributes) if (a.name === local || localName(a.name) === local) return a.value;
  return undefined;
}

function parsePart(files: Record<string, Uint8Array>, path: string): XmlElement | null {
  const bytes = files[path];
  if (!bytes) return null;
  const parsed = parseXml(strFromU8(bytes), { checkNamespaces: false });
  return parsed.ok ? parsed.document.root : null;
}

/** "B12" → 1 (zero-based column). */
function columnIndex(ref: string): number {
  let n = 0;
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i);
    if (c < 65 || c > 90) break;
    n = n * 26 + (c - 64);
  }
  return n - 1;
}

/** True when a custom format code shows dates or times (d, m, y, h, s outside quotes and brackets). */
export function isDateFormat(code: string): boolean {
  const bare = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '').replace(/_.|\*./g, '');
  return /[dmyhs]/i.test(bare) && !/^general$/i.test(bare.trim());
}

/** What a date or time format shows: a date (maybe with a time), a time of day, or a duration like [h]:mm. */
export function dateFormatKind(code: string): DateKind | null {
  if (!isDateFormat(code)) return null;
  if (/\[(h+|m+|s+)\]/i.test(code)) return 'elapsed';
  const bare = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
  return /[dy]/i.test(bare) || !/[hs]/i.test(bare) ? 'date' : 'time';
}

/**
 * Excel serial time → "HH:MM:SS": the time of day, or for a duration the total
 * hours ("30:15:00"). A time-of-day cell that also holds a date keeps the full timestamp.
 */
export function serialToTime(serial: number, elapsed: boolean): string {
  let secs = Math.round(serial * 86_400);
  if (!elapsed) secs %= 86_400;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(secs / 3600))}:${p(Math.floor(secs / 60) % 60)}:${p(secs % 60)}`;
}

/** Excel serial date → "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM:SS". */
export function serialToIso(serial: number, date1904 = false): string {
  let days = serial + (date1904 ? 1462 : 0);
  // Excel's fictional 1900-02-29 (serial 60); serials below it are one day off.
  if (!date1904 && days < 61) days += 1;
  const ms = Math.round((days - 25569) * MS_PER_DAY / 1000) * 1000;
  const d = new Date(ms);
  const iso = d.toISOString();
  const whole = Math.abs(serial - Math.trunc(serial)) < 1e-9;
  return whole ? iso.slice(0, 10) : iso.slice(0, 19);
}

/**
 * A cell stored as an ISO 8601 date (t="d", written by some exporters), in the
 * same shape as serial dates: "YYYY-MM-DD", "YYYY-MM-DDTHH:MM:SS" (Excel times
 * have no time zone, so a zone or milliseconds are dropped) or, for
 * dates: "serial", the Excel serial number. Text that isn't a date is kept.
 */
function isoCell(raw: string, dates: XlsxReadOptions['dates'], date1904: boolean): JsonValue {
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/);
  if (!m) return raw;
  const [, y, mo, d, h = '00', mi = '00', sec = '00'] = m;
  if (dates === 'serial') {
    const ms = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(sec));
    let serial = ms / MS_PER_DAY + 25569;
    if (!date1904 && serial < 61) serial -= 1;
    if (date1904) serial -= 1462;
    return Math.round(serial * 1e9) / 1e9;
  }
  return h === '00' && mi === '00' && sec === '00' ? `${y}-${mo}-${d}` : `${y}-${mo}-${d}T${h}:${mi}:${sec}`;
}

/** Reads an .xlsx workbook into JSON, one entry per sheet. Runs offline; nothing is uploaded. */
export function readXlsx(bytes: Uint8Array, options: XlsxReadOptions = {}): XlsxReadResult {
  if (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    return fail('Old .xls format', 'This is a legacy Excel 97–2003 (.xls) file, which this tool cannot read. Open it in Excel or another spreadsheet app and save it as .xlsx, then try again.');
  }
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return fail('Not an Excel file', 'This file is not an .xlsx workbook. If it is a CSV file, use CSV to JSON instead.');
  }
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name.endsWith('.xml') || f.name.endsWith('.rels') });
  } catch {
    return fail('Damaged file', 'The workbook could not be opened. It may be damaged or only partly downloaded.');
  }
  // Paths are case-insensitive in practice; index them by lower case.
  const lower: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) lower[k.toLowerCase()] = v;

  const workbook = parsePart(lower, 'xl/workbook.xml');
  if (!workbook) {
    if (lower['content.xml']) return fail('OpenDocument spreadsheet', 'This looks like an .ods file. Save it as .xlsx in your spreadsheet app, then try again.');
    return fail('Not an Excel workbook', 'The file is a zip archive but not an .xlsx workbook.');
  }
  // Only cell values are read: macros, formulas and external links are never run or followed.
  const date1904 = ['1', 'true'].includes(attr(child(workbook, 'workbookPr') ?? workbook, 'date1904') ?? '');

  const rels = new Map<string, string>();
  for (const r of children(parsePart(lower, 'xl/_rels/workbook.xml.rels') ?? undefined, 'Relationship')) {
    const id = attr(r, 'Id');
    const target = attr(r, 'Target');
    if (id && target) rels.set(id, target);
  }

  const strings: string[] = [];
  for (const si of children(parsePart(lower, 'xl/sharedstrings.xml') ?? undefined, 'si')) strings.push(richText(si));

  const dateStyles = new Map<number, DateKind>();
  const styles = parsePart(lower, 'xl/styles.xml');
  if (styles) {
    const custom = new Map<number, string>();
    for (const f of children(child(styles, 'numFmts'), 'numFmt')) custom.set(Number(attr(f, 'numFmtId')), attr(f, 'formatCode') ?? '');
    children(child(styles, 'cellXfs'), 'xf').forEach((xf, i) => {
      const id = Number(attr(xf, 'numFmtId') ?? 0);
      const code = custom.get(id);
      const kind: DateKind | null =
        code !== undefined
          ? dateFormatKind(code)
          : BUILTIN_ELAPSED_FORMATS.has(id)
            ? 'elapsed'
            : BUILTIN_TIME_FORMATS.has(id)
              ? 'time'
              : BUILTIN_DATE_FORMATS.has(id)
                ? 'date'
                : null;
      if (kind) dateStyles.set(i, kind);
    });
  }

  const notes: string[] = [];
  const sheets: XlsxSheetJson[] = [];
  for (const s of children(child(workbook, 'sheets'), 'sheet')) {
    const name = attr(s, 'name') ?? `Sheet${sheets.length + 1}`;
    const rid = s.attributes.find((a) => localName(a.name) === 'id' && a.name !== 'sheetId')?.value;
    let target = rid ? rels.get(rid) : undefined;
    if (!target) continue;
    target = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    const sheet = parsePart(lower, target.toLowerCase().replace(/\/\.\//g, '/'));
    if (!sheet) continue;
    const matrix = readSheet(sheet, strings, dateStyles, date1904, options.dates ?? 'iso');
    sheets.push(toJson(name, matrix, options, attr(s, 'state') === 'hidden' || attr(s, 'state') === 'veryHidden'));
  }
  if (sheets.length === 0) return fail('No sheets found', 'The workbook has no worksheets with data that can be read.');
  if (sheets.some((s) => s.hidden)) notes.push('Hidden sheets are included and marked as hidden.');
  return { ok: true, sheets, notes };
}

/** Text of a shared or inline string, without phonetic runs. */
function richText(si: XmlElement): string {
  let out = '';
  for (const c of si.children) {
    if (c.type !== 'element') continue;
    const n = localName(c.name);
    if (n === 't') out += xmlTextContent(c);
    else if (n === 'r') out += xmlTextContent(child(c, 't') ?? c);
  }
  return out;
}

function readSheet(sheet: XmlElement, strings: string[], dateStyles: Map<number, DateKind>, date1904: boolean, dates: 'iso' | 'serial'): JsonValue[][] {
  const rows: JsonValue[][] = [];
  let nextRow = 0;
  for (const row of children(child(sheet, 'sheetData'), 'row')) {
    const r = Number(attr(row, 'r') ?? nextRow + 1) - 1;
    nextRow = r + 1;
    const cells: JsonValue[] = [];
    let nextCol = 0;
    for (const c of children(row, 'c')) {
      const ref = attr(c, 'r');
      const col = ref ? columnIndex(ref) : nextCol;
      nextCol = col + 1;
      const t = attr(c, 't') ?? 'n';
      const v = child(c, 'v');
      const raw = v ? xmlTextContent(v) : '';
      let value: JsonValue = null;
      switch (t) {
        case 's':
          value = strings[Number(raw)] ?? '';
          break;
        case 'inlineStr':
          value = richText(child(c, 'is') ?? c);
          break;
        case 'str':
        case 'e':
          value = raw;
          break;
        case 'b':
          value = raw === '1';
          break;
        case 'd':
          value = isoCell(raw, dates, date1904);
          break;
        default:
          if (raw !== '') {
            const n = Number(raw);
            const style = Number(attr(c, 's') ?? 0);
            const kind = dates === 'iso' && Number.isFinite(n) && n >= 0 ? dateStyles.get(style) : undefined;
            value =
              kind === 'elapsed'
                ? serialToTime(n, true)
                : kind === 'time' && n < 1
                  ? serialToTime(n, false)
                  : kind
                    ? serialToIso(n, date1904)
                    : n;
          }
      }
      while (cells.length < col) cells.push(null);
      cells[col] = value;
    }
    while (rows.length < r) rows.push([]);
    rows[r] = cells;
  }
  return rows;
}

function toJson(name: string, matrix: JsonValue[][], options: XlsxReadOptions, hidden: boolean): XlsxSheetJson {
  let rows = matrix;
  if (options.skipEmptyRows !== false) rows = rows.filter((r) => r.some((v) => v !== null && v !== ''));
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
  if (options.header === false || rows.length === 0) {
    const value = rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null));
    return { name, value, rows: value.length, columns: [], hidden };
  }
  const columns: string[] = [];
  const used = new Set<string>();
  for (let c = 0; c < width; c++) {
    const h = rows[0]![c];
    let label = h === null || h === undefined || h === '' ? `column${c + 1}` : String(h).trim() || `column${c + 1}`;
    const base = label;
    for (let k = 2; used.has(label); k++) label = `${base}_${k}`;
    used.add(label);
    columns.push(label);
  }
  const value: JsonObject[] = [];
  for (let r = 1; r < rows.length; r++) {
    const obj: JsonObject = {};
    for (let c = 0; c < width; c++) obj[columns[c]!] = rows[r]![c] ?? null;
    value.push(obj);
  }
  return { name, value, rows: value.length, columns, hidden };
}
