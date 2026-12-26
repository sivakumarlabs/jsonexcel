import { analyzeJson, type JsonAnalysis } from './analyze/analyze';
import type { StructureSummary } from './analyze/structure';
import { convertToCsv, convertToXlsx, jsonToCsv, type JsonToCsvOptions, type JsonToCsvResult } from './convert';
import { formatJson, minifyJson, type FormatOptions, type FormatResult } from './format/format';
import type { JsonSyntaxError } from './parse/explain';
import { parseJson, type ParseNote } from './parse/parse';
import { repairJson, type RepairResult } from './parse/repair';
import { materialize, type ConversionNote, type WorkbookData } from './plan/materialize';
import type { ConversionConfig } from './plan/options';
import { buildPlan, type WorkbookPlan } from './plan/plan';
import type { JsonValue } from './types';
import type { CsvOptions } from './write/csv';
import type { XlsxOptions } from './write/xlsx';
import { summarizeStructure } from './analyze/structure';
import {
  ViewDocument,
  type NodePath,
  type ViewLoadResult,
  type ViewNodeInfo,
  type ViewRowsResult,
  type ViewSearchResult,
  type ViewState,
} from './view/viewer';
import type { SchemaGenOptions } from './analyze/to-json-schema';
import type { SampleOptions } from './generate/sample';
import type { CsvReadOptions } from './read/csv';
import type { XlsxReadOptions } from './read/xlsx';
import { diffJson, type DiffOptions, type DiffResult } from './transform/diff';
import type { FilterOptions } from './transform/filter';
import type { FlattenOptions } from './transform/flatten';
import { validateJsonSchema, type SchemaDraftChoice, type SchemaValidateResult } from './validate/schema';
import { diffXml, type XmlDiffOptions, type XmlDiffResult } from './xml/diff';
import { formatXml, type XmlFormatOptions, type XmlFormatResult } from './xml/format';
import type { JsonToXmlOptions, JsonToXmlResult, XmlToJsonOptions } from './xml/convert';
import { jsonToYaml, type JsonToYamlOptions, type JsonToYamlResult } from './write/yaml';
import { jsonToTypeScript, type JsonToTypeScriptOptions, type JsonToTypeScriptResult } from './generate/typescript';
import { jsonToSql, type JsonToSqlOptions, type JsonToSqlResult } from './write/sql';
import {
  escapeJsonString,
  jsonToJsonl,
  jsonlToJson,
  repairText,
  unescapeJsonString,
  type EscapeOptions,
  type JsonToJsonlOptions,
  type JsonToJsonlResult,
  type JsonlToJsonOptions,
  type JsonlToJsonResult,
  type RepairTextOptions,
  type RepairTextResult,
  type UnescapeResult,
} from './transform/text';
import {
  XmlViewDocument,
  type XmlNodeInfo,
  type XmlNodePath,
  type XmlViewLoadResult,
  type XmlViewRowsResult,
  type XmlViewSearchResult,
} from './xml/view';
import {
  csvToJson,
  excelToJson,
  filterText,
  flattenText,
  jsonPathText,
  jsonToXml,
  sampleText,
  schemaText,
  validateXml,
  xmlToJsonText,
  xmlToTable,
  type CsvToJsonResult,
  type ExcelToJsonResult,
  type FilterTextResult,
  type FlattenTextResult,
  type Indent,
  type JsonPathTextResult,
  type SampleTextResult,
  type SchemaTextResult,
  type XmlTableOptions,
  type XmlTableResult,
  type XmlToJsonTextResult,
  type XmlValidateResult,
} from './tools';

/**
 * The analysis as it crosses a worker boundary: everything except the schema
 * tree, which holds Maps and Sets and stays inside the session.
 */
export type AnalysisView = Omit<JsonAnalysis, 'schema'>;

export type LoadResult =
  | { ok: true; format: 'json' | 'json-lines'; notes: ParseNote[]; analysis: AnalysisView }
  | { ok: false; errors: JsonSyntaxError[] };

export type ValidateResult =
  | { ok: true; format: 'json' | 'json-lines'; notes: ParseNote[]; summary: StructureSummary }
  | { ok: false; errors: JsonSyntaxError[] };

export interface PreviewResult {
  plan: WorkbookPlan;
  workbook: WorkbookData;
}

