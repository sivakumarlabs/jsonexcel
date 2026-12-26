/**
 * Stateless operations behind the single-purpose tool pages. Each takes text
 * (or bytes), runs entirely in the engine and returns text to show or save.
 */
import { generateJsonSchema, type SchemaGenOptions } from './analyze/to-json-schema';
import { convertToCsv, convertToXlsx } from './convert';
import { generateSamples, type SampleOptions } from './generate/sample';
import type { JsonSyntaxError } from './parse/explain';
import { parseJson } from './parse/parse';
import { materialize, type WorkbookData } from './plan/materialize';
import type { ConversionConfig } from './plan/options';
import { buildPlan } from './plan/plan';
import { toJsonPath } from './path';
import { queryJsonPath } from './query/jsonpath';
import { readCsv, type CsvReadOptions, type CsvReadResult } from './read/csv';
import { readXlsx, type XlsxReadOptions } from './read/xlsx';
import { findLinks, nestSheets } from './read/nest';
import { filterJson, type FilterOptions } from './transform/filter';
import { flattenJson, unflattenJson, type FlattenOptions } from './transform/flatten';
import type { JsonValue } from './types';
import type { CsvOptions } from './write/csv';
import { jsonToXml, xmlDocumentToJson, type JsonToXmlOptions, type XmlToJsonOptions } from './xml/convert';
import { parseXml, type XmlParseNote, type XmlSyntaxError } from './xml/parse';

export type Indent = number | '\t';

/** JSON text for output. */
export function stringifyJson(value: JsonValue, indent: Indent = 2): string {
  return JSON.stringify(value, null, indent === 0 ? undefined : indent) ?? 'null';
}

type JsonFail = { ok: false; errors: JsonSyntaxError[] };
type XmlFail = { ok: false; errors: XmlSyntaxError[] };

// ---- XML ----

export interface XmlSummaryResult {
  root: string;
  elements: number;
  attributes: number;
  maxDepth: number;
}

export type XmlValidateResult = { ok: true; notes: XmlParseNote[]; summary: XmlSummaryResult } | XmlFail;

export function validateXml(text: string): XmlValidateResult {
  const parsed = parseXml(text);
  if (!parsed.ok) return parsed;
  let elements = 0;
  let attributes = 0;
  let maxDepth = 0;
  const stack: [typeof parsed.document.root, number][] = [[parsed.document.root, 1]];
  while (stack.length) {
    const [el, d] = stack.pop()!;
    elements++;
    attributes += el.attributes.filter((a) => a.name !== 'xmlns' && !a.name.startsWith('xmlns:')).length;
    maxDepth = Math.max(maxDepth, d);
    for (const c of el.children) if (c.type === 'element') stack.push([c, d + 1]);
  }
  return { ok: true, notes: parsed.notes, summary: { root: parsed.document.root.name, elements, attributes, maxDepth } };
}

export type XmlToJsonTextResult = { ok: true; text: string; notes: string[] } | XmlFail;

export function xmlToJsonText(text: string, options: XmlToJsonOptions = {}, indent: Indent = 2): XmlToJsonTextResult {
  const parsed = parseXml(text);
  if (!parsed.ok) return parsed;
  const value = xmlDocumentToJson(parsed.document, options);
  return { ok: true, text: stringifyJson(value, indent), notes: parsed.notes.map((n) => n.message) };
}

export { jsonToXml, type JsonToXmlOptions };

export interface XmlTableOptions {
  xml?: XmlToJsonOptions;
  config?: ConversionConfig;
  /** What to make: a preview only, an .xlsx file or CSV. */
  output: 'preview' | 'xlsx' | 'csv';
  csv?: CsvOptions;
  maxRows?: number;
}

export type XmlTableResult =
  | {
      ok: true;
      preview: WorkbookData;
      sheets: { name: string; rows: number }[];
      notes: string[];
      file?: { kind: 'xlsx'; bytes: Uint8Array } | { kind: 'csv'; text: string } | { kind: 'zip'; bytes: Uint8Array };
    }
  | XmlFail;

