import type { JsonAnalysis } from './analyze/analyze';
import type { JsonSyntaxError } from './parse/explain';
import { parseJson } from './parse/parse';
import { toJsonPath } from './path';
import { materialize, type WorkbookData } from './plan/materialize';
import type { ConversionConfig } from './plan/options';
import { buildPlan, type WorkbookPlan } from './plan/plan';
import type { JsonValue } from './types';
import { writeCsv, writeCsvZip, type CsvOptions } from './write/csv';
import { writeXlsx, type XlsxOptions } from './write/xlsx';

export interface XlsxExport {
  plan: WorkbookPlan;
  workbook: WorkbookData;
  bytes: Uint8Array;
}

/** One call from parsed JSON to .xlsx bytes. */
export function convertToXlsx(
  root: JsonValue,
  config: ConversionConfig = {},
  xlsxOptions: XlsxOptions = {},
  analysis?: JsonAnalysis,
): XlsxExport {
  const plan = buildPlan(root, config, analysis);
  const workbook = materialize(root, plan, { target: 'xlsx' });
  return { plan, workbook, bytes: writeXlsx(workbook, xlsxOptions) };
}

export interface CsvExport {
  plan: WorkbookPlan;
  workbook: WorkbookData;
  /** A single .csv when there is one sheet, otherwise a .zip of CSV files. */
  file: { kind: 'csv'; text: string } | { kind: 'zip'; bytes: Uint8Array };
}

export function convertToCsv(
  root: JsonValue,
  config: ConversionConfig = {},
  csvOptions: CsvOptions = {},
  analysis?: JsonAnalysis,
): CsvExport {
  const plan = buildPlan(root, config, analysis);
  const workbook = materialize(root, plan, { target: 'csv' });
  const only = workbook.sheets.length === 1 ? workbook.sheets[0] : undefined;
  const file: CsvExport['file'] = only
    ? { kind: 'csv', text: writeCsv(only, csvOptions) }
    : { kind: 'zip', bytes: writeCsvZip(workbook, csvOptions) };
  return { plan, workbook, file };
}

export type CsvObjectArrays = 'rows' | 'join' | 'json';
export type CsvValueArrays = 'join' | 'columns' | 'json';

export interface JsonToCsvOptions {
  delimiter?: ',' | ';' | '\t' | '|';
  /** Arrays of objects: one row per item (parent values repeated), one cell, or JSON text. */
  objectArrays?: CsvObjectArrays;
  /** Arrays of values: joined into one cell, one column per item, or JSON text. */
  valueArrays?: CsvValueArrays;
  /** Byte order mark so older Excel reads accents correctly. */
  bom?: boolean;
}

export type JsonToCsvResult =
  | {
      ok: true;
      text: string;
      rows: number;
      columns: string[];
      /** "$.orders" when the table is not the whole document. */
      table: string | null;
      notes: string[];
    }
  | { ok: false; errors: JsonSyntaxError[] };

/**
 * JSON text in, one CSV out: the JSON to CSV page. Nested objects become
 * dotted columns; arrays never become extra sheets, so the result is always
 * a single file.
 */
export function jsonToCsv(text: string, options: JsonToCsvOptions = {}): JsonToCsvResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  const config: ConversionConfig = {
    options: {
      objectArrays: options.objectArrays ?? 'rows',
      primitiveArrays: options.valueArrays ?? 'join',
      includeOtherData: false,
    },
  };
  const plan = buildPlan(parsed.value, config);
  const workbook = materialize(parsed.value, plan, { target: 'csv' });
  const sheet = workbook.sheets[0]!;
  const notes = parsed.notes.map((n) => n.message);
  const table = plan.table.path;
  if (table.length > 0) {
    notes.push(`Converted the list at ${toJsonPath(table)}. Other values outside it are left out of the CSV.`);
  }
  for (const warning of plan.sheets[0]?.warnings ?? []) notes.push(warning);
  for (const note of workbook.notes) notes.push(note.message);
  return {
    ok: true,
    text: writeCsv(sheet, { delimiter: options.delimiter ?? ',', bom: options.bom ?? false }),
    rows: sheet.totalRows,
    columns: sheet.columns.map((c) => c.header),
    table: table.length > 0 ? toJsonPath(table) : null,
    notes,
  };
}
