/**
 * @jsonexcel/engine — everything runs locally: no DOM, no network, no storage.
 * Safe to run in a Web Worker.
 */
export * from './types';
export * from './path';

export { parseWithNumberText, type NumberText } from './parse/parse';
export {
  ViewDocument,
  pathKey,
  VIEW_PAGE,
  VIEW_MAX_ROWS,
  type NodePath,
  type ViewLoadResult,
  type ViewNodeInfo,
  type ViewRow,
  type ViewRowsResult,
  type ViewSearchResult,
  type ViewState,
} from './view/viewer';
export { parseJson, type ParseResult, type ParseSuccess, type ParseFailure, type ParseNote, type ParseOptions } from './parse/parse';
export { applyEdits, type JsonSyntaxError, type QuickFix, type TextEdit, type SyntaxProblemCode } from './parse/explain';
export { LineIndex, type TextPosition } from './parse/line-index';
export { repairJson, type RepairResult } from './parse/repair';

export { formatJson, minifyJson, type FormatOptions, type FormatResult } from './format/format';

export {
  analyzeJson,
  listFields,
  EXCEL_MAX_ROWS,
  EXCEL_MAX_COLUMNS,
  EXCEL_MAX_CELL_TEXT,
  type JsonAnalysis,
  type AnalyzeOptions,
  type FieldReport,
  type AnalysisIssue,
  type IssueCode,
  type IssueSeverity,
} from './analyze/analyze';
export { findTableCandidates, pickDefaultTable, candidateAt, tableRecords, type TableCandidate } from './analyze/candidates';
export { inferSchema, arrayItemKind, type SchemaNode, type ItemKind } from './analyze/schema';
export { inferValueType, describeKinds, type ValueType } from './analyze/infer';
export { summarizeStructure, type StructureSummary } from './analyze/structure';

export * from './plan/options';
export {
  buildPlan,
  defaultColumnType,
  type WorkbookPlan,
  type SheetPlan,
  type ColumnPlan,
  type ColumnKind,
  type ArrayFieldPlan,
  type ParentLink,
  type SheetOrigin,
} from './plan/plan';
export {
  materialize,
  convertCell,
  type Cell,
  type DateCell,
  type SheetData,
  type SheetColumn,
  type WorkbookData,
  type ConversionNote,
  type NoteCode,
  type MaterializeOptions,
} from './plan/materialize';
export { sanitizeSheetName, uniqueSheetNames, uniqueHeaders, singular } from './plan/names';

export { writeXlsx, columnLetter, type XlsxOptions } from './write/xlsx';
export { writeCsv, writeCsvZip, cellText, safeFileName, type CsvOptions } from './write/csv';
export { parseIsoDate, classifyString, type ParsedDate, type StringFormat } from './values/dates';
export {
  convertToXlsx,
  convertToCsv,
  jsonToCsv,
  type XlsxExport,
  type CsvExport,
  type JsonToCsvOptions,
  type JsonToCsvResult,
  type CsvObjectArrays,
  type CsvValueArrays,
} from './convert';
export {
  EngineSession,
  NoDocumentError,
  validate,
  transferablesOf,
  type AnalysisView,
  type LoadResult,
  type ValidateResult,
  type PreviewResult,
  type XlsxResult,
  type CsvResult,
  type EngineOps,
  type EngineOp,
  type EngineRequest,
} from './session';

export type { SourceProblem } from './parse/explain';

