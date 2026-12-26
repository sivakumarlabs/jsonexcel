import { findNodeAtLocation, parseTree, type Node } from 'jsonc-parser';
import type { JsonSyntaxError } from '../parse/explain';
import { LineIndex } from '../parse/line-index';
import { parseJson } from '../parse/parse';
import { toJsonPath } from '../path';
import { isJsonObject, kindOf, type JsonValue } from '../types';
import { alignJson, type AlignedView } from './align';

export type DiffKind = 'added' | 'removed' | 'changed';

export interface DiffChange {
  kind: DiffKind;
  /** Keys and indexes; indexes are those of the side the change is on. */
  path: (string | number)[];
  /** For a change inside arrays matched by key: the path on the right, when its indexes differ. */
  rightPath?: (string | number)[];
  /** JSONPath of the change, for display. */
  jsonPath: string;
  /** Short JSON text of the old and new values. */
  before?: string;
  after?: string;
  /** 1-based lines in the left and right documents, when known. */
  leftLine?: number;
  rightLine?: number;
}

export interface DiffOptions {
  /** Match array items by position ("index") or, when every item has a unique id-like key, by that key ("auto", default). */
  arrays?: 'index' | 'auto';
  /** Compare strings ignoring upper and lower case. Default false. */
  ignoreCase?: boolean;
  /** Stop after this many changes. Default 5000. */
  limit?: number;
  /** Also build the side-by-side view of both documents. Default false. */
  aligned?: boolean;
}

export type DiffResult =
  | {
      ok: true;
      equal: boolean;
      changes: DiffChange[];
      counts: Record<DiffKind, number>;
      truncated: boolean;
      /** Arrays matched by a key, e.g. { "$.orders": "id" }. */
      matchedBy: Record<string, string>;
      /** With `aligned`: both documents formatted and lined up, differences highlighted. */
      view?: AlignedView;
    }
  | { ok: false; side: 'left' | 'right'; errors: JsonSyntaxError[] };

const PREVIEW = 160;
const KEY_CANDIDATES = ['id', '_id', 'uuid', 'guid', 'key', 'code', 'sku', 'slug', 'name'];

function preview(v: JsonValue | undefined): string | undefined {
  if (v === undefined) return undefined;
  const s = JSON.stringify(v);
  return s.length > PREVIEW ? `${s.slice(0, PREVIEW - 1)}…` : s;
}

/** A key whose value is a unique string or number in every item of both arrays. */
export function matchKey(a: JsonValue[], b: JsonValue[]): string | null {
  if (a.length === 0 || b.length === 0) return null;
  if (!a.every(isJsonObject) || !b.every(isJsonObject)) return null;
  for (const key of KEY_CANDIDATES) {
    const ok = (list: JsonValue[]) => {
      const seen = new Set<string | number>();
      for (const item of list) {
        const v = (item as Record<string, JsonValue>)[key];
        if (typeof v !== 'string' && typeof v !== 'number') return false;
        if (seen.has(v)) return false;
        seen.add(v);
      }
      return true;
    };
    if (ok(a) && ok(b)) return key;
  }
  return null;
}

