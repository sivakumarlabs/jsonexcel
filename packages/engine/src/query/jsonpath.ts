import { isJsonObject, type JsonValue } from '../types';

/**
 * JSONPath (RFC 9535): root `$`, `.name`, `['name']`, `[0]`, `[-1]`,
 * `[start:end:step]`, `*`, `..` (descendants), unions `[a,b]` and filters
 * `[?@.price < 10 && @.tags]` with `== != < <= > >=`, `!`, parentheses and the
 * functions length(), count(), match(), search() and value(). The common
 * older form `[?(@.price < 10)]` works too. Evaluated without eval.
 */

export interface JsonPathMatch {
  path: (string | number)[];
  value: JsonValue;
}

export class JsonPathSyntaxError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message);
  }
}

type Selector =
  | { t: 'name'; name: string }
  | { t: 'wild' }
  | { t: 'index'; i: number }
  | { t: 'slice'; start: number | null; end: number | null; step: number | null }
  | { t: 'filter'; expr: Expr };

interface Segment {
  descendant: boolean;
  selectors: Selector[];
}

interface Query {
  root: '$' | '@';
  segments: Segment[];
}

type Expr =
  | { t: 'or'; a: Expr; b: Expr }
  | { t: 'and'; a: Expr; b: Expr }
  | { t: 'not'; e: Expr }
  | { t: 'cmp'; op: CmpOp; l: Operand; r: Operand }
  | { t: 'exists'; q: Query }
  | { t: 'test'; fn: FnCall };

type CmpOp = '==' | '!=' | '<' | '<=' | '>' | '>=';

type Operand = { t: 'lit'; v: JsonValue } | { t: 'query'; q: Query } | { t: 'fn'; fn: FnCall };

interface FnCall {
  name: 'length' | 'count' | 'match' | 'search' | 'value';
  args: (Operand | { t: 'nodes'; q: Query })[];
}

const NOTHING = Symbol('nothing');
type Val = JsonValue | typeof NOTHING;

const NAME_START = /[A-Za-z_\u0080-￿]/;
const NAME_CHAR = /[A-Za-z0-9_\u0080-￿-]/;
const ARITY: Record<FnCall['name'], number> = { length: 1, count: 1, value: 1, match: 2, search: 2 };

class PathParser {
  private i = 0;
  constructor(private readonly s: string) {}

  parse(): Query {
    this.ws();
    const q = this.query(true);
    this.ws();
    if (this.i < this.s.length) this.fail(`Unexpected "${this.s[this.i]}"`);
    return q;
  }

  private fail(message: string, at = this.i): never {
    throw new JsonPathSyntaxError(message, at);
  }

  private ws(): void {
    while (this.i < this.s.length && /\s/.test(this.s[this.i]!)) this.i++;
  }

  private peek(str: string): boolean {
    return this.s.startsWith(str, this.i);
  }

  private eat(str: string): boolean {
    if (this.peek(str)) {
      this.i += str.length;
      return true;
    }
    return false;
  }

  private expect(str: string): void {
    if (!this.eat(str)) this.fail(this.i >= this.s.length ? `Missing "${str}" at the end` : `Expected "${str}" but found "${this.s[this.i]}"`);
  }

  private query(top: boolean): Query {
    let root: '$' | '@';
    if (this.eat('$')) root = '$';
    else if (!top && this.eat('@')) root = '@';
    else return this.fail(top ? 'A JSONPath starts with $' : 'Expected $ or @');
    const segments: Segment[] = [];
    for (;;) {
      const save = this.i;
      this.ws();
      if (this.eat('..')) {
        if (this.eat('*')) segments.push({ descendant: true, selectors: [{ t: 'wild' }] });
        else if (this.peek('[')) segments.push({ descendant: true, selectors: this.bracket() });
        else segments.push({ descendant: true, selectors: [{ t: 'name', name: this.name() }] });
      } else if (this.eat('.')) {
        if (this.eat('*')) segments.push({ descendant: false, selectors: [{ t: 'wild' }] });
        else segments.push({ descendant: false, selectors: [{ t: 'name', name: this.name() }] });
      } else if (this.peek('[')) {
        segments.push({ descendant: false, selectors: this.bracket() });
      } else {
        this.i = save;
        break;
      }
    }
    return { root, segments };
  }

  private name(): string {
    const start = this.i;
    if (!NAME_START.test(this.s[this.i] ?? '')) {
      this.fail(this.i >= this.s.length ? 'Missing a name after "."' : `"${this.s[this.i]}" can't start a name; use ['…'] for this key`);
    }
    while (this.i < this.s.length && NAME_CHAR.test(this.s[this.i]!)) this.i++;
    return this.s.slice(start, this.i);
  }

