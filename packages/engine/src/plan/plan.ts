import type { JsonAnalysis } from '../analyze/analyze';
import {
  candidateAt,
  findTableCandidates,
  pickDefaultTable,
  tableRecords,
  type TableCandidate,
} from '../analyze/candidates';
import { inferValueType, type ValueType } from '../analyze/infer';
import {
  arrayItemKind,
  createSchemaNode,
  inferSchema,
  isUniqueKey,
  nonNullCount,
  releaseUniqueTracking,
  type ItemKind,
  type SchemaNode,
} from '../analyze/schema';
import { getAt, samePath, toJsonPath } from '../path';
import { isJsonObject, type JsonValue } from '../types';
import { singular, uniqueHeaders, uniqueSheetNames } from './names';
import {
  resolveOptions,
  type ArrayStrategy,
  type ColumnType,
  type ConversionConfig,
  type ConvertOptions,
} from './options';

/**
 * - value:       a primitive at `path`
 * - self:        the record itself, when records are not objects
 * - index:       element `index` of the array at `path`
 * - join:        the array at `path`, joined into one cell
 * - json:        the value at `path` as JSON text
 * - parent-key:  the key of the parent row (child sheets)
 * - row-number:  1-based record number, used as a key when no id exists
 */
export type ColumnKind = 'value' | 'self' | 'index' | 'join' | 'json' | 'parent-key' | 'row-number';

export interface ColumnPlan {
  /** Stable within its sheet; used for overrides and ordering. */
  id: string;
  kind: ColumnKind;
  /** Keys from the record, or from the expanded element when `explode` is set. */
  path: string[];
  index?: number;
  /** Index into SheetPlan.explodes when the value comes from an expanded array element. */
  explode?: number;
  /** Where the data comes from, e.g. "customer.address.city", "tags[]" or "items[].sku". */
  source: string;
  header: string;
  defaultHeader: string;
  type: ColumnType;
  defaultType: ColumnType;
  inferred: ValueType;
  include: boolean;
  /** Times the source held a value, and how many of those were null. */
  present: number;
  nulls: number;
}

export interface ArrayFieldPlan {
  /** Key for ConversionConfig.arrayStrategies. */
  id: string;
  sheetId: string;
  source: string;
  itemKind: ItemKind;
  strategy: ArrayStrategy;
  allowed: ArrayStrategy[];
  maxLength: number;
}

export interface ParentLink {
  sheetId: string;
  /** Path of the array inside each parent record. */
  via: string[];
  keyColumnId: string;
  /** "orders.id" */
  keyLabel: string;
}

export type SheetOrigin =
  | { type: 'table'; path: string[]; kind: TableCandidate['kind'] }
  | { type: 'child' };

export interface SheetPlan {
  /** JSONPath pattern of the records, e.g. "$.orders[*].items[*]". Stable across re-plans. */
  id: string;
  name: string;
  defaultName: string;
  include: boolean;
  origin: SheetOrigin;
  parent?: ParentLink;
  columns: ColumnPlan[];
  /** Arrays expanded into one row per element (cartesian product when several). */
  explodes: string[][];
  arrays: ArrayFieldPlan[];
  /** Records feeding this sheet, before any row expansion. */
  recordCount: number;
  warnings: string[];
}

export interface WorkbookPlan {
  options: ConvertOptions;
  table: TableCandidate;
  candidates: TableCandidate[];
  sheets: SheetPlan[];
}

interface Prefix {
  header: string[];
  source: string[];
}

interface PendingChild {
  schema: SchemaNode;
  via: string[];
  name: string;
}

interface KeyInfo {
  columnId: string;
  field: string;
  type: ColumnType;
  generated: boolean;
}

/**
 * Plans the workbook: which sheets exist, which columns they have and how
 * arrays are laid out. Customizations in `config` are applied on top of the
 * automatic suggestions, so the same config can be reapplied to new data.
 */
export function buildPlan(root: JsonValue, config: ConversionConfig = {}, analysis?: JsonAnalysis): WorkbookPlan {
  const options = resolveOptions(config.options);
  const candidates = analysis?.candidates ?? findTableCandidates(root);
  const table = options.tablePath
    ? candidateAt(root, options.tablePath)
    : (analysis?.table ?? pickDefaultTable(candidates));

  const schema =
    analysis && samePath(analysis.table.path, table.path) ? analysis.schema : inferSchema(tableRecords(root, table));

  const builder = new PlanBuilder(options, config);
  builder.addTable(schema, {
    name: options.sheetName ?? defaultSheetName(table.path),
    id: tablePattern(table),
    origin: { type: 'table', path: table.path, kind: table.kind },
  });
  if (options.includeOtherData && table.path.length > 0) builder.addOtherData(root, table.path);

  const sheets = builder.finish();
  if (!analysis) releaseUniqueTracking(schema);
  return { options, table, candidates, sheets };
}

