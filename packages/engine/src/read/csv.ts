import type { SourceProblem } from '../parse/explain';
import { LineIndex } from '../parse/line-index';
import type { JsonObject, JsonValue } from '../types';

export type CsvDelimiter = ',' | ';' | '\t' | '|';

export interface CsvReadOptions {
  /** Field separator; "auto" (default) picks the one that splits the first lines most consistently. */
  delimiter?: CsvDelimiter | 'auto';
  /** First row holds column names: "auto" (default) decides from the data. */
  header?: boolean | 'auto';
  /** Turn 42, 3.5, true, false into numbers and booleans, and empty cells into null. Default true. */
  inferTypes?: boolean;
  /** Remove spaces around unquoted values. Default false. */
  trim?: boolean;
  /** Skip rows where every cell is empty. Default true. */
  skipEmptyRows?: boolean;
}

export interface CsvReadNote {
  code: 'byte-order-mark' | 'renamed-headers' | 'ragged-rows' | 'generated-headers';
  message: string;
}

export type CsvReadResult =
  | {
      ok: true;
      /** Objects when there is a header row, otherwise arrays of values. */
      value: JsonValue[];
      columns: string[];
      rows: number;
      delimiter: CsvDelimiter;
      header: boolean;
      notes: CsvReadNote[];
    }
  | { ok: false; errors: SourceProblem[] };

const CANDIDATES: CsvDelimiter[] = [',', ';', '\t', '|'];
const CANONICAL_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/** Splits CSV text into rows of raw cells (RFC 4180, with tolerant line endings). */
export function splitCsv(text: string, delimiter: CsvDelimiter, trim = false): { rows: string[][] } | { error: SourceProblem } {
  const rows: string[][] = [];
  const d = delimiter.charCodeAt(0);
  let row: string[] = [];
  let i = 0;
  const n = text.length;
  while (i <= n) {
    // Start of a field.
    let value: string;
    let p = i;
    if (trim) while (p < n && (text.charCodeAt(p) === 32 || (text.charCodeAt(p) === 9 && d !== 9))) p++;
    if (text.charCodeAt(p) === 34 /* " */) {
      const open = p;
      let out = '';
      let j = p + 1;
      for (;;) {
        const q = text.indexOf('"', j);
        if (q === -1) {
          const lines = new LineIndex(text);
          const { line, column } = lines.position(open);
          return {
            error: {
              code: 'unclosed-quote',
              title: 'Quoted value is never closed',
              explanation: 'A value that starts with a double quote must end with one. To put a quote inside a quoted value, write it twice ("").',
              offset: open,
              length: 1,
              line,
              column,
              fix: { label: 'Add closing quote', edits: [{ offset: n, length: 0, text: '"' }] },
            },
          };
        }
        out += text.slice(j, q);
        if (text.charCodeAt(q + 1) === 34) {
          out += '"';
          j = q + 2;
          continue;
        }
        j = q + 1;
        break;
      }
      // Anything between the closing quote and the delimiter is kept, as spreadsheets do.
      let end = j;
      while (end < n && text.charCodeAt(end) !== d && text.charCodeAt(end) !== 10 && text.charCodeAt(end) !== 13) end++;
      value = out + (trim ? text.slice(j, end).trim() : text.slice(j, end));
      i = end;
    } else {
      let end = p;
      while (end < n && text.charCodeAt(end) !== d && text.charCodeAt(end) !== 10 && text.charCodeAt(end) !== 13) end++;
      value = trim ? text.slice(p, end).trim() : text.slice(i, end);
      i = end;
    }
    row.push(value);
    const c = text.charCodeAt(i);
    if (c === d) {
      i++;
      continue;
    }
    // End of line or end of text.
    rows.push(row);
    row = [];
    if (c === 13 && text.charCodeAt(i + 1) === 10) i += 2;
    else i++;
    if (i >= n) break;
  }
  return { rows };
}