/** XML → JSON → the converter's sheets: repeated elements become rows. */
export function xmlToTable(text: string, options: XmlTableOptions): XmlTableResult {
  const parsed = parseXml(text);
  if (!parsed.ok) return parsed;
  // Arrays are needed for rows, so repeated elements are always arrays; the root wrapper adds nothing.
  const root = xmlDocumentToJson(parsed.document, { ...options.xml, arrays: options.xml?.arrays ?? 'auto', includeRoot: false });
  const config = options.config ?? {};
  const plan = buildPlan(root, config);
  const preview = materialize(root, plan, { maxRowsPerSheet: options.maxRows ?? 100, target: options.output === 'csv' ? 'csv' : 'xlsx' });
  const notes = parsed.notes.map((n) => n.message);
  let file: Extract<XmlTableResult, { ok: true }>['file'];
  let sheets = preview.sheets.map((s) => ({ name: s.name, rows: s.totalRows }));
  if (options.output === 'xlsx') {
    const x = convertToXlsx(root, config);
    file = { kind: 'xlsx', bytes: x.bytes };
    sheets = x.workbook.sheets.map((s) => ({ name: s.name, rows: s.totalRows }));
    notes.push(...x.workbook.notes.map((n) => n.message));
  } else if (options.output === 'csv') {
    const c = convertToCsv(root, config, options.csv);
    file = c.file;
    sheets = c.workbook.sheets.map((s) => ({ name: s.name, rows: s.totalRows }));
    notes.push(...c.workbook.notes.map((n) => n.message));
  }
  return { ok: true, preview, sheets, notes, ...(file ? { file } : {}) };
}

// ---- CSV and Excel in ----

export type CsvToJsonResult =
  | { ok: true; text: string; rows: number; columns: string[]; delimiter: string; header: boolean; notes: string[] }
  | Extract<CsvReadResult, { ok: false }>;

export function csvToJson(text: string, options: CsvReadOptions = {}, indent: Indent = 2): CsvToJsonResult {
  const r = readCsv(text, options);
  if (!r.ok) return r;
  return { ok: true, text: stringifyJson(r.value, indent), rows: r.rows, columns: r.columns, delimiter: r.delimiter, header: r.header, notes: r.notes.map((n) => n.message) };
}

export type ExcelToJsonResult =
  | {
      ok: true;
      text: string;
      /** `nestedIn`: with nesting on, the sheet whose rows this sheet's rows went under. */
      sheets: { name: string; rows: number; columns: number; hidden: boolean; nestedIn?: string }[];
      notes: string[];
      /** The workbook has dotted headers or linked sheets, so Nested JSON would change it. */
      nestable: boolean;
    }
  | { ok: false; title: string; explanation: string };

/**
 * One sheet's rows as a JSON array, or with `sheet: null` every sheet as an
 * object keyed by sheet name.
 */
export function excelToJson(
  bytes: Uint8Array,
  options: XlsxReadOptions & { sheet?: string | null; nested?: boolean } = {},
  indent: Indent = 2,
): ExcelToJsonResult {
  const r = readXlsx(bytes, options);
  if (!r.ok) return r;
  const sheets: { name: string; rows: number; columns: number; hidden: boolean; nestedIn?: string }[] = r.sheets.map((s) => ({
    name: s.name,
    rows: s.rows,
    columns: s.columns.length || (s.value[0] as JsonValue[] | undefined)?.length || 0,
    hidden: s.hidden,
  }));
  const found = options.header === false ? { links: [], dotted: false } : findLinks(r.sheets);
  const nestable = found.dotted || found.links.length > 0;
  const notes = [...r.notes];
  let bySheet = new Map(r.sheets.map((s) => [s.name, s.value]));
  let roots = r.sheets.map((s) => s.name);
  if (options.nested && nestable) {
    const n = nestSheets(r.sheets);
    bySheet = n.sheets;
    roots = n.roots;
    notes.push(...n.notes);
    for (const l of n.links) sheets.find((s) => s.name === l.child)!.nestedIn = l.parent;
  }
  let value: JsonValue;
  if (options.sheet === null) value = Object.fromEntries(roots.map((name) => [name, bySheet.get(name)!]));
  else value = bySheet.get(r.sheets.find((s) => s.name === options.sheet)?.name ?? r.sheets[0]!.name)!;
  return { ok: true, text: stringifyJson(value, indent), sheets, notes, nestable };
}

