import { isJsonObject, type JsonObject, type JsonValue } from '../types';

export interface FlattenOptions {
  /** Joins keys. Default ".". */
  separator?: string;
  /** Array indexes as keys ("items.0.sku"), in brackets ("items[0].sku"), or arrays kept whole. Default "index". */
  arrays?: 'index' | 'bracket' | 'keep';
  /**
   * A top-level array is flattened item by item ("each", default when the
   * root is an array of objects) or as one document ("whole").
   */
  root?: 'auto' | 'each' | 'whole';
}

export interface FlattenResult {
  value: JsonValue;
  /** Keys in the widest flattened object. */
  keys: number;
}

/** Turns nested objects into one level of "a.b.c" keys. */
export function flattenJson(value: JsonValue, options: FlattenOptions = {}): FlattenResult {
  const sep = options.separator ?? '.';
  const arrays = options.arrays ?? 'index';
  const each = options.root === 'each' || ((options.root ?? 'auto') === 'auto' && Array.isArray(value) && value.length > 0 && value.every(isJsonObject));

  const flattenOne = (root: JsonValue): JsonValue => {
    if (!isJsonObject(root) && !Array.isArray(root)) return root;
    const out: JsonObject = {};
    const walk = (v: JsonValue, prefix: string) => {
      if (isJsonObject(v)) {
        const keys = Object.keys(v);
        if (keys.length === 0 && prefix) out[prefix] = {};
        for (const k of keys) walk(v[k]!, prefix ? `${prefix}${sep}${k}` : k);
      } else if (Array.isArray(v) && arrays !== 'keep') {
        if (v.length === 0 && prefix) out[prefix] = [];
        v.forEach((item, i) => walk(item, arrays === 'bracket' ? `${prefix}[${i}]` : prefix ? `${prefix}${sep}${i}` : String(i)));
      } else {
        out[prefix] = v;
      }
    };
    walk(root, '');
    return out;
  };

  if (each && Array.isArray(value)) {
    const rows = value.map(flattenOne);
    return { value: rows, keys: rows.reduce<number>((m, r) => Math.max(m, isJsonObject(r) ? Object.keys(r).length : 0), 0) };
  }
  const flat = flattenOne(value);
  return { value: flat, keys: isJsonObject(flat) ? Object.keys(flat).length : 0 };
}

export interface UnflattenResult {
  value: JsonValue;
  /** Keys that clashed with a value already set (e.g. "a": 1 and "a.b": 2) and were kept as written. */
  conflicts: string[];
}

/** Rebuilds nesting from "a.b.c" (and "a[0].b") keys. Numeric parts become arrays when they are 0, 1, 2… */
export function unflattenJson(value: JsonValue, options: Pick<FlattenOptions, 'separator'> = {}): UnflattenResult {
  const sep = options.separator ?? '.';
  const conflicts: string[] = [];

  const one = (obj: JsonValue): JsonValue => {
    if (!isJsonObject(obj)) return obj;
    const root: JsonObject = {};
    for (const [key, v] of Object.entries(obj)) {
      const parts = splitKey(key, sep);
      let node: JsonObject = root;
      let ok = true;
      for (let i = 0; i < parts.length - 1; i++) {
        const p = parts[i]!;
        const next = node[p];
        if (next === undefined) {
          const created: JsonObject = {};
          node[p] = created;
          node = created;
        } else if (isJsonObject(next)) {
          node = next;
        } else {
          ok = false;
          break;
        }
      }
      const last = parts[parts.length - 1]!;
      if (!ok || (node[last] !== undefined && isJsonObject(node[last]) !== isJsonObject(v))) {
        conflicts.push(key);
        root[key] = v;
        continue;
      }
      node[last] = isJsonObject(v) && isJsonObject(node[last]) ? { ...(node[last] as JsonObject), ...v } : v;
    }
    return toArrays(root);
  };

  if (Array.isArray(value)) return { value: value.map(one), conflicts: [...new Set(conflicts)] };
  return { value: one(value), conflicts: [...new Set(conflicts)] };
}

function splitKey(key: string, sep: string): string[] {
  const parts: string[] = [];
  for (const segment of sep ? key.split(sep) : [key]) {
    // "items[0][1]" → items, 0, 1
    const m = /^([^[\]]*)((?:\[\d+\])+)$/.exec(segment);
    if (m) {
      if (m[1]) parts.push(m[1]);
      for (const idx of m[2]!.matchAll(/\[(\d+)\]/g)) parts.push(idx[1]!);
    } else parts.push(segment);
  }
  return parts;
}

/** Objects whose keys are exactly "0".."n-1" become arrays, from the leaves up. */
function toArrays(v: JsonValue): JsonValue {
  if (!isJsonObject(v)) return v;
  const keys = Object.keys(v);
  for (const k of keys) v[k] = toArrays(v[k]!);
  if (keys.length > 0 && keys.every((k, i) => k === String(i))) return keys.map((k) => v[k]!);
  return v;
}