function defaultSheetName(path: string[]): string {
  return path[path.length - 1] ?? 'data';
}

function tablePattern(table: { path: string[]; kind: TableCandidate['kind'] }): string {
  return table.kind === 'array' ? toJsonPath([...table.path, null]) : toJsonPath(table.path);
}

export function defaultColumnType(kind: ColumnKind, inferred: ValueType): ColumnType {
  if (kind === 'json' || kind === 'join') return 'text';
  if (kind === 'row-number') return 'integer';
  switch (inferred) {
    case 'integer':
      return 'integer';
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'date':
      return 'date';
    case 'datetime':
      return 'datetime';
    case 'text':
      return 'text';
    default:
      return 'general';
  }
}

class PlanBuilder {
  private readonly sheets: SheetPlan[] = [];

  constructor(
    private readonly options: ConvertOptions,
    private readonly config: ConversionConfig,
  ) {}

  addTable(
    schema: SchemaNode,
    meta: { name: string; id: string; origin: SheetOrigin },
    parent?: { link: ParentLink; header: string; type: ColumnType },
  ): SheetPlan {
    const sheet: SheetPlan = {
      id: meta.id,
      name: meta.name,
      defaultName: meta.name,
      include: true,
      origin: meta.origin,
      parent: parent?.link,
      columns: [],
      explodes: [],
      arrays: [],
      recordCount: schema.count,
      warnings: [],
    };
    this.sheets.push(sheet);

    if (parent) {
      sheet.columns.push(
        this.column({
          id: 'parent-key',
          kind: 'parent-key',
          path: [],
          source: parent.link.keyLabel,
          header: parent.header,
          inferred: 'mixed',
          type: parent.type,
          present: schema.count,
          nulls: 0,
        }),
      );
    }

    const nonObjects = nonNullCount(schema) - schema.kinds.object;
    if (nonObjects > 0 || schema.count === 0 || (schema.kinds.object === 0 && schema.kinds.null > 0)) {
      const valueOnly = withoutObjects(schema);
      sheet.columns.push(
        this.column({
          id: 'self',
          kind: 'self',
          path: [],
          source: '(value)',
          header: 'value',
          inferred: inferValueType(valueOnly),
          present: valueOnly.count,
          nulls: valueOnly.kinds.null,
        }),
      );
    }

    const children: PendingChild[] = [];
    this.walk(sheet, schema, [], { header: [], source: [] }, undefined, children);

    if (children.length > 0) {
      const key = this.ensureKey(sheet, schema);
      const parentSingular = singular(sheet.defaultName);
      const header = key.generated
        ? `${parentSingular}_row_id`
        : /^_?id$/i.test(key.field)
          ? `${parentSingular}_id`
          : `${parentSingular}_${key.field}`;
      for (const child of children) {
        this.addTable(
          child.schema,
          { name: child.name, id: `${sheet.id}${toJsonPath([...child.via, null]).slice(1)}`, origin: { type: 'child' } },
          {
            link: {
              sheetId: sheet.id,
              via: child.via,
              keyColumnId: key.columnId,
              keyLabel: `${sheet.defaultName}.${key.field}`,
            },
            header,
            type: key.type,
          },
        );
      }
    }
    return sheet;
  }

  /** Other data around the main array: objects and arrays of objects get sheets; loose values share an "info" sheet. */
  addOtherData(root: JsonValue, tablePath: string[]): void {
    const info: { path: string[]; node: SchemaNode; value: JsonValue }[] = [];

    for (let depth = 0; depth < tablePath.length; depth++) {
      const ancestorPath = tablePath.slice(0, depth);
      const ancestor = getAt(root, ancestorPath);
      if (!isJsonObject(ancestor)) continue;
      for (const key of Object.keys(ancestor)) {
        if (key === tablePath[depth]) continue;
        const value = ancestor[key] as JsonValue;
        const path = [...ancestorPath, key];
        const hasObjects = Array.isArray(value) && value.some(isJsonObject);
        if (hasObjects || (isJsonObject(value) && Object.keys(value).length > 0)) {
          const kind = Array.isArray(value) ? 'array' : 'object';
          this.addTable(inferSchema(Array.isArray(value) ? value : [value]), {
            name: key,
            id: tablePattern({ path, kind }),
            origin: { type: 'table', path, kind },
          });
        } else {
          info.push({ path, node: inferSchema([value]), value });
        }
      }
    }

    if (info.length === 0) return;
    const sheet: SheetPlan = {
      id: '$',
      name: 'info',
      defaultName: 'info',
      include: true,
      origin: { type: 'table', path: [], kind: 'object' },
      columns: [],
      explodes: [],
      arrays: [],
      recordCount: 1,
      warnings: [],
    };
    for (const entry of info) {
      const source = entry.path.join('.');
      const isArray = Array.isArray(entry.value);
      sheet.columns.push(
        this.column({
          id: `${isArray ? 'join' : 'value'}:${JSON.stringify(entry.path)}`,
          kind: isArray ? 'join' : isJsonObject(entry.value) ? 'json' : 'value',
          path: entry.path,
          source: isArray ? `${source}[]` : source,
          header: entry.path.join(this.options.separator),
          inferred: inferValueType(entry.node),
          present: 1,
          nulls: entry.value === null ? 1 : 0,
        }),
      );
    }
    this.sheets.push(sheet);
  }