  private bracket(): Selector[] {
    this.expect('[');
    const selectors: Selector[] = [];
    for (;;) {
      this.ws();
      selectors.push(this.selector());
      this.ws();
      if (this.eat(',')) continue;
      this.expect(']');
      return selectors;
    }
  }

  private selector(): Selector {
    const c = this.s[this.i];
    if (c === "'" || c === '"') return { t: 'name', name: this.string() };
    if (this.eat('*')) return { t: 'wild' };
    if (this.eat('?')) {
      this.ws();
      return { t: 'filter', expr: this.or() };
    }
    const start = this.int();
    this.ws();
    if (this.eat(':')) {
      this.ws();
      const end = this.int();
      this.ws();
      let step: number | null = null;
      if (this.eat(':')) {
        this.ws();
        step = this.int();
      }
      return { t: 'slice', start, end, step };
    }
    if (start === null) this.fail(this.i >= this.s.length ? 'Missing "]" at the end' : `Unexpected "${c}" in brackets`);
    return { t: 'index', i: start };
  }

  private int(): number | null {
    const m = /-?\d+/y;
    m.lastIndex = this.i;
    const r = m.exec(this.s);
    if (!r) return null;
    this.i += r[0].length;
    return Number(r[0]);
  }

  private string(): string {
    const q = this.s[this.i]!;
    const start = this.i;
    this.i++;
    let out = '';
    const map: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', '/': '/', '\\': '\\', "'": "'", '"': '"' };
    while (this.i < this.s.length && this.s[this.i] !== q) {
      if (this.s[this.i] === '\\') {
        const e = this.s[this.i + 1];
        if (e === 'u') {
          out += String.fromCharCode(parseInt(this.s.slice(this.i + 2, this.i + 6), 16));
          this.i += 6;
          continue;
        }
        if (e === undefined || !(e in map)) this.fail(`Invalid escape "\\${e ?? ''}"`);
        out += map[e]!;
        this.i += 2;
      } else out += this.s[this.i++];
    }
    if (this.i >= this.s.length) this.fail('Missing closing quote', start);
    this.i++;
    return out;
  }

  // ---- filter expressions ----

  private or(): Expr {
    let a = this.and();
    for (;;) {
      this.ws();
      if (!this.eat('||')) return a;
      this.ws();
      a = { t: 'or', a, b: this.and() };
    }
  }

  private and(): Expr {
    let a = this.unary();
    for (;;) {
      this.ws();
      if (!this.eat('&&')) return a;
      this.ws();
      a = { t: 'and', a, b: this.unary() };
    }
  }

  private unary(): Expr {
    this.ws();
    if (this.peek('!') && !this.peek('!=')) {
      this.i++;
      return { t: 'not', e: this.unary() };
    }
    if (this.eat('(')) {
      const e = this.or();
      this.ws();
      this.expect(')');
      return e;
    }
    const left = this.operand();
    this.ws();
    const op = this.op();
    if (op) {
      this.ws();
      return { t: 'cmp', op, l: left, r: this.operand() };
    }
    if (left.t === 'query') return { t: 'exists', q: left.q };
    if (left.t === 'fn' && (left.fn.name === 'match' || left.fn.name === 'search')) return { t: 'test', fn: left.fn };
    return this.fail('A filter needs a comparison (like @.price < 10) or a path that must exist (like @.email)');
  }

  private op(): CmpOp | null {
    for (const o of ['==', '!=', '<=', '>=', '<', '>'] as const) if (this.eat(o)) return o;
    if (this.peek('=')) this.fail('Use == to compare (a single = is not allowed)');
    return null;
  }

  private operand(): Operand {
    const c = this.s[this.i];
    if (c === '@' || c === '$') return { t: 'query', q: this.query(false) };
    if (c === "'" || c === '"') return { t: 'lit', v: this.string() };
    const num = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    num.lastIndex = this.i;
    const n = num.exec(this.s);
    if (n) {
      this.i += n[0].length;
      return { t: 'lit', v: Number(n[0]) };
    }
    const literals: [string, JsonValue][] = [
      ['true', true],
      ['false', false],
      ['null', null],
    ];
    for (const [word, v] of literals) {
      if (this.peek(word) && !NAME_CHAR.test(this.s[this.i + word.length] ?? '')) {
        this.i += word.length;
        return { t: 'lit', v };
      }
    }
    const fn = /[a-z][a-z0-9_]*/y;
    fn.lastIndex = this.i;
    const f = fn.exec(this.s);
    if (f && this.s[this.i + f[0].length] === '(') {
      const name = f[0] as FnCall['name'];
      if (!(name in ARITY)) this.fail(`Unknown function ${name}()`);
      this.i += name.length + 1;
      const args: FnCall['args'] = [];
      this.ws();
      if (!this.eat(')')) {
        for (;;) {
          this.ws();
          const a = this.operand();
          args.push(a.t === 'query' && (name === 'count' || name === 'value') ? { t: 'nodes', q: a.q } : a);
          this.ws();
          if (this.eat(',')) continue;
          this.expect(')');
          break;
        }
      }
      const want = ARITY[name];
      if (args.length !== want) this.fail(`${name}() takes ${want} ${want === 1 ? 'argument' : 'arguments'}`);
      return { t: 'fn', fn: { name, args } };
    }
    if (this.i >= this.s.length) this.fail('The filter ends too early');
    return this.fail(`Unexpected "${c}" in the filter`);
  }
}

