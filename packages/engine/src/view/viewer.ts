import { analyzeJson } from '../analyze/analyze';
import { summarizeStructure, type StructureSummary } from '../analyze/structure';
import { parseJson, parseWithNumberText, type NumberText, type ParseNote } from '../parse/parse';
import type { JsonSyntaxError } from '../parse/explain';
import { materialize, type WorkbookData } from '../plan/materialize';
import { buildPlan } from '../plan/plan';
import { getAt } from '../path';
import { isJsonObject, kindOf, type JsonArray, type JsonKind, type JsonObject, type JsonValue } from '../types';

/** A concrete location: object keys and array indexes (no wildcards). */
export type NodePath = (string | number)[];

/** Children shown per container before a "Show next" row. */
export const VIEW_PAGE = { array: 50, object: 100 } as const;
/** Upper bound on rows returned at once, so "Expand all" can't freeze the page. */
export const VIEW_MAX_ROWS = 5000;
/** Number text is kept exactly as written only up to this size (it needs a slower parse). */
export const VIEW_EXACT_NUMBERS_LIMIT = 20 * 1024 * 1024;
const TEXT_PREVIEW = 300;
const VALUE_LIMIT = 100_000;
const SEARCH_COUNT_LIMIT = 100_000;

export type ViewLoadResult =
  | { ok: true; format: 'json' | 'json-lines'; notes: ParseNote[]; summary: StructureSummary; expanded: string[] }
  | { ok: false; errors: JsonSyntaxError[] };

/**
 * What the tree shows. With `expandAll` false, `toggled` lists the expanded
 * nodes; with it true, `toggled` lists the collapsed ones. `shown` raises how
 * many children a container shows. Keys are `pathKey(path)`.
 */
export interface ViewState {
  expandAll: boolean;
  toggled: string[];
  shown?: Record<string, number>;
  /** A node that must be on a shown page (the selection or a search match). Its ancestors must be expanded. */
  reveal?: NodePath | null;
}

export type ViewRow =
  | {
      kind: 'node';
      path: NodePath;
      /** Property name, array index, or null for the root. */
      key: string | number | null;
      depth: number;
      type: JsonKind;
      /** Items or keys, for arrays and objects. */
      size?: number;
      /** Display text for primitives: strings quoted, numbers as written. */
      text?: string;
      /** A short label for a collapsed object, e.g. "ORD-1043 · Daniel Okafor". */
      hint?: string;
      expanded?: boolean;
    }
  | {
      kind: 'more';
      path: NodePath;
      depth: number;
      /** Children not shown yet. */
      remaining: number;
      /** How many children to show after "Show next". */
      next: number;
      /** How many more that is. */
      step: number;
      unit: 'items' | 'keys';
    };

export interface ViewRowsResult {
  rows: ViewRow[];
  /** True when the rows were cut at VIEW_MAX_ROWS. */
  truncated: boolean;
}

export interface ViewNodeInfo {
  path: NodePath;
  type: JsonKind;
  /** Primitives: the value as JSON text. Containers: "{10 keys}" / "[120 items]". */
  display: string;
  displayTruncated: boolean;
  /** Characters for strings, items or keys for containers. */
  length?: number;
  depth: number;
  /** How many items of the nearest enclosing array have the same key. */
  sameKey?: { present: number; total: number; label: string };
}

export interface ViewSearchResult {
  matches: NodePath[];
  /** Total matches, counted up to `capped`. */
  total: number;
  capped: boolean;
}

export function pathKey(path: readonly (string | number)[]): string {
  return JSON.stringify(path);
}

/** A parsed document for the viewer: plain JSON plus the text of numbers like `98.00`. */
export class ViewDocument {
  private constructor(
    readonly root: JsonValue,
    private readonly numbers: NumberText | null,
  ) {}

  static load(text: string): { doc: ViewDocument; result: ViewLoadResult } | { doc: null; result: ViewLoadResult } {
    const parsed = parseJson(text);
    if (!parsed.ok) return { doc: null, result: { ok: false, errors: parsed.errors } };
    let doc = new ViewDocument(parsed.value, null);
    if (parsed.format === 'json' && mayHaveNumberText(text)) {
      if (text.length <= VIEW_EXACT_NUMBERS_LIMIT) {
        const exact = parseWithNumberText(text);
        if (exact.errors === 0) doc = new ViewDocument(exact.value, exact.numberText);
      } else {
        parsed.notes.push({
          code: 'inexact-numbers',
          message: 'This file is large, so decimals such as 98.00 are shown as 98. The data itself is unchanged.',
        });
      }
    }
    const summary = summarizeStructure(doc.root);
    return {
      doc,
      result: { ok: true, format: parsed.format, notes: parsed.notes, summary, expanded: initialExpanded(doc.root) },
    };
  }