// XML
export {
  parseXml,
  xmlTextContent,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
  type XmlAttribute,
  type XmlSyntaxError,
  type XmlProblemCode,
  type XmlParseResult,
  type XmlParseNote,
  type XmlParseOptions,
} from './xml/parse';
export { diffXml, type XmlDiffChange, type XmlDiffOptions, type XmlDiffResult } from './xml/diff';
export { xmlAnchor } from './xml/align';
export { formatXml, serializeXml, escapeXmlText, escapeXmlAttribute, type XmlFormatOptions, type XmlFormatResult } from './xml/format';
export {
  xmlToJson,
  xmlDocumentToJson,
  jsonValueToXml,
  toXmlName,
  type XmlToJsonOptions,
  type XmlToJsonResult,
  type JsonToXmlOptions,
  type JsonToXmlResult,
} from './xml/convert';
export {
  XmlViewDocument,
  XML_VIEW_PAGE,
  type XmlNodePath,
  type XmlNodeType,
  type XmlNodeInfo,
  type XmlSummary,
  type XmlViewLoadResult,
  type XmlViewRow,
  type XmlViewRowsResult,
  type XmlViewSearchResult,
} from './xml/view';

// YAML and JWT
export { jsonToYaml, yamlString, type JsonToYamlOptions, type JsonToYamlResult } from './write/yaml';
export { jsonToTypeScript, type JsonToTypeScriptOptions, type JsonToTypeScriptResult } from './generate/typescript';
export { jsonToSql, type JsonToSqlOptions, type JsonToSqlResult, type SqlDialect, type SqlTableSummary } from './write/sql';
export {
  decodeJwt,
  base64UrlToBytes,
  jwtTimeState,
  describeDuration,
  type JwtClaim,
  type JwtDecoded,
  type JwtDecodeResult,
  type JwtProblem,
  type JwtTimeState,
} from './jwt/jwt';

// Readers
export { readCsv, splitCsv, sniffDelimiter, type CsvDelimiter, type CsvReadOptions, type CsvReadResult, type CsvReadNote } from './read/csv';
export { readXlsx, serialToIso, serialToTime, isDateFormat, dateFormatKind, type XlsxReadOptions, type XlsxReadResult, type XlsxSheetJson } from './read/xlsx';
export { nestSheets, findLinks, type NestInput, type NestResult, type SheetLink } from './read/nest';

// Transforms, queries, schemas, samples
export { flattenJson, unflattenJson, type FlattenOptions, type FlattenResult, type UnflattenResult } from './transform/flatten';
export { diffJson, diffValues, type DiffChange, type DiffKind, type DiffOptions, type DiffResult } from './transform/diff';
export {
  escapeJsonString,
  unescapeJsonString,
  jsonlToJson,
  jsonToJsonl,
  repairText,
  type EscapeOptions,
  type UnescapeResult,
  type JsonlToJsonOptions,
  type JsonlToJsonResult,
  type JsonToJsonlOptions,
  type JsonToJsonlResult,
  type RepairTextOptions,
  type RepairTextResult,
} from './transform/text';
export { alignJson, diffAnchor, type AlignedRow, type AlignedSide, type AlignedView } from './transform/align';
export { queryJsonPath, parseJsonPath, compileFilter, JsonPathSyntaxError, type JsonPathMatch, type JsonPathResult } from './query/jsonpath';
export { filterJson, rowFields, type FilterCondition, type FilterOp, type FilterOptions, type FilterResult } from './transform/filter';
export { generateJsonSchema, type SchemaGenOptions } from './analyze/to-json-schema';
export { generateSamples, SAMPLE_MAX, type SampleOptions, type SampleResult } from './generate/sample';
export { validateJsonSchema, type SchemaProblem, type SchemaValidateResult, type SchemaDraftChoice } from './validate/schema';
export {
  stringifyJson,
  validateXml,
  xmlToJsonText,
  jsonToXml,
  xmlToTable,
  csvToJson,
  excelToJson,
  flattenText,
  jsonPathText,
  filterText,
  schemaText,
  sampleText,
  type Indent,
  type XmlValidateResult,
  type XmlSummaryResult,
  type XmlToJsonTextResult,
  type XmlTableOptions,
  type XmlTableResult,
  type CsvToJsonResult,
  type ExcelToJsonResult,
  type FlattenTextResult,
  type JsonPathTextResult,
  type FilterTextResult,
  type SchemaTextResult,
  type SampleTextResult,
} from './tools';