/** Parses a JSONPath. "store.book" and ".store" are read as "$.store.book" and "$.store". */
export function parseJsonPath(expression: string): Query {
  const trimmed = expression.trim();
  const source = /^[A-Za-z_]/.test(trimmed) ? `$.${trimmed}` : /^[.[]/.test(trimmed) ? `$${trimmed}` : trimmed;
  return new PathParser(source).parse();
}

// ---- evaluation ----

interface Node {
  value: JsonValue;
  path: (string | number)[];
}

function evalQuery(q: Query, root: JsonValue, current: JsonValue, currentPath: (string | number)[], limit: number): Node[] {
  let nodes: Node[] = q.root === '$' ? [{ value: root, path: [] }] : [{ value: current, path: currentPath }];
  for (const seg of q.segments) {
    const next: Node[] = [];
    const apply = (n: Node) => {
      for (const sel of seg.selectors) select(sel, n, root, next, limit);
    };
    for (const n of nodes) {
      if (seg.descendant) {
        const stack: Node[] = [n];
        while (stack.length) {
          const d = stack.pop()!;
          apply(d);
          if (next.length > limit) break;
          const v = d.value;
          if (Array.isArray(v)) for (let i = v.length - 1; i >= 0; i--) stack.push({ value: v[i]!, path: [...d.path, i] });
          else if (isJsonObject(v)) {
            const keys = Object.keys(v);
            for (let i = keys.length - 1; i >= 0; i--) stack.push({ value: v[keys[i]!]!, path: [...d.path, keys[i]!] });
          }
        }
      } else apply(n);
      if (next.length > limit) break;
    }
    nodes = next;
  }
  return nodes;
}

function select(sel: Selector, n: Node, root: JsonValue, out: Node[], limit: number): void {
  const v = n.value;
  switch (sel.t) {
    case 'name':
      if (isJsonObject(v) && Object.prototype.hasOwnProperty.call(v, sel.name)) out.push({ value: v[sel.name]!, path: [...n.path, sel.name] });
      return;
    case 'wild':
      if (Array.isArray(v)) v.forEach((x, i) => out.push({ value: x, path: [...n.path, i] }));
      else if (isJsonObject(v)) for (const k of Object.keys(v)) out.push({ value: v[k]!, path: [...n.path, k] });
      return;
    case 'index': {
      if (!Array.isArray(v)) return;
      const i = sel.i < 0 ? v.length + sel.i : sel.i;
      if (i >= 0 && i < v.length) out.push({ value: v[i]!, path: [...n.path, i] });
      return;
    }
    case 'slice': {
      if (!Array.isArray(v)) return;
      const len = v.length;
      const step = sel.step ?? 1;
      if (step === 0) return;
      const norm = (x: number) => (x >= 0 ? x : len + x);
      if (step > 0) {
        const lo = Math.min(Math.max(norm(sel.start ?? 0), 0), len);
        const hi = Math.min(Math.max(norm(sel.end ?? len), 0), len);
        for (let i = lo; i < hi; i += step) out.push({ value: v[i]!, path: [...n.path, i] });
      } else {
        const hi = Math.min(Math.max(norm(sel.start ?? len - 1), -1), len - 1);
        const lo = Math.min(Math.max(sel.end === null ? -1 : norm(sel.end), -1), len - 1);
        for (let i = hi; i > lo; i += step) out.push({ value: v[i]!, path: [...n.path, i] });
      }
      return;
    }
    case 'filter': {
      const test = (value: JsonValue, path: (string | number)[]) => {
        if (truthy(sel.expr, root, { value, path }, limit)) out.push({ value, path });
      };
      if (Array.isArray(v)) v.forEach((x, i) => test(x, [...n.path, i]));
      else if (isJsonObject(v)) for (const k of Object.keys(v)) test(v[k]!, [...n.path, k]);
    }
  }
}

function truthy(e: Expr, root: JsonValue, cur: Node, limit: number): boolean {
  switch (e.t) {
    case 'or':
      return truthy(e.a, root, cur, limit) || truthy(e.b, root, cur, limit);
    case 'and':
      return truthy(e.a, root, cur, limit) && truthy(e.b, root, cur, limit);
    case 'not':
      return !truthy(e.e, root, cur, limit);
    case 'exists':
      return evalQuery(e.q, root, cur.value, cur.path, limit).length > 0;
    case 'test':
      return callFn(e.fn, root, cur, limit) === true;
    case 'cmp':
      return compare(e.op, operand(e.l, root, cur, limit), operand(e.r, root, cur, limit));
  }
}

function operand(o: Operand, root: JsonValue, cur: Node, limit: number): Val {
  if (o.t === 'lit') return o.v;
  if (o.t === 'fn') return callFn(o.fn, root, cur, limit);
  const nodes = evalQuery(o.q, root, cur.value, cur.path, limit);
  return nodes.length === 1 ? nodes[0]!.value : NOTHING;
}

function callFn(fn: FnCall, root: JsonValue, cur: Node, limit: number): Val {
  const arg = (i: number): Val => {
    const a = fn.args[i]!;
    if (a.t === 'nodes') {
      const nodes = evalQuery(a.q, root, cur.value, cur.path, limit);
      return nodes.length === 1 ? nodes[0]!.value : NOTHING;
    }
    return operand(a, root, cur, limit);
  };
  switch (fn.name) {
    case 'length': {
      const v = arg(0);
      if (typeof v === 'string') return [...v].length;
      if (Array.isArray(v)) return v.length;
      if (isJsonObject(v)) return Object.keys(v).length;
      return NOTHING;
    }
    case 'count': {
      const a = fn.args[0]!;
      return a.t === 'nodes' ? evalQuery(a.q, root, cur.value, cur.path, limit).length : NOTHING;
    }
    case 'value':
      return arg(0);
    case 'match':
    case 'search': {
      const s = arg(0);
      const re = arg(1);
      if (typeof s !== 'string' || typeof re !== 'string') return false;
      try {
        return new RegExp(fn.name === 'match' ? `^(?:${re})$` : re, 'u').test(s);
      } catch {
        return false;
      }
    }
  }
}

function deepEqual(a: JsonValue, b: JsonValue): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]!));
  if (isJsonObject(a) && isJsonObject(b)) {
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => k in b && deepEqual(a[k]!, b[k]!));
  }
  return false;
}

