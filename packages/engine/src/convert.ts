import type { JsonAnalysis } from './analyze/analyze';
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
