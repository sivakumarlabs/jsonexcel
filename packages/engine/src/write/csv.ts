import { strToU8, zipSync, type Zippable } from 'fflate';
import type { Cell, SheetData, WorkbookData } from '../plan/materialize';

export interface CsvOptions {
  /** "," by default; ";" suits European Excel, "\t" makes TSV. */
  delimiter?: string;
  lineEnding?: '\r\n' | '\n';
  /** Prefix a UTF-8 byte order mark so older Excel reads accents correctly. */
  bom?: boolean;
  includeHeader?: boolean;
  /**
   * Prefix text that starts with = + - @ (and isn't a number) with an
   * apostrophe, so spreadsheet apps don't run it as a formula (CSV injection).
   */
  protectFormulas?: boolean;
}

const DEFAULTS: Required<CsvOptions> = {
  delimiter: ',',
  lineEnding: '\r\n',
  bom: false,
  includeHeader: true,
  protectFormulas: true,
};

const FORMULA_START = /^[=+\-@\t\r]/;
const NUMBER_LIKE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/** RFC 4180 CSV for one sheet. */
export function writeCsv(sheet: SheetData, options: CsvOptions = {}): string {
  const opts = { ...DEFAULTS, ...options };
  const lines: string[] = [];
  if (opts.includeHeader) lines.push(sheet.columns.map((c) => field(c.header, opts)).join(opts.delimiter));
  for (const row of sheet.rows) {
    const out = new Array<string>(sheet.columns.length);
    for (let c = 0; c < sheet.columns.length; c++) out[c] = field(cellText(row[c] ?? null), opts);
    lines.push(out.join(opts.delimiter));
  }
  const body = lines.join(opts.lineEnding) + (lines.length > 0 ? opts.lineEnding : '');
  return opts.bom ? `﻿${body}` : body;
}

export function cellText(cell: Cell): string {
  if (cell === null) return '';
  if (typeof cell === 'object') return cell.text;
  if (typeof cell === 'boolean') return cell ? 'true' : 'false';
  return String(cell);
}

function field(text: string, opts: Required<CsvOptions>): string {
  let value = text;
  if (opts.protectFormulas && FORMULA_START.test(value) && !NUMBER_LIKE.test(value)) value = `'${value}`;
  const needsQuotes =
    value.includes(opts.delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r') ||
    /^\s|\s$/.test(value);
  return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value;
}

/** One CSV per sheet, zipped. File names are made safe for every operating system. */
export function writeCsvZip(workbook: WorkbookData, options: CsvOptions = {}): Uint8Array {
  const files: Zippable = {};
  const used = new Set<string>();
  const extension = options.delimiter === '\t' ? 'tsv' : 'csv';
  for (const sheet of workbook.sheets) {
    const base = safeFileName(sheet.name);
    let name = `${base}.${extension}`;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).${extension}`;
    used.add(name.toLowerCase());
    files[name] = strToU8(writeCsv(sheet, options));
  }
  return zipSync(files, { level: 6 });
}

export function safeFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const clean = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim();
  return clean === '' || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) ? `${clean}_sheet` : clean;
}