/** Compares two JSON values and lists what was added, removed or changed. */
export function diffValues(left: JsonValue, right: JsonValue, options: DiffOptions = {}): Omit<Extract<DiffResult, { ok: true }>, 'ok'> {
  const limit = options.limit ?? 5000;
  const changes: DiffChange[] = [];
  const counts: Record<DiffKind, number> = { added: 0, removed: 0, changed: 0 };
  const matchedBy: Record<string, string> = {};
  let truncated = false;

  const add = (kind: DiffKind, path: (string | number)[], before?: JsonValue, after?: JsonValue, rightPath?: (string | number)[]) => {
    counts[kind]++;
    if (changes.length >= limit) {
      truncated = true;
      return;
    }
    const moved = rightPath && rightPath.some((seg, i) => seg !== path[i]);
    changes.push({ kind, path, ...(moved ? { rightPath } : {}), jsonPath: toJsonPath(path), ...(before !== undefined ? { before: preview(before) } : {}), ...(after !== undefined ? { after: preview(after) } : {}) });
  };

  const same = (a: JsonValue, b: JsonValue) => (options.ignoreCase && typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);

  // An explicit stack keeps very deep documents from overflowing.
  const stack: { a: JsonValue; b: JsonValue; path: (string | number)[]; rightPath: (string | number)[] }[] = [{ a: left, b: right, path: [], rightPath: [] }];
  while (stack.length) {
    const { a, b, path, rightPath } = stack.pop()!;
    if (isJsonObject(a) && isJsonObject(b)) {
      const items: typeof stack = [];
      for (const k of Object.keys(a)) {
        if (!(k in b)) add('removed', [...path, k], a[k]);
        else items.push({ a: a[k]!, b: b[k]!, path: [...path, k], rightPath: [...rightPath, k] });
      }
      for (const k of Object.keys(b)) if (!(k in a)) add('added', [...rightPath, k], undefined, b[k]);
      stack.push(...items.reverse());
    } else if (Array.isArray(a) && Array.isArray(b)) {
      const key = (options.arrays ?? 'auto') === 'auto' ? matchKey(a, b) : null;
      const items: typeof stack = [];
      if (key) {
        matchedBy[toJsonPath(path)] = key;
        const rightIndex = new Map<JsonValue, number>();
        b.forEach((item, i) => rightIndex.set((item as Record<string, JsonValue>)[key]!, i));
        const matched = new Set<number>();
        a.forEach((item, i) => {
          const j = rightIndex.get((item as Record<string, JsonValue>)[key]!);
          if (j === undefined) add('removed', [...path, i], item);
          else {
            matched.add(j);
            items.push({ a: item, b: b[j]!, path: [...path, i], rightPath: [...rightPath, j] });
          }
        });
        b.forEach((item, j) => {
          if (!matched.has(j)) add('added', [...rightPath, j], undefined, item);
        });
      } else {
        const n = Math.min(a.length, b.length);
        for (let i = 0; i < n; i++) items.push({ a: a[i]!, b: b[i]!, path: [...path, i], rightPath: [...rightPath, i] });
        for (let i = n; i < a.length; i++) add('removed', [...path, i], a[i]);
        for (let i = n; i < b.length; i++) add('added', [...rightPath, i], undefined, b[i]);
      }
      stack.push(...items.reverse());
    } else if (kindOf(a) !== kindOf(b) || !same(a, b)) {
      add('changed', path, a, b, rightPath);
    }
  }
  return { equal: counts.added + counts.removed + counts.changed === 0, changes, counts, truncated, matchedBy };
}

/** Compares two JSON texts; each change carries the line it is on in each text. */
export function diffJson(leftText: string, rightText: string, options: DiffOptions = {}): DiffResult {
  const l = parseJson(leftText, { allowJsonLines: false });
  if (!l.ok) return { ok: false, side: 'left', errors: l.errors };
  const r = parseJson(rightText, { allowJsonLines: false });
  if (!r.ok) return { ok: false, side: 'right', errors: r.errors };
  const result = diffValues(l.value, r.value, options);

  const locate = (text: string) => {
    const shift = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    const tree = parseTree(shift ? text.slice(1) : text);
    const lines = new LineIndex(text);
    return (path: (string | number)[]): number | undefined => {
      if (!tree) return undefined;
      let node: Node | undefined = findNodeAtLocation(tree, path);
      // For a removed or added member, point at its parent's property when the node itself is missing.
      for (let p = path; !node && p.length > 0; ) {
        p = p.slice(0, -1);
        node = findNodeAtLocation(tree, p);
      }
      const at = node?.parent?.type === 'property' ? node.parent.offset : node?.offset;
      return at === undefined ? undefined : lines.position(at + shift).line;
    };
  };
  const leftLine = locate(leftText);
  const rightLine = locate(rightText);
  for (const c of result.changes) {
    if (c.kind !== 'added') c.leftLine = leftLine(c.path);
    if (c.kind !== 'removed') c.rightLine = rightLine(c.rightPath ?? c.path);
  }
  return { ok: true, ...result, ...(options.aligned ? { view: alignJson(l.value, r.value, options) } : {}) };
}
