import { findTableCandidates, pickDefaultTable } from '../analyze/candidates';
import { getAt, toJsonPath } from '../path';
import { isJsonObject, type JsonObject, type JsonValue } from '../types';

export type FilterOp =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'not-contains'
  | 'starts'
  | 'ends'
  | 'regex'
  | 'exists'
  | 'missing'
  | 'empty'
  | 'not-empty';

export interface FilterCondition {
  /** Field in each row, as a dot path: "customer.city" (array indexes as numbers: "tags.0"). */
  field: string;
  op: FilterOp;
  /** Compared as a number when both sides are numbers, otherwise as text. Ignored by exists/missing/empty. */
  value?: string;
}

export interface FilterOptions {
  conditions: FilterCondition[];
  /** Keep rows matching every condition ("all", default) or at least one ("any"). */
  match?: 'all' | 'any';
  ignoreCase?: boolean;
  /** Only keep these fields in each row (dot paths). Empty keeps everything. */
  fields?: string[];
  /** The array to filter, as keys from the root; null picks the main list automatically. */
  arrayPath?: string[] | null;
}

export type FilterResult =
  | {
      ok: true;
      rows: JsonValue[];
      total: number;
      kept: number;
      /** Where the array was found, e.g. "$.orders". */
      arrayPath: string;
      /** The same filter as a JSONPath expression, when one can express it. */
      jsonPath: string | null;
      /** Field paths seen in the rows, for the field pickers. */
      fields: string[];
    }
  | { ok: false; message: string };

const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const MAX_FIELDS = 500;

function at(row: JsonValue, field: string): JsonValue | undefined {
  let cur: JsonValue | undefined = row;
  for (const part of field.split('.')) {
    if (cur === undefined || cur === null) return undefined;
    if (Array.isArray(cur)) cur = /^\d+$/.test(part) ? cur[Number(part)] : undefined;
    else if (isJsonObject(cur)) cur = Object.prototype.hasOwnProperty.call(cur, part) ? cur[part] : undefined;
    else return undefined;
  }
  return cur;
}

function text(v: JsonValue): string {
  return typeof v === 'string' ? v : JSON.stringify(v);
}

function test(c: FilterCondition, row: JsonValue, ignoreCase: boolean, regex: RegExp | null): boolean {
  const v = at(row, c.field);
  switch (c.op) {
    case 'exists':
      return v !== undefined;
    case 'missing':
      return v === undefined;
    case 'empty':
      return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0) || (isJsonObject(v) && Object.keys(v).length === 0);
    case 'not-empty':
      return !test({ ...c, op: 'empty' }, row, ignoreCase, regex);
  }
  if (v === undefined) return c.op === 'ne' || c.op === 'not-contains';
  const want = c.value ?? '';
  const fold = (s: string) => (ignoreCase ? s.toLowerCase() : s);
  const numeric = typeof v === 'number' && NUMBER.test(want.trim());
  const left = numeric ? (v as number) : fold(text(v));
  const right = numeric ? Number(want) : fold(want);
  switch (c.op) {
    case 'eq':
      return v === null ? want === 'null' || want === '' : typeof v === 'boolean' ? String(v) === want.trim().toLowerCase() : left === right;
    case 'ne':
      return !test({ ...c, op: 'eq' }, row, ignoreCase, regex);
    case 'gt':
      return v !== null && left > right;
    case 'gte':
      return v !== null && left >= right;
    case 'lt':
      return v !== null && left < right;
    case 'lte':
      return v !== null && left <= right;
    case 'contains':
      return Array.isArray(v) ? v.some((x) => fold(text(x)) === right || fold(text(x)).includes(String(right))) : String(left).includes(String(right));
    case 'not-contains':
      return !test({ ...c, op: 'contains' }, row, ignoreCase, regex);
    case 'starts':
      return String(left).startsWith(String(right));
    case 'ends':
      return String(left).endsWith(String(right));
    case 'regex':
      return regex ? regex.test(text(v)) : false;
  }
}