/** Picks the delimiter that gives the most consistent number (>1) of columns on the first lines. */
export function sniffDelimiter(text: string): CsvDelimiter {
  const sample = text.slice(0, 64 * 1024);
  let best: CsvDelimiter = ',';
  let bestScore = -1;
  for (const d of CANDIDATES) {
    const split = splitCsv(sample, d);
    if ('error' in split) continue;
    const counts = split.rows.slice(0, 20).filter((r) => r.length > 1 || r[0] !== '').map((r) => r.length);
    if (counts.length === 0) continue;
    const first = counts[0]!;
    if (first < 2) continue;
    const same = counts.filter((c) => c === first).length;
    const score = (same / counts.length) * 1000 + first;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/** A first row of unique, non-empty, non-numeric labels is treated as the header. */
function looksLikeHeader(first: string[]): boolean {
  if (first.some((c) => c.trim() === '')) return false;
  if (new Set(first).size !== first.length) return false;
  const value = (s: string) => CANONICAL_NUMBER.test(s.trim()) || /^(true|false)$/i.test(s.trim());
  return !first.some(value);
}

function typed(cell: string, infer: boolean): JsonValue {
  if (!infer) return cell;
  if (cell === '') return null;
  if (cell === 'true' || cell === 'TRUE' || cell === 'True') return true;
  if (cell === 'false' || cell === 'FALSE' || cell === 'False') return false;
  if (CANONICAL_NUMBER.test(cell) && cell.replace(/^-|\.|[eE].*$/g, '').length <= 15) {
    const n = Number(cell);
    if (Number.isFinite(n)) return n;
  }
  return cell;
}

/** Reads CSV or TSV text into JSON: an array of objects (with a header row) or of arrays. */
export function readCsv(input: string, options: CsvReadOptions = {}): CsvReadResult {
  const notes: CsvReadNote[] = [];
  const hasBom = input.charCodeAt(0) === 0xfeff;
  if (hasBom) notes.push({ code: 'byte-order-mark', message: 'The file starts with a byte order mark, which was ignored.' });
  const text = hasBom ? input.slice(1) : input;
  if (!/\S/.test(text)) {
    return {
      ok: false,
      errors: [{ code: 'empty', title: 'No CSV yet', explanation: 'Paste CSV, drop a .csv or .tsv file or open one from your computer.', offset: 0, length: 0, line: 1, column: 1 }],
    };
  }
  const delimiter = !options.delimiter || options.delimiter === 'auto' ? sniffDelimiter(text) : options.delimiter;
  const split = splitCsv(text, delimiter, options.trim ?? false);
  if ('error' in split) {
    // Positions were computed on the text without the BOM.
    const e = split.error;
    return { ok: false, errors: [hasBom ? { ...e, offset: e.offset + 1, fix: e.fix && { ...e.fix, edits: e.fix.edits.map((x) => ({ ...x, offset: x.offset + 1 })) } } : e] };
  }
  let rows = split.rows;
  if (options.skipEmptyRows !== false) rows = rows.filter((r) => r.length > 1 || r[0] !== '');
  const infer = options.inferTypes ?? true;

  const header = options.header === undefined || options.header === 'auto' ? rows.length > 0 && looksLikeHeader(rows[0]!) : options.header;
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const ragged = rows.some((r) => r.length !== width);
  if (ragged) notes.push({ code: 'ragged-rows', message: 'Some rows have fewer cells than others; the missing cells are empty.' });

  if (!header) {
    const value = rows.map((r) => r.map((c) => typed(c, infer)));
    return { ok: true, value, columns: [], rows: value.length, delimiter, header: false, notes };
  }

  const raw = rows[0] ?? [];
  const columns: string[] = [];
  const used = new Set<string>();
  let renamed = false;
  for (let c = 0; c < width; c++) {
    let name = (raw[c] ?? '').trim();
    if (name === '') {
      name = `column${c + 1}`;
      renamed = true;
    }
    let unique = name;
    for (let k = 2; used.has(unique); k++) unique = `${name}_${k}`;
    if (unique !== name) renamed = true;
    used.add(unique);
    columns.push(unique);
  }
  if (renamed) notes.push({ code: 'renamed-headers', message: 'Empty or repeated column names were renamed so every key is unique.' });

  const value: JsonObject[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]!;
    const obj: JsonObject = {};
    for (let c = 0; c < width; c++) obj[columns[c]!] = c < row.length ? typed(row[c]!, infer) : infer ? null : '';
    value.push(obj);
  }
  return { ok: true, value, columns, rows: value.length, delimiter, header: true, notes };
}
