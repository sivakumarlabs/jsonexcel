import { toJsonPath } from '../path';
import { isJsonObject, kindOf, type JsonValue } from '../types';
import { matchKey, type DiffKind, type DiffOptions } from './diff';

/** One side of an aligned row: a line of the formatted document, with the part that changed. */
export interface AlignedSide {
  text: string;
  /** Start and end (exclusive) of the changed part of `text`, on changed lines. */
  mark?: [number, number];
}

/** A row of the side-by-side view; a missing side is a gap that keeps both sides aligned. */
export interface AlignedRow {
  kind: 'same' | DiffKind;
  left?: AlignedSide;
  right?: AlignedSide;
  /** 1-based line numbers in each formatted document. */
  leftNo?: number;
  rightNo?: number;
}

export interface AlignedView {
  rows: AlignedRow[];
  /** Row index where each listed difference starts, by `diffAnchor()`. */
  anchors: Record<string, number>;
  /** True when the view stopped at the row limit. */
  truncated: boolean;
}

/** The anchor of a JSON difference: its kind and JSONPath. */
export function diffAnchor(kind: DiffKind, jsonPath: string): string {
  return `${kind}|${jsonPath}`;
}

/** Marks the differing middle of two strings: [start, endInA, endInB], ignoring a shared start and end. */
export function changedSpan(a: string, b: string): [number, number, number] {
  let p = 0;
  const max = Math.min(a.length, b.length);
  while (p < max && a[p] === b[p]) p++;
  let s = 0;
  while (s < max - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  // A change that is only an insertion or deletion still marks something on both sides.
  if (p + s >= a.length || p + s >= b.length) return [0, a.length, b.length];
  return [p, a.length - s, b.length - s];
}

/** Collects rows up to a limit and numbers each side's lines. */
export class RowSink {
  readonly rows: AlignedRow[] = [];
  readonly anchors: Record<string, number> = {};
  truncated = false;
  private leftNo = 0;
  private rightNo = 0;

  constructor(private readonly limit: number) {}

  get full(): boolean {
    return this.rows.length >= this.limit;
  }

  push(kind: AlignedRow['kind'], left?: AlignedSide, right?: AlignedSide): void {
    if (this.full) {
      this.truncated = true;
      return;
    }
    const row: AlignedRow = { kind };
    if (left) {
      row.left = left;
      row.leftNo = ++this.leftNo;
    }
    if (right) {
      row.right = right;
      row.rightNo = ++this.rightNo;
    }
    this.rows.push(row);
  }

  /** Two blocks of lines side by side, padded with gaps so the next row lines up again. */
  pushBlock(kind: AlignedRow['kind'], left: string[], right: string[]): void {
    const n = Math.max(left.length, right.length);
    for (let i = 0; i < n; i++) {
      const l = left[i];
      const r = right[i];
      this.push(kind, l === undefined ? undefined : { text: l }, r === undefined ? undefined : { text: r });
    }
  }

  /** One changed line on each side, with the differing part of the value marked. */
  pushChanged(prefixL: string, valueL: string, suffixL: string, prefixR: string, valueR: string, suffixR: string): void {
    const [start, endL, endR] = changedSpan(valueL, valueR);
    this.push(
      'changed',
      { text: prefixL + valueL + suffixL, mark: [prefixL.length + start, prefixL.length + endL] },
      { text: prefixR + valueR + suffixR, mark: [prefixR.length + start, prefixR.length + endR] },
    );
  }

  anchor(key: string): void {
    if (!(key in this.anchors) && !this.full) this.anchors[key] = this.rows.length;
  }

  view(): AlignedView {
    return { rows: this.rows, anchors: this.anchors, truncated: this.truncated };
  }
}

export const ALIGN_LIMIT = 20_000;
const UNIT = '  ';

/** A value written out as indented JSON lines; the first line starts with `prefix`, the last ends with `suffix`. */
function lines(v: JsonValue, depth: number, prefix: string, suffix: string): string[] {
  const ind = UNIT.repeat(depth);
  const out = JSON.stringify(v, null, 2).split('\n');
  return out.map((l, i) => (i === 0 ? ind + prefix + l : ind + l) + (i === out.length - 1 ? suffix : ''));
}

type Path = (string | number)[];
type Task = () => void;

/**
 * The side-by-side view of two JSON values: both written as indented JSON,
 * walked with the same matching as `diffValues` (keys by name, list items by
 * an id-like key or by position), so every listed difference has its rows.
 */
export function alignJson(left: JsonValue, right: JsonValue, options: DiffOptions = {}, limit = ALIGN_LIMIT): AlignedView {
  const sink = new RowSink(limit);
  const same = (a: JsonValue, b: JsonValue) => (options.ignoreCase && typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);
  const isContainer = (v: JsonValue) => v !== null && typeof v === 'object';

  // Tasks run in order; one that opens a container pushes its children's tasks (reversed) on top.
  const stack: Task[] = [];
  const later = (tasks: Task[]) => {
    for (let i = tasks.length - 1; i >= 0; i--) stack.push(tasks[i]!);
  };

  const removed = (v: JsonValue, depth: number, prefix: string, comma: string, path: Path) => () => {
    sink.anchor(diffAnchor('removed', toJsonPath(path)));
    sink.pushBlock('removed', lines(v, depth, prefix, comma), []);
  };
  const added = (v: JsonValue, depth: number, prefix: string, comma: string, path: Path) => () => {
    sink.anchor(diffAnchor('added', toJsonPath(path)));
    sink.pushBlock('added', [], lines(v, depth, prefix, comma));
  };

  const pair =
    (a: JsonValue, b: JsonValue, depth: number, keyL: string, keyR: string, commaL: string, commaR: string, path: Path, rightPath: Path): Task =>
    () => {
      const ind = UNIT.repeat(depth);
      const bothObjects = isJsonObject(a) && isJsonObject(b);
      const bothArrays = Array.isArray(a) && Array.isArray(b);
      if (bothObjects || bothArrays) {
        const [open, close] = bothArrays ? ['[', ']'] : ['{', '}'];
        const children: Task[] = [];
        if (bothObjects) {
          const ka = Object.keys(a);
          const kb = Object.keys(b);
          let li = 0;
          let ri = 0;
          for (const k of ka) {
            const key = `${JSON.stringify(k)}: `;
            const cl = ++li < ka.length ? ',' : '';
            if (k in b) {
              const cr = ++ri < kb.length ? ',' : '';
              children.push(pair(a[k]!, b[k]!, depth + 1, key, key, cl, cr, [...path, k], [...rightPath, k]));
            } else children.push(removed(a[k]!, depth + 1, key, cl, [...path, k]));
          }
          // Right-only keys after the shared ones; their commas follow the right side's order.
          const shared = ri;
          let rest = 0;
          for (const k of kb) {
            if (k in a) continue;
            const cr = shared + ++rest < kb.length ? ',' : '';
            children.push(added(b[k]!, depth + 1, `${JSON.stringify(k)}: `, cr, [...rightPath, k]));
          }
        } else {
          const la = a as JsonValue[];
          const lb = b as JsonValue[];
          const key = (options.arrays ?? 'auto') === 'auto' ? matchKey(la, lb) : null;
          const pairs: { i?: number; j?: number }[] = [];
          if (key) {
            const rightIndex = new Map<JsonValue, number>();
            lb.forEach((item, j) => rightIndex.set((item as Record<string, JsonValue>)[key]!, j));
            const matched = new Set<number>();
            la.forEach((item, i) => {
              const j = rightIndex.get((item as Record<string, JsonValue>)[key]!);
              if (j === undefined) pairs.push({ i });
              else {
                matched.add(j);
                pairs.push({ i, j });
              }
            });
            lb.forEach((_, j) => {
              if (!matched.has(j)) pairs.push({ j });
            });
          } else {
            for (let n = 0; n < Math.max(la.length, lb.length); n++) pairs.push({ ...(n < la.length ? { i: n } : {}), ...(n < lb.length ? { j: n } : {}) });
          }
          // Commas follow each side's own count of items shown so far.
          let li = 0;
          let ri = 0;
          for (const { i, j } of pairs) {
            const cl = i !== undefined ? (++li < la.length ? ',' : '') : '';
            const cr = j !== undefined ? (++ri < lb.length ? ',' : '') : '';
            if (i !== undefined && j !== undefined) children.push(pair(la[i]!, lb[j]!, depth + 1, '', '', cl, cr, [...path, i], [...rightPath, j]));
            else if (i !== undefined) children.push(removed(la[i]!, depth + 1, '', cl, [...path, i]));
            else children.push(added(lb[j!]!, depth + 1, '', cr, [...rightPath, j!]));
          }
        }
        const emptyA = bothArrays ? (a as JsonValue[]).length === 0 : Object.keys(a as object).length === 0;
        const emptyB = bothArrays ? (b as JsonValue[]).length === 0 : Object.keys(b as object).length === 0;
        if (emptyA && emptyB) {
          sink.push('same', { text: `${ind}${keyL}${open}${close}${commaL}` }, { text: `${ind}${keyR}${open}${close}${commaR}` });
          return;
        }
        sink.push('same', { text: `${ind}${keyL}${open}` }, { text: `${ind}${keyR}${open}` });
        later([...children, () => sink.push('same', { text: `${ind}${close}${commaL}` }, { text: `${ind}${close}${commaR}` })]);
        return;
      }
      if (!isContainer(a) && !isContainer(b) && kindOf(a) === kindOf(b) && same(a, b)) {
        sink.push('same', { text: `${ind}${keyL}${JSON.stringify(a)}${commaL}` }, { text: `${ind}${keyR}${JSON.stringify(b)}${commaR}` });
        return;
      }
      sink.anchor(diffAnchor('changed', toJsonPath(path)));
      if (!isContainer(a) && !isContainer(b)) {
        sink.pushChanged(ind + keyL, JSON.stringify(a), commaL, ind + keyR, JSON.stringify(b), commaR);
      } else {
        // An object, list or value replaced by another kind: both blocks, side by side.
        sink.pushBlock('changed', lines(a, depth, keyL, commaL), lines(b, depth, keyR, commaR));
      }
    };

  stack.push(pair(left, right, 0, '', '', '', '', [], []));
  while (stack.length && !sink.full) stack.pop()!();
  if (stack.length) sink.truncated = true;
  return sink.view();
}