function project(row: JsonValue, fields: string[]): JsonValue {
  if (!isJsonObject(row)) return row;
  const out: JsonObject = {};
  for (const f of fields) {
    const v = at(row, f);
    if (v === undefined) continue;
    const parts = f.split('.');
    let node = out;
    parts.slice(0, -1).forEach((p) => {
      if (!isJsonObject(node[p])) node[p] = {};
      node = node[p] as JsonObject;
    });
    node[parts[parts.length - 1]!] = v;
  }
  return out;
}

function jsonPathLiteral(v: string): string {
  return NUMBER.test(v.trim()) ? v.trim() : `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function fieldPath(field: string): string {
  return '@' + toJsonPath(field.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p))).slice(1);
}

/** The filter as JSONPath, for the operators JSONPath can express. */
function toJsonPathFilter(arrayPath: string[], o: FilterOptions): string | null {
  if (o.conditions.length === 0 || o.ignoreCase) return null;
  const ops: Partial<Record<FilterOp, string>> = { eq: '==', ne: '!=', gt: '>', gte: '>=', lt: '<', lte: '<=' };
  const parts: string[] = [];
  for (const c of o.conditions) {
    const f = fieldPath(c.field);
    if (ops[c.op]) parts.push(`${f} ${ops[c.op]} ${jsonPathLiteral(c.value ?? '')}`);
    else if (c.op === 'exists') parts.push(f);
    else if (c.op === 'missing') parts.push(`!${f}`);
    else if (c.op === 'regex') parts.push(`search(${f}, ${jsonPathLiteral(c.value ?? '')})`);
    else return null;
  }
  return `${toJsonPath(arrayPath)}[?${parts.join(o.match === 'any' ? ' || ' : ' && ')}]`;
}

/** Lists the field paths in rows, nested objects as dot paths (arrays not expanded). */
export function rowFields(rows: JsonValue[], limit = MAX_FIELDS): string[] {
  const seen = new Set<string>();
  const walk = (v: JsonValue, prefix: string, depth: number) => {
    if (!isJsonObject(v) || depth > 6) return;
    for (const k of Object.keys(v)) {
      if (seen.size >= limit) return;
      const p = prefix ? `${prefix}.${k}` : k;
      seen.add(p);
      walk(v[k]!, p, depth + 1);
    }
  };
  for (const r of rows.slice(0, 1000)) walk(r, '', 0);
  return [...seen];
}

/** Keeps the rows of a JSON array that match the conditions. */
export function filterJson(root: JsonValue, options: FilterOptions): FilterResult {
  let path = options.arrayPath ?? null;
  if (!path) {
    if (Array.isArray(root)) path = [];
    else {
      const pick = pickDefaultTable(findTableCandidates(root));
      path = pick.kind === 'array' ? pick.path : [];
    }
  }
  const list = getAt(root, path);
  if (!Array.isArray(list)) return { ok: false, message: 'There is no list (JSON array) to filter here. Filtering keeps or drops the items of an array.' };

  let regexes: (RegExp | null)[];
  try {
    regexes = options.conditions.map((c) => (c.op === 'regex' ? new RegExp(c.value ?? '', options.ignoreCase ? 'iu' : 'u') : null));
  } catch {
    return { ok: false, message: 'The pattern is not a valid regular expression.' };
  }
  const active = options.conditions.filter((c) => c.field.trim() !== '');
  const any = options.match === 'any';
  const ic = options.ignoreCase ?? false;
  const kept = list.filter((row) => {
    if (active.length === 0) return true;
    const results = active.map((c) => test(c, row, ic, regexes[options.conditions.indexOf(c)] ?? null));
    return any ? results.some(Boolean) : results.every(Boolean);
  });
  const fields = (options.fields ?? []).filter((f) => f.trim());
  const rows = fields.length ? kept.map((r) => project(r, fields)) : kept;
  return {
    ok: true,
    rows,
    total: list.length,
    kept: kept.length,
    arrayPath: toJsonPath(path),
    jsonPath: toJsonPathFilter(path, { ...options, conditions: active }),
    fields: rowFields(list),
  };
}