  private walk(
    sheet: SheetPlan,
    node: SchemaNode,
    relPath: string[],
    prefix: Prefix,
    explode: number | undefined,
    children: PendingChild[],
  ): void {
    for (const [key, child] of node.properties) {
      const path = [...relPath, key];
      const here: Prefix = { header: [...prefix.header, key], source: [...prefix.source, key] };
      const nonNull = nonNullCount(child);

      if (nonNull > 0 && child.kinds.object === nonNull) {
        const canFlatten =
          this.options.nestedObjects === 'flatten' &&
          child.properties.size > 0 &&
          here.header.length < this.options.maxFlattenDepth;
        if (canFlatten) this.walk(sheet, child, path, here, explode, children);
        else this.addColumn(sheet, 'json', child, path, here, explode);
        continue;
      }
      if (nonNull > 0 && child.kinds.array === nonNull) {
        this.handleArray(sheet, child, key, path, here, explode, children);
        continue;
      }
      if (child.kinds.object > 0 || child.kinds.array > 0) {
        this.addColumn(sheet, 'json', child, path, here, explode);
        continue;
      }
      this.addColumn(sheet, 'value', child, path, here, explode);
    }
  }

  private handleArray(
    sheet: SheetPlan,
    node: SchemaNode,
    key: string,
    path: string[],
    prefix: Prefix,
    explode: number | undefined,
    children: PendingChild[],
  ): void {
    const itemKind = arrayItemKind(node);
    const nested = explode !== undefined;
    const allowed: ArrayStrategy[] =
      itemKind === 'objects'
        ? nested
          ? ['json', 'join']
          : ['sheet', 'rows', 'join', 'json']
        : itemKind === 'primitives'
          ? nested
            ? ['join', 'columns', 'json']
            : ['join', 'columns', 'sheet', 'json']
          : itemKind === 'empty'
            ? ['join', 'json']
            : ['json', 'join'];

    const preferred: ArrayStrategy | undefined =
      itemKind === 'objects' ? this.options.objectArrays : itemKind === 'primitives' ? this.options.primitiveArrays : undefined;
    const fallback = preferred && allowed.includes(preferred) ? preferred : (allowed[0] as ArrayStrategy);
    const id = `${sheet.id}::${JSON.stringify(prefix.source)}`;
    const requested = this.config.arrayStrategies?.[id];
    const strategy = requested && allowed.includes(requested) ? requested : fallback;
    const source = `${prefix.source.join('.')}[]`;

    sheet.arrays.push({ id, sheetId: sheet.id, source, itemKind, strategy, allowed, maxLength: node.arrays.maxLength });

    const arraySource: Prefix = { header: prefix.header, source: [...prefix.source.slice(0, -1), `${key}[]`] };
    switch (strategy) {
      case 'join':
        this.addColumn(sheet, 'join', node, path, arraySource, explode);
        return;
      case 'json':
        this.addColumn(sheet, 'json', node, path, arraySource, explode);
        return;
      case 'columns': {
        const count = Math.min(node.arrays.maxLength, this.options.maxExpandedColumns);
        const items = node.items ?? createSchemaNode();
        for (let i = 0; i < count; i++) {
          const base = prefix.source.slice(0, -1);
          this.addColumn(
            sheet,
            'index',
            items,
            path,
            { header: [...prefix.header.slice(0, -1), `${key}[${i}]`], source: [...base, `${key}[${i}]`] },
            explode,
            i,
          );
        }
        if (node.arrays.maxLength > count) {
          sheet.warnings.push(
            `"${source}" has up to ${node.arrays.maxLength} items; only the first ${count} get their own column.`,
          );
        }
        return;
      }
      case 'sheet':
        children.push({ schema: node.items ?? createSchemaNode(), via: path, name: key });
        return;
      case 'rows': {
        const index = sheet.explodes.length;
        sheet.explodes.push(path);
        if (node.items) this.walk(sheet, node.items, [], { header: prefix.header, source: arraySource.source }, index, children);
        return;
      }
    }
  }