export interface XlsxResult {
  bytes: Uint8Array;
  notes: ConversionNote[];
  sheets: { name: string; rows: number }[];
}

export interface CsvResult {
  file: { kind: 'csv'; text: string } | { kind: 'zip'; bytes: Uint8Array };
  notes: ConversionNote[];
  sheets: { name: string; rows: number }[];
}

/** Every request the engine accepts, and what each one returns. */
export interface EngineOps {
  load: { args: { text: string }; result: LoadResult };
  analyze: { args: { tablePath: string[] | null }; result: AnalysisView };
  preview: { args: { config: ConversionConfig; maxRows?: number }; result: PreviewResult };
  'export-xlsx': { args: { config: ConversionConfig; xlsx?: XlsxOptions }; result: XlsxResult };
  'export-csv': { args: { config: ConversionConfig; csv?: CsvOptions }; result: CsvResult };
  validate: { args: { text: string }; result: ValidateResult };
  format: { args: { text: string; options?: FormatOptions }; result: FormatResult };
  minify: { args: { text: string; sortKeys?: boolean }; result: FormatResult };
  repair: { args: { text: string }; result: RepairResult };
  /** Stateless JSON text → one CSV (the JSON to CSV page). */
  'json-to-csv': { args: { text: string; options?: JsonToCsvOptions }; result: JsonToCsvResult };
  clear: { args: object; result: null };
  /** The viewer keeps its own document, so it never replaces the converter's. */
  'view-load': { args: { text: string }; result: ViewLoadResult };
  'view-rows': { args: { state: ViewState }; result: ViewRowsResult };
  'view-node': { args: { path: NodePath }; result: ViewNodeInfo | null };
  'view-value': { args: { path: NodePath }; result: string | null };
  'view-search': { args: { query: string; limit?: number }; result: ViewSearchResult };
  'view-table': { args: { path: NodePath | null }; result: { workbook: WorkbookData; tablePath: string[] | null } };
  'view-clear': { args: object; result: null };

  // Single-purpose tools: stateless, text in and text out.
  'csv-to-json': { args: { text: string; options?: CsvReadOptions; indent?: Indent }; result: CsvToJsonResult };
  'excel-to-json': { args: { bytes: Uint8Array; options?: XlsxReadOptions & { sheet?: string | null; nested?: boolean }; indent?: Indent }; result: ExcelToJsonResult };
  flatten: { args: { text: string; direction: 'flatten' | 'unflatten'; options?: FlattenOptions; indent?: Indent }; result: FlattenTextResult };
  'json-diff': { args: { left: string; right: string; options?: DiffOptions }; result: DiffResult };
  jsonpath: { args: { text: string; query: string; output?: 'values' | 'paths'; indent?: Indent }; result: JsonPathTextResult };
  'json-filter': { args: { text: string; options: FilterOptions; indent?: Indent }; result: FilterTextResult };
  'schema-generate': { args: { text: string; options?: SchemaGenOptions; indent?: Indent }; result: SchemaTextResult };
  'schema-validate': { args: { data: string; schema: string; draft?: SchemaDraftChoice }; result: SchemaValidateResult };
  'sample-data': { args: { text: string; options?: SampleOptions; indent?: Indent }; result: SampleTextResult };
  'xml-validate': { args: { text: string }; result: XmlValidateResult };
  'xml-format': { args: { text: string; options?: XmlFormatOptions }; result: XmlFormatResult };
  'xml-diff': { args: { left: string; right: string; options?: XmlDiffOptions }; result: XmlDiffResult };
  'xml-to-json': { args: { text: string; options?: XmlToJsonOptions; indent?: Indent }; result: XmlToJsonTextResult };
  'json-to-xml': { args: { text: string; options?: JsonToXmlOptions }; result: JsonToXmlResult };
  'json-escape': { args: { text: string; options?: EscapeOptions }; result: string };
  'json-unescape': { args: { text: string }; result: UnescapeResult };
  'jsonl-to-json': { args: { text: string; options?: JsonlToJsonOptions }; result: JsonlToJsonResult };
  'json-to-jsonl': { args: { text: string; options?: JsonToJsonlOptions }; result: JsonToJsonlResult };
  'json-repair': { args: { text: string; options?: RepairTextOptions }; result: RepairTextResult };
  'json-to-yaml': { args: { text: string; options?: JsonToYamlOptions }; result: JsonToYamlResult };
  'json-to-typescript': { args: { text: string; options?: JsonToTypeScriptOptions }; result: JsonToTypeScriptResult };
  'json-to-sql': { args: { text: string; options?: JsonToSqlOptions }; result: JsonToSqlResult };
  'xml-table': { args: { text: string; options: XmlTableOptions }; result: XmlTableResult };