  /** The visible rows of the tree for this state. */
  rows(state: ViewState, maxRows = VIEW_MAX_ROWS): ViewRowsResult {
    const toggled = new Set(state.toggled);
    const shown = state.shown ?? {};
    const isExpanded = (key: string) => (state.expandAll ? !toggled.has(key) : toggled.has(key));
    const rows: ViewRow[] = [];

    // Iterative depth-first walk; frames hold a container's remaining children.
    type Frame = { path: NodePath; value: JsonObject | JsonArray; keys: (string | number)[]; next: number; end: number; depth: number };
    const stack: Frame[] = [];

    const emit = (path: NodePath, key: string | number | null, value: JsonValue, depth: number, parent: JsonObject | JsonArray | null) => {
      const type = kindOf(value);
      const row: ViewRow & { kind: 'node' } = { kind: 'node', path, key, depth, type };
      if (type === 'array' || type === 'object') {
        const container = value as JsonObject | JsonArray;
        const keys = Array.isArray(container) ? null : Object.keys(container);
        row.size = keys ? keys.length : (container as JsonArray).length;
        const pk = pathKey(path);
        row.expanded = row.size > 0 && isExpanded(pk);
        if (!row.expanded && keys) row.hint = objectHint(container as JsonObject);
        rows.push(row);
        if (row.expanded) {
          const page = Array.isArray(container) ? VIEW_PAGE.array : VIEW_PAGE.object;
          let end = Math.min(row.size, Math.max(page, shown[pk] ?? 0));
          const reveal = state.reveal;
          if (reveal && reveal.length > path.length && path.every((s, i) => s === reveal[i])) {
            const child = reveal[path.length]!;
            const index = typeof child === 'number' ? child : (keys?.indexOf(child) ?? -1);
            if (index >= end) end = Math.min(row.size, index + 1);
          }
          stack.push({ path, value: container, keys: keys ?? [], next: 0, end, depth: depth + 1 });
        }
      } else {
        row.text = this.primitiveText(value, parent, key);
        if (type === 'string' && this.isBigInteger(parent, key)) row.type = 'number';
        rows.push(row);
      }
    };

    emit([], null, this.root, 0, null);
    while (stack.length > 0 && rows.length < maxRows) {
      const frame = stack[stack.length - 1]!;
      const total = Array.isArray(frame.value) ? frame.value.length : frame.keys.length;
      if (frame.next >= frame.end) {
        stack.pop();
        if (frame.end < total) {
          const page = Array.isArray(frame.value) ? VIEW_PAGE.array : VIEW_PAGE.object;
          const next = Math.min(total, frame.end + page);
          rows.push({
            kind: 'more',
            path: frame.path,
            depth: frame.depth,
            remaining: total - frame.end,
            next,
            step: next - frame.end,
            unit: Array.isArray(frame.value) ? 'items' : 'keys',
          });
        }
        continue;
      }
      const i = frame.next++;
      if (Array.isArray(frame.value)) {
        emit([...frame.path, i], i, frame.value[i]!, frame.depth, frame.value);
      } else {
        const key = frame.keys[i] as string;
        emit([...frame.path, key], key, frame.value[key]!, frame.depth, frame.value);
      }
    }
    return { rows, truncated: stack.length > 0 };
  }

  node(path: NodePath): ViewNodeInfo | null {
    const value = getAt(this.root, path);
    if (value === undefined) return null;
    const type = kindOf(value);
    const info: ViewNodeInfo = { path, type, display: '', displayTruncated: false, depth: path.length };
    if (type === 'array') {
      const n = (value as JsonArray).length;
      info.length = n;
      info.display = `[${n.toLocaleString('en-US')} ${n === 1 ? 'item' : 'items'}]`;
    } else if (type === 'object') {
      const n = Object.keys(value as JsonObject).length;
      info.length = n;
      info.display = `{${n.toLocaleString('en-US')} ${n === 1 ? 'key' : 'keys'}}`;
    } else {
      const { parent, key } = this.parentOf(path);
      const text = this.primitiveText(value, parent, key, false);
      info.displayTruncated = text.length > VALUE_LIMIT;
      info.display = info.displayTruncated ? text.slice(0, VALUE_LIMIT) : text;
      if (type === 'string') info.length = [...(value as string)].length;
      if (type === 'string' && this.isBigInteger(parent, key)) info.type = 'number';
    }
    info.sameKey = sameKeyStats(this.root, path);
    return info;
  }