  private addColumn(
    sheet: SheetPlan,
    kind: ColumnKind,
    node: SchemaNode,
    path: string[],
    prefix: Prefix,
    explode: number | undefined,
    index?: number,
  ): void {
    const source = prefix.source.join('.');
    sheet.columns.push(
      this.column({
        id: `${kind}:${JSON.stringify(prefix.source)}`,
        kind,
        path,
        index,
        explode,
        source,
        header: prefix.header.join(this.options.separator),
        inferred: inferValueType(node),
        present: node.count,
        nulls: node.kinds.null,
      }),
    );
  }

  private column(spec: {
    id: string;
    kind: ColumnKind;
    path: string[];
    index?: number;
    explode?: number;
    source: string;
    header: string;
    inferred: ValueType;
    type?: ColumnType;
    present: number;
    nulls: number;
  }): ColumnPlan {
    const type = spec.type ?? defaultColumnType(spec.kind, spec.inferred);
    const column: ColumnPlan = {
      id: spec.id,
      kind: spec.kind,
      path: spec.path,
      source: spec.source,
      header: spec.header,
      defaultHeader: spec.header,
      type,
      defaultType: type,
      inferred: spec.inferred,
      include: true,
      present: spec.present,
      nulls: spec.nulls,
    };
    if (spec.index !== undefined) column.index = spec.index;
    if (spec.explode !== undefined) column.explode = spec.explode;
    return column;
  }

  /** Finds a unique id-like field to link child sheets, or adds a row number column. */
  private ensureKey(sheet: SheetPlan, schema: SchemaNode): KeyInfo {
    const allObjects = schema.kinds.object === schema.count && schema.count > 0;
    const candidates = sheet.columns.filter(
      (c) =>
        allObjects &&
        c.kind === 'value' &&
        c.explode === undefined &&
        c.path.length === 1 &&
        isUniqueKey(schema.properties.get(c.path[0] as string) ?? createSchemaNode(), schema.count),
    );
    const best = candidates.find((c) => /^_?id$/i.test(c.path[0] as string)) ?? candidates[0];
    if (best) return { columnId: best.id, field: best.path[0] as string, type: best.type, generated: false };

    const existing = sheet.columns.find((c) => c.kind === 'row-number');
    if (existing) return { columnId: existing.id, field: 'row_id', type: 'integer', generated: true };
    const insertAt = sheet.columns.findIndex((c) => c.kind !== 'parent-key');
    sheet.columns.splice(
      insertAt === -1 ? sheet.columns.length : insertAt,
      0,
      this.column({
        id: 'row-number',
        kind: 'row-number',
        path: [],
        source: '(row number)',
        header: 'row_id',
        inferred: 'integer',
        present: schema.count,
        nulls: 0,
      }),
    );
    return { columnId: 'row-number', field: 'row_id', type: 'integer', generated: true };
  }

  finish(): SheetPlan[] {
    for (const sheet of this.sheets) {
      const override = this.config.sheets?.[sheet.id];
      if (override) {
        if (override.name !== undefined && override.name.trim() !== '') sheet.name = override.name;
        if (override.include !== undefined) sheet.include = override.include;
        for (const column of sheet.columns) {
          const change = override.columns?.[column.id];
          if (!change) continue;
          if (change.header !== undefined && change.header.trim() !== '') column.header = change.header;
          if (change.include !== undefined) column.include = change.include;
          if (change.type !== undefined) column.type = change.type;
        }
        if (override.columnOrder?.length) sheet.columns = reorder(sheet.columns, override.columnOrder);
      }
      const headers = uniqueHeaders(sheet.columns.map((c) => c.header));
      sheet.columns.forEach((column, i) => (column.header = headers[i] as string));
    }
    const names = uniqueSheetNames(this.sheets.map((s) => s.name));
    this.sheets.forEach((sheet, i) => (sheet.name = names[i] as string));
    return this.sheets;
  }
}

function reorder(columns: ColumnPlan[], order: string[]): ColumnPlan[] {
  const byId = new Map(columns.map((c) => [c.id, c]));
  const ordered: ColumnPlan[] = [];
  for (const id of order) {
    const column = byId.get(id);
    if (column) {
      ordered.push(column);
      byId.delete(id);
    }
  }
  for (const column of columns) if (byId.has(column.id)) ordered.push(column);
  return ordered;
}

/** Copy of a node that ignores object values (for the "value" column of mixed records). */
function withoutObjects(node: SchemaNode): SchemaNode {
  return { ...node, count: node.count - node.kinds.object, kinds: { ...node.kinds, object: 0 } };
}
