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