  /** The XML viewer keeps its own document too. */
  'xml-view-load': { args: { text: string }; result: XmlViewLoadResult };
  'xml-view-rows': { args: { state: ViewState }; result: XmlViewRowsResult };
  'xml-view-node': { args: { path: XmlNodePath }; result: XmlNodeInfo | null };
  'xml-view-value': { args: { path: XmlNodePath }; result: string | null };
  'xml-view-search': { args: { query: string; limit?: number }; result: XmlViewSearchResult };
  'xml-view-clear': { args: object; result: null };
}

export type EngineOp = keyof EngineOps;
export type EngineRequest = { [K in EngineOp]: { op: K } & EngineOps[K]['args'] }[EngineOp];

export class NoDocumentError extends Error {
  constructor() {
    super('No JSON is loaded. Paste or open a file first.');
    this.name = 'NoDocumentError';
  }
}

const DEFAULT_PREVIEW_ROWS = 100;

/**
 * Holds one parsed document and answers requests about it. Designed to live
 * inside a Web Worker: the parsed value never crosses to the page, only
 * small results (analysis, preview rows) and the finished file bytes do.
 */
export class EngineSession {
  private root: JsonValue | undefined;
  private analysis: JsonAnalysis | undefined;
  private view: ViewDocument | null = null;
  private xmlView: XmlViewDocument | null = null;

  get hasDocument(): boolean {
    return this.root !== undefined;
  }

  load(text: string): LoadResult {
    this.clear();
    const parsed = parseJson(text);
    if (!parsed.ok) return { ok: false, errors: parsed.errors };
    this.root = parsed.value;
    return { ok: true, format: parsed.format, notes: parsed.notes, analysis: this.analyze(null) };
  }

  /** Re-analyzes with another array as the main table (null picks automatically). */
  analyze(tablePath: string[] | null): AnalysisView {
    const root = this.requireRoot();
    this.analysis = analyzeJson(root, { tablePath });
    return toView(this.analysis);
  }

  preview(config: ConversionConfig, maxRows = DEFAULT_PREVIEW_ROWS): PreviewResult {
    const root = this.requireRoot();
    const plan = buildPlan(root, config, this.analysis);
    const workbook = materialize(root, plan, { maxRowsPerSheet: Math.max(0, maxRows), target: 'xlsx' });
    return { plan, workbook };
  }

  exportXlsx(config: ConversionConfig, options: XlsxOptions = {}): XlsxResult {
    const result = convertToXlsx(this.requireRoot(), config, options, this.analysis);
    return { bytes: result.bytes, notes: result.workbook.notes, sheets: sheetSizes(result.workbook) };
  }

  exportCsv(config: ConversionConfig, options: CsvOptions = {}): CsvResult {
    const result = convertToCsv(this.requireRoot(), config, options, this.analysis);
    return { file: result.file, notes: result.workbook.notes, sheets: sheetSizes(result.workbook) };
  }

  /** Forgets the document so its memory can be reclaimed. */
  clear(): void {
    this.root = undefined;
    this.analysis = undefined;
  }