/** Ordering only applies to two numbers or two strings; anything else compares false. */
function less(l: Val, r: Val): boolean {
  if (typeof l === 'number' && typeof r === 'number') return l < r;
  if (typeof l === 'string' && typeof r === 'string') return l < r;
  return false;
}

function compare(op: CmpOp, l: Val, r: Val): boolean {
  const eq = l === NOTHING || r === NOTHING ? l === r : deepEqual(l, r);
  switch (op) {
    case '==':
      return eq;
    case '!=':
      return !eq;
    case '<':
      return less(l, r);
    case '<=':
      return less(l, r) || eq;
    case '>':
      return less(r, l);
    case '>=':
      return less(r, l) || eq;
  }
}

export type JsonPathResult = { ok: true; matches: JsonPathMatch[]; truncated: boolean } | { ok: false; message: string; offset: number };

/** Runs a JSONPath query. Returns at most `limit` matches (default 10,000). */
export function queryJsonPath(root: JsonValue, expression: string, limit = 10_000): JsonPathResult {
  let q: Query;
  try {
    q = parseJsonPath(expression);
  } catch (e) {
    if (e instanceof JsonPathSyntaxError) return { ok: false, message: e.message, offset: e.offset };
    throw e;
  }
  const nodes = evalQuery(q, root, root, [], limit);
  return { ok: true, matches: nodes.slice(0, limit), truncated: nodes.length > limit };
}

/** Compiles a filter expression (the part after "?"), e.g. "@.price < 10", to test single values. */
export function compileFilter(expression: string): ((value: JsonValue, root: JsonValue) => boolean) | JsonPathSyntaxError {
  try {
    const q = parseJsonPath(`$[?${expression}]`);
    const sel = q.segments[0]?.selectors[0];
    if (sel?.t !== 'filter' || q.segments.length !== 1) return new JsonPathSyntaxError('Not a single filter expression', 0);
    return (value, root) => truthy(sel.expr, root, { value, path: [] }, 10_000);
  } catch (e) {
    if (e instanceof JsonPathSyntaxError) return new JsonPathSyntaxError(e.message, Math.max(0, e.offset - 3));
    throw e;
  }
}