  /** Text to copy: a string's content, any other value as JSON (numbers exactly as written). */
  valueText(path: NodePath): string | null {
    const value = getAt(this.root, path);
    if (value === undefined) return null;
    if (typeof value === 'string') return value;
    if (value === null || typeof value !== 'object') {
      const { parent, key } = this.parentOf(path);
      return this.primitiveText(value, parent, key, false);
    }
    return this.stringify(value);
  }

  search(query: string, limit = 1000): ViewSearchResult {
    const q = query.trim().toLowerCase();
    const result: ViewSearchResult = { matches: [], total: 0, capped: false };
    if (!q) return result;
    const hit = (path: NodePath) => {
      result.total++;
      if (result.matches.length < limit) result.matches.push(path);
      if (result.total >= SEARCH_COUNT_LIMIT) result.capped = true;
    };
    // Depth-first in display order, so match 1 is the first one in the tree.
    const stack: { path: NodePath; value: JsonValue; parent: JsonObject | JsonArray | null }[] = [
      { path: [], value: this.root, parent: null },
    ];
    while (stack.length > 0 && !result.capped) {
      const { path, value, parent } = stack.pop()!;
      const key = path.length ? path[path.length - 1]! : null;
      const keyHit = typeof key === 'string' && key.toLowerCase().includes(q);
      if (value !== null && typeof value === 'object') {
        if (keyHit) hit(path);
        if (Array.isArray(value)) {
          for (let i = value.length - 1; i >= 0; i--) stack.push({ path: [...path, i], value: value[i]!, parent: value });
        } else {
          const keys = Object.keys(value);
          for (let i = keys.length - 1; i >= 0; i--) {
            stack.push({ path: [...path, keys[i]!], value: value[keys[i]!]!, parent: value });
          }
        }
      } else if (keyHit || this.primitiveText(value, parent, key, false).toLowerCase().includes(q)) {
        hit(path);
      }
    }
    return result;
  }

  /**
   * The table for the array at or above `path` (or the main table): what the
   * JSON to Excel converter would produce with default settings.
   */
  table(path: NodePath | null, maxRows = 100): { workbook: WorkbookData; tablePath: string[] | null } {
    const tablePath = path ? arrayKeyPath(this.root, path) : null;
    const analysis = analyzeJson(this.root, { tablePath });
    const config = { options: { tablePath: analysis.table.path } };
    const plan = buildPlan(this.root, config, analysis);
    const workbook = materialize(this.root, plan, { maxRowsPerSheet: maxRows, target: 'xlsx' });
    return { workbook, tablePath: analysis.table.path };
  }

  private parentOf(path: NodePath): { parent: JsonObject | JsonArray | null; key: string | number | null } {
    if (path.length === 0) return { parent: null, key: null };
    const parent = getAt(this.root, path.slice(0, -1));
    return { parent: parent !== null && typeof parent === 'object' ? parent : null, key: path[path.length - 1]! };
  }

  private rawNumber(parent: JsonObject | JsonArray | null, key: string | number | null): string | undefined {
    if (!this.numbers) return undefined;
    if (parent === null) return this.numbers.root;
    return this.numbers.inside.get(parent)?.get(key as string | number);
  }

  private isBigInteger(parent: JsonObject | JsonArray | null, key: string | number | null): boolean {
    return this.rawNumber(parent, key) !== undefined;
  }

  private primitiveText(
    value: JsonValue,
    parent: JsonObject | JsonArray | null,
    key: string | number | null,
    preview = true,
  ): string {
    if (typeof value === 'number' || typeof value === 'string') {
      const raw = this.rawNumber(parent, key);
      if (raw !== undefined) return raw;
    }
    if (typeof value === 'string') {
      const text = JSON.stringify(preview && value.length > TEXT_PREVIEW ? value.slice(0, TEXT_PREVIEW) : value);
      return preview && value.length > TEXT_PREVIEW ? `${text.slice(0, -1)}…"` : text;
    }
    return String(value);
  }

  private stringify(value: JsonValue, indent = '  ', level = ''): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    const inner = level + indent;
    if (Array.isArray(value)) {
      if (value.length === 0) return '[]';
      const raws = this.numbers?.inside.get(value);
      const parts = value.map((v, i) => inner + (raws?.get(i) ?? this.stringify(v, indent, inner)));
      return `[\n${parts.join(',\n')}\n${level}]`;
    }
    const keys = Object.keys(value);
    if (keys.length === 0) return '{}';
    const raws = this.numbers?.inside.get(value);
    const parts = keys.map((k) => `${inner}${JSON.stringify(k)}: ${raws?.get(k) ?? this.stringify(value[k]!, indent, inner)}`);
    return `{\n${parts.join(',\n')}\n${level}}`;
  }
}