  /** Runs one request. Stateless operations do not touch the loaded document. */
  handle(request: EngineRequest): EngineOps[EngineOp]['result'] {
    switch (request.op) {
      case 'load':
        return this.load(request.text);
      case 'analyze':
        return this.analyze(request.tablePath);
      case 'preview':
        return this.preview(request.config, request.maxRows);
      case 'export-xlsx':
        return this.exportXlsx(request.config, request.xlsx);
      case 'export-csv':
        return this.exportCsv(request.config, request.csv);
      case 'validate':
        return validate(request.text);
      case 'format':
        return formatJson(request.text, request.options);
      case 'minify':
        return minifyJson(request.text, { sortKeys: request.sortKeys });
      case 'repair':
        return repairJson(request.text);
      case 'json-to-csv':
        return jsonToCsv(request.text, request.options);
      case 'json-escape':
        return escapeJsonString(request.text, request.options);
      case 'json-unescape':
        return unescapeJsonString(request.text);
      case 'jsonl-to-json':
        return jsonlToJson(request.text, request.options);
      case 'json-to-jsonl':
        return jsonToJsonl(request.text, request.options);
      case 'json-repair':
        return repairText(request.text, request.options);
      case 'clear':
        this.clear();
        return null;
      case 'view-load': {
        this.view = null;
        const loaded = ViewDocument.load(request.text);
        this.view = loaded.doc;
        return loaded.result;
      }
      case 'view-rows':
        return this.requireView().rows(request.state);
      case 'view-node':
        return this.requireView().node(request.path);
      case 'view-value':
        return this.requireView().valueText(request.path);
      case 'view-search':
        return this.requireView().search(request.query, request.limit);
      case 'view-table':
        return this.requireView().table(request.path);
      case 'view-clear':
        this.view = null;
        return null;
      case 'csv-to-json':
        return csvToJson(request.text, request.options, request.indent);
      case 'excel-to-json':
        return excelToJson(request.bytes, request.options, request.indent);
      case 'flatten':
        return flattenText(request.text, request.direction, request.options, request.indent);
      case 'json-diff':
        return diffJson(request.left, request.right, request.options);
      case 'jsonpath':
        return jsonPathText(request.text, request.query, request.output, request.indent);
      case 'json-filter':
        return filterText(request.text, request.options, request.indent);
      case 'schema-generate':
        return schemaText(request.text, request.options, request.indent);
      case 'schema-validate':
        return validateJsonSchema(request.data, request.schema, request.draft);
      case 'sample-data':
        return sampleText(request.text, request.options, request.indent);
      case 'xml-validate':
        return validateXml(request.text);
      case 'xml-diff':
        return diffXml(request.left, request.right, request.options);
      case 'xml-format':
        return formatXml(request.text, request.options);
      case 'xml-to-json':
        return xmlToJsonText(request.text, request.options, request.indent);
      case 'json-to-xml':
        return jsonToXml(request.text, request.options);
      case 'json-to-yaml':
        return jsonToYaml(request.text, request.options);
      case 'json-to-typescript':
        return jsonToTypeScript(request.text, request.options);
      case 'json-to-sql':
        return jsonToSql(request.text, request.options);
      case 'xml-table':
        return xmlToTable(request.text, request.options);
      case 'xml-view-load': {
        this.xmlView = null;
        const loaded = XmlViewDocument.load(request.text);
        this.xmlView = loaded.doc;
        return loaded.result;
      }
      case 'xml-view-rows':
        return this.requireXmlView().rows(request.state);
      case 'xml-view-node':
        return this.requireXmlView().node(request.path);
      case 'xml-view-value':
        return this.requireXmlView().valueText(request.path);
      case 'xml-view-search':
        return this.requireXmlView().search(request.query, request.limit);
      case 'xml-view-clear':
        this.xmlView = null;
        return null;
    }
  }

  private requireXmlView(): XmlViewDocument {
    if (!this.xmlView) throw new NoDocumentError();
    return this.xmlView;
  }

  private requireView(): ViewDocument {
    if (!this.view) throw new NoDocumentError();
    return this.view;
  }

  private requireRoot(): JsonValue {
    if (this.root === undefined) throw new NoDocumentError();
    return this.root;
  }
}

/** Checks syntax without keeping the document. */
export function validate(text: string): ValidateResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  return { ok: true, format: parsed.format, notes: parsed.notes, summary: summarizeStructure(parsed.value) };
}

function toView(analysis: JsonAnalysis): AnalysisView {
  const { schema: _schema, ...view } = analysis;
  return view;
}

function sheetSizes(workbook: WorkbookData): { name: string; rows: number }[] {
  return workbook.sheets.map((s) => ({ name: s.name, rows: s.totalRows }));
}

/** Byte buffers in a result, to transfer rather than copy across a worker boundary. */
export function transferablesOf(result: unknown): ArrayBuffer[] {
  if (!result || typeof result !== 'object') return [];
  const bytes =
    'bytes' in result && result.bytes instanceof Uint8Array
      ? result.bytes
      : 'file' in result &&
          result.file &&
          typeof result.file === 'object' &&
          'bytes' in result.file &&
          result.file.bytes instanceof Uint8Array
        ? result.file.bytes
        : undefined;
  return bytes && bytes.buffer instanceof ArrayBuffer ? [bytes.buffer] : [];
}
