import type { JsonKind, JsonPrimitive, JsonValue } from '../types';
import { candidateAt, findTableCandidates, pickDefaultTable, tableRecords, type TableCandidate } from './candidates';
import { describeKinds, inferValueType, type ValueType } from './infer';
import { arrayItemKind, inferSchema, nonNullCount, type ItemKind, type SchemaNode } from './schema';
import { summarizeStructure, type StructureSummary } from './structure';

/** Excel's hard limits per worksheet. */
export const EXCEL_MAX_ROWS = 1_048_576;
export const EXCEL_MAX_COLUMNS = 16_384;
export const EXCEL_MAX_CELL_TEXT = 32_767;

export interface FieldReport {
  /** Keys from the record; "[]" marks "inside each array element". */
  path: string[];
  /** Display label, e.g. "customer.address.city" or "items[].sku". */
  label: string;
  depth: number;
  valueType: ValueType;
  /** Objects at the parent level that could have had this field. */
  possible: number;
  present: number;
  missing: number;
  nulls: number;
  kinds: Record<JsonKind, number>;
  samples: JsonPrimitive[];
  arrayItems?: ItemKind;
  maxArrayLength?: number;
  emptyArrays: number;
  emptyObjects: number;
}

export type IssueSeverity = 'error' | 'warning' | 'info';

export type IssueCode =
  | 'missing-field'
  | 'mixed-types'
  | 'always-null'
  | 'has-nulls'
  | 'empty-arrays'
  | 'empty-objects'
  | 'non-object-records'
  | 'inconsistent-shapes'
  | 'deep-nesting'
  | 'excel-row-limit'
  | 'excel-column-limit'
  | 'no-records';

export interface AnalysisIssue {
  severity: IssueSeverity;
  code: IssueCode;
  message: string;
  /** Field label the issue refers to, if any. */
  field?: string;
  count?: number;
}

export interface JsonAnalysis {
  summary: StructureSummary;
  /** Every array that could become the main sheet, best first. */
  candidates: TableCandidate[];
  /** The candidate used for the rows below. */
  table: TableCandidate;
  recordCount: number;
  schema: SchemaNode;
  fields: FieldReport[];
  shapes: { distinct: number; dominantShare: number };
  issues: AnalysisIssue[];
}

export interface AnalyzeOptions {
  /** Object keys leading to the array to analyze. Omit to pick automatically. */
  tablePath?: string[] | null;
}

const DEEP_NESTING = 6;

/**
 * JSON Intelligence: understands the document's structure, picks the most
 * likely table and reports fields, types and problems. Pure and synchronous,
 * so it can run in a Web Worker.
 */
export function analyzeJson(root: JsonValue, options: AnalyzeOptions = {}): JsonAnalysis {
  const summary = summarizeStructure(root);
  const candidates = findTableCandidates(root);
  const table = options.tablePath ? candidateAt(root, options.tablePath) : pickDefaultTable(candidates);
  const records = tableRecords(root, table);
  const schema = inferSchema(records);
  const fields = listFields(schema);
  const shapes = shapeStats(schema);
  const issues = detectIssues(summary, table, schema, fields, shapes);
  return { summary, candidates, table, recordCount: records.length, schema, fields, shapes, issues };
}

/** Flattens the schema tree into a list of fields, nested ones included. */
export function listFields(schema: SchemaNode): FieldReport[] {
  const fields: FieldReport[] = [];

  const walk = (node: SchemaNode, path: string[], label: string) => {
    const possible = node.kinds.object;
    for (const [key, child] of node.properties) {
      const childPath = [...path, key];
      const childLabel = label ? `${label}.${key}` : key;
      const valueType = inferValueType(child);
      const field: FieldReport = {
        path: childPath,
        label: childLabel,
        depth: childPath.filter((segment) => segment !== '[]').length,
        valueType,
        possible,
        present: child.count,
        missing: possible - child.count,
        nulls: child.kinds.null,
        kinds: { ...child.kinds },
        samples: [...child.samples],
        emptyArrays: child.arrays.empty,
        emptyObjects: child.emptyObjects,
      };
      if (child.kinds.array > 0) {
        field.arrayItems = arrayItemKind(child);
        field.maxArrayLength = child.arrays.maxLength;
      }
      fields.push(field);

      if (child.properties.size > 0) walk(child, childPath, childLabel);
      if (child.items && child.items.properties.size > 0) walk(child.items, [...childPath, '[]'], `${childLabel}[]`);
    }
  };

  walk(schema, [], '');
  return fields;
}