// ---- JSON transforms ----

export type FlattenTextResult = { ok: true; text: string; keys: number; conflicts: string[]; notes: string[] } | JsonFail;

export function flattenText(text: string, direction: 'flatten' | 'unflatten', options: FlattenOptions = {}, indent: Indent = 2): FlattenTextResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const notes = parsed.notes.map((n) => n.message);
  if (direction === 'flatten') {
    const r = flattenJson(parsed.value, options);
    return { ok: true, text: stringifyJson(r.value, indent), keys: r.keys, conflicts: [], notes };
  }
  const r = unflattenJson(parsed.value, options);
  return { ok: true, text: stringifyJson(r.value, indent), keys: 0, conflicts: r.conflicts, notes };
}

export type JsonPathTextResult =
  | { ok: true; count: number; truncated: boolean; matches: { path: string; segments: (string | number)[]; preview: string }[]; text: string; notes: string[] }
  | { ok: false; side: 'json'; errors: JsonSyntaxError[] }
  | { ok: false; side: 'query'; message: string; offset: number };

const MATCH_LIST = 1000;

/** Runs a JSONPath query; `text` holds the matched values as a JSON array (or the paths). */
export function jsonPathText(text: string, query: string, output: 'values' | 'paths' = 'values', indent: Indent = 2): JsonPathTextResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, side: 'json', errors: parsed.errors };
  if (!query.trim()) return { ok: true, count: 0, truncated: false, matches: [], text: '[]', notes: [] };
  const r = queryJsonPath(parsed.value, query);
  if (!r.ok) return { ok: false, side: 'query', message: r.message, offset: r.offset };
  const values = r.matches.map((m) => m.value);
  const paths = r.matches.map((m) => toJsonPath(m.path));
  return {
    ok: true,
    count: r.matches.length,
    truncated: r.truncated,
    matches: r.matches.slice(0, MATCH_LIST).map((m, i) => {
      const s = JSON.stringify(m.value) ?? 'null';
      return { path: paths[i]!, segments: m.path, preview: s.length > 120 ? `${s.slice(0, 119)}…` : s };
    }),
    text: stringifyJson(output === 'paths' ? paths : values, indent),
    notes: parsed.notes.map((n) => n.message),
  };
}

export type FilterTextResult =
  | { ok: true; text: string; total: number; kept: number; arrayPath: string; jsonPath: string | null; fields: string[]; notes: string[] }
  | JsonFail
  | { ok: false; message: string };

export function filterText(text: string, options: FilterOptions, indent: Indent = 2): FilterTextResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const r = filterJson(parsed.value, options);
  if (!r.ok) return r;
  return { ok: true, text: stringifyJson(r.rows, indent), total: r.total, kept: r.kept, arrayPath: r.arrayPath, jsonPath: r.jsonPath, fields: r.fields, notes: parsed.notes.map((n) => n.message) };
}

// ---- schemas and samples ----

export type SchemaTextResult = { ok: true; text: string; notes: string[] } | JsonFail;

export function schemaText(text: string, options: SchemaGenOptions = {}, indent: Indent = 2): SchemaTextResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const notes = parsed.notes.map((n) => n.message);
  // JSON Lines are many samples of one record.
  const opts: SchemaGenOptions = parsed.format === 'json-lines' ? { ...options, rootArray: 'items' } : options;
  if (parsed.format === 'json-lines') notes.push('Each line was read as one sample of the same record.');
  return { ok: true, text: stringifyJson(generateJsonSchema(parsed.value, opts), indent), notes };
}

export type SampleTextResult = { ok: true; text: string; mode: 'schema' | 'template'; notes: string[] } | JsonFail | { ok: false; message: string };

export function sampleText(text: string, options: SampleOptions = {}, indent: Indent = 2): SampleTextResult {
  const parsed = parseJson(text, { allowJsonLines: false });
  if (!parsed.ok) return parsed;
  const r = generateSamples(parsed.value, options);
  if (!r.ok) return r;
  return { ok: true, text: stringifyJson(r.value, indent), mode: r.mode, notes: r.notes };
}