/** Cheap check for number text JavaScript would print differently (98.00, 1e3, big integers). */
function mayHaveNumberText(text: string): boolean {
  return /\d\.\d*0(?!\d)|\d[eE][+-]?\d|\d{16,}|-0(?![.\deE])/.test(text);
}

/**
 * Opens what a person most likely wants to see: the root, the main array,
 * and its first item with its nested objects (arrays inside stay closed).
 */
function initialExpanded(root: JsonValue): string[] {
  const out = [pathKey([])];
  let arrayPath: NodePath | null = null;
  if (Array.isArray(root)) arrayPath = [];
  else if (isJsonObject(root)) {
    let best = 0;
    for (const [k, v] of Object.entries(root)) {
      if (Array.isArray(v) && v.length > best) {
        best = v.length;
        arrayPath = [k];
      }
    }
    // A small object without arrays: open its nested objects one level.
    if (!arrayPath) {
      for (const [k, v] of Object.entries(root)) if (isJsonObject(v)) out.push(pathKey([k]));
      return out;
    }
  }
  if (!arrayPath) return out;
  if (arrayPath.length) out.push(pathKey(arrayPath));
  const first = getAt(root, [...arrayPath, 0]);
  if (first === undefined || first === null || typeof first !== 'object') return out;
  const queue: [NodePath, JsonValue][] = [[[...arrayPath, 0], first]];
  while (queue.length > 0 && out.length < 50) {
    const [path, value] = queue.shift()!;
    out.push(pathKey(path));
    if (isJsonObject(value)) {
      for (const [k, v] of Object.entries(value)) if (isJsonObject(v)) queue.push([[...path, k], v]);
    }
  }
  return out;
}

const ID_KEY = /^(id|_id|uuid|key|code|sku|slug)$|Id$|_id$/;
const NAME_KEY = /name|title|label|subject|email/i;

/** "ORD-1043 · Daniel Okafor": an id-like and a name-like value, searched two levels deep. */
function objectHint(object: JsonObject): string | undefined {
  let id: string | undefined;
  let name: string | undefined;
  const queue: [JsonObject, number][] = [[object, 0]];
  while (queue.length > 0 && (!id || !name)) {
    const [obj, depth] = queue.shift()!;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string' || typeof v === 'number') {
        if (!id && depth === 0 && ID_KEY.test(k)) id = String(v);
        else if (!name && typeof v === 'string' && NAME_KEY.test(k)) name = v;
      } else if (isJsonObject(v) && depth < 1) queue.push([v, depth + 1]);
    }
  }
  const parts = [id, name].filter((p): p is string => !!p).map((p) => (p.length > 40 ? `${p.slice(0, 40)}…` : p));
  return parts.length ? parts.join(' · ') : undefined;
}

/** "Same key in 120 of 120 orders": the node's path checked in every item of the nearest array. */
function sameKeyStats(root: JsonValue, path: NodePath): ViewNodeInfo['sameKey'] {
  let i = -1;
  for (let j = path.length - 1; j >= 0; j--) {
    if (typeof path[j] === 'number') {
      i = j;
      break;
    }
  }
  if (i === -1 || i === path.length - 1) return undefined;
  const array = getAt(root, path.slice(0, i));
  if (!Array.isArray(array) || array.length < 2) return undefined;
  const rest = path.slice(i + 1);
  let present = 0;
  for (const item of array) if (getAt(item, rest) !== undefined) present++;
  const owner = i > 0 ? path[i - 1] : undefined;
  return { present, total: array.length, label: typeof owner === 'string' ? owner : 'items' };
}

/** Object keys of the array at or above `path`, if no array index lies on the way. */
function arrayKeyPath(root: JsonValue, path: NodePath): string[] | null {
  let best: string[] | null = null;
  let value: JsonValue | undefined = root;
  const keys: string[] = [];
  if (Array.isArray(value)) best = [];
  for (const segment of path) {
    if (typeof segment === 'number' || value === undefined) break;
    value = isJsonObject(value) && Object.hasOwn(value, segment) ? value[segment] : undefined;
    keys.push(segment);
    if (Array.isArray(value)) best = [...keys];
  }
  return best && best.length ? best : null;
}