function shapeStats(schema: SchemaNode): { distinct: number; dominantShare: number } {
  const objects = schema.kinds.object;
  if (objects === 0) return { distinct: 0, dominantShare: 0 };
  let dominant = 0;
  for (const count of schema.shapes.values()) dominant = Math.max(dominant, count);
  return { distinct: schema.shapes.size + (schema.shapesOverflow > 0 ? 1 : 0), dominantShare: dominant / objects };
}

const fmt = (n: number) => n.toLocaleString('en-US');
const percent = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;

function detectIssues(
  summary: StructureSummary,
  table: TableCandidate,
  schema: SchemaNode,
  fields: FieldReport[],
  shapes: { distinct: number; dominantShare: number },
): AnalysisIssue[] {
  const issues: AnalysisIssue[] = [];
  const records = schema.count;

  if (records === 0) {
    issues.push({ severity: 'warning', code: 'no-records', message: `${table.label} is an empty array, so there are no rows to convert.` });
  }
  if (records + 1 > EXCEL_MAX_ROWS) {
    issues.push({
      severity: 'error',
      code: 'excel-row-limit',
      count: records,
      message: `${fmt(records)} rows is more than one Excel sheet can hold (${fmt(EXCEL_MAX_ROWS - 1)}). Extra rows will be left out of the .xlsx; CSV has no limit.`,
    });
  }
  const topLevelColumns = fields.filter((f) => !f.path.includes('[]') && f.valueType !== 'object').length;
  if (topLevelColumns > EXCEL_MAX_COLUMNS) {
    issues.push({
      severity: 'error',
      code: 'excel-column-limit',
      count: topLevelColumns,
      message: `${fmt(topLevelColumns)} columns is more than Excel allows (${fmt(EXCEL_MAX_COLUMNS)}).`,
    });
  }

  const nonObjects = nonNullCount(schema) - schema.kinds.object;
  if (schema.kinds.object > 0 && nonObjects > 0) {
    issues.push({
      severity: 'warning',
      code: 'non-object-records',
      count: nonObjects,
      message: `${fmt(nonObjects)} of ${fmt(records)} items in ${table.label} are not objects. They go into a "value" column.`,
    });
  }

  if (shapes.distinct > 1) {
    issues.push({
      severity: 'info',
      code: 'inconsistent-shapes',
      count: shapes.distinct,
      message: `Records use ${fmt(shapes.distinct)} different sets of fields. The most common set covers ${percent(shapes.dominantShare * schema.kinds.object, schema.kinds.object)} of records.`,
    });
  }

  if (summary.maxDepth > DEEP_NESTING) {
    issues.push({
      severity: 'info',
      code: 'deep-nesting',
      count: summary.maxDepth,
      message: `Data is nested ${summary.maxDepth} levels deep. Column names for the deepest fields will be long; consider keeping deep objects as JSON text.`,
    });
  }

  for (const field of fields) {
    if (field.missing > 0 && field.possible > 0) {
      issues.push({
        severity: 'warning',
        code: 'missing-field',
        field: field.label,
        count: field.missing,
        message: `"${field.label}" is missing in ${fmt(field.missing)} of ${fmt(field.possible)} records (${percent(field.missing, field.possible)}). Those cells will be empty.`,
      });
    }
    const nonNull = field.present - field.nulls;
    if (field.present > 0 && nonNull === 0) {
      issues.push({ severity: 'info', code: 'always-null', field: field.label, message: `"${field.label}" is always null.` });
    } else if (field.nulls > 0) {
      issues.push({
        severity: 'info',
        code: 'has-nulls',
        field: field.label,
        count: field.nulls,
        message: `"${field.label}" is null in ${fmt(field.nulls)} records.`,
      });
    }
    const kinds = (['string', 'number', 'boolean', 'object', 'array'] as const).filter((k) => field.kinds[k] > 0);
    if (kinds.length > 1) {
      issues.push({
        severity: 'warning',
        code: 'mixed-types',
        field: field.label,
        message: `"${field.label}" mixes types: ${describeKinds({ kinds: { ...field.kinds, null: 0 } } as SchemaNode)}.`,
      });
    }
    if (field.emptyArrays > 0) {
      issues.push({
        severity: 'info',
        code: 'empty-arrays',
        field: field.label,
        count: field.emptyArrays,
        message: `"${field.label}" is an empty array in ${fmt(field.emptyArrays)} records.`,
      });
    }
    if (field.emptyObjects > 0) {
      issues.push({
        severity: 'info',
        code: 'empty-objects',
        field: field.label,
        count: field.emptyObjects,
        message: `"${field.label}" is an empty object in ${fmt(field.emptyObjects)} records.`,
      });
    }
  }

  const rank: Record<IssueSeverity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
