import { LineIndex } from '../parse/line-index';
import type { DiffKind } from '../transform/diff';
import type { AlignedView } from '../transform/align';
import { alignXml } from './align';
import { serializeXml } from './format';
import { parseXml, type XmlElement, type XmlNode, type XmlSyntaxError } from './parse';

export interface XmlDiffChange {
  kind: DiffKind;
  /** What changed: a whole element, one attribute, an element's own text, or its comments. */
  target: 'element' | 'attribute' | 'text' | 'comment';
  /** XPath of the change on the side it is on, e.g. /order/item[@sku='A1']/@qty or /order/note/text(). */
  xpath: string;
  /** Short text of the old and new value (XML for elements). */
  before?: string;
  after?: string;
  /** 1-based lines of the elements involved, in the left and right documents. */
  leftLine?: number;
  rightLine?: number;
}

export interface XmlDiffOptions {
  /** Compare text with runs of whitespace collapsed and ends trimmed. Default true. */
  ignoreWhitespace?: boolean;
  /** Leave comments out of the comparison. Default true. */
  ignoreComments?: boolean;
  /** Compare text and attribute values ignoring upper and lower case. Default false. */
  ignoreCase?: boolean;
  /**
   * Match repeated elements by position ("index") or, when every one of them has a
   * unique id-like attribute on both sides, by that attribute ("auto", default).
   */
  elements?: 'auto' | 'index';
  /** Stop listing after this many changes (counts include all). Default 5000. */
  limit?: number;
  /** Also build the side-by-side view of both documents. Default false. */
  aligned?: boolean;
}

export type XmlDiffResult =
  | {
      ok: true;
      equal: boolean;
      changes: XmlDiffChange[];
      counts: Record<DiffKind, number>;
      truncated: boolean;
      /** Repeated elements matched by an attribute, e.g. { "/orders/order": "id" }. */
      matchedBy: Record<string, string>;
      /** With the aligned option: both documents formatted and lined up, differences highlighted. */
      view?: AlignedView;
    }
  | { ok: false; side: 'left' | 'right'; errors: XmlSyntaxError[] };

const PREVIEW = 160;
const KEY_ATTRIBUTES = ['id', 'key', 'code', 'sku', 'ref', 'name', 'xml:id'];

function short(s: string): string {
  return s.length > PREVIEW ? `${s.slice(0, PREVIEW - 1)}…` : s;
}

function xmlPreview(el: XmlElement): string {
  try {
    return short(serializeXml({ declaration: null, doctype: null, children: [el], root: el }, { minify: true }).trim());
  } catch (e) {
    // Too deep to write out: the start tag is enough for a preview.
    if (!(e instanceof RangeError)) throw e;
    return short(`<${el.name}${el.attributes.map((a) => ` ${a.name}="${a.value}"`).join('')}>…`);
  }
}

/** An XPath string literal for any value (XPath 1.0 has no escapes, so mixed quotes need concat()). */
export function literal(v: string): string {
  if (!v.includes("'")) return `'${v}'`;
  if (!v.includes('"')) return `"${v}"`;
  return `concat('${v.split("'").join(`', "'", '`)}')`;
}

/** An attribute every element in both lists has, with a unique value per side. */
export function keyAttribute(a: XmlElement[], b: XmlElement[]): string | null {
  if (a.length + b.length < 2) return null;
  for (const key of KEY_ATTRIBUTES) {
    const unique = (list: XmlElement[]) => {
      const seen = new Set<string>();
      for (const el of list) {
        const v = el.attributes.find((x) => x.name === key)?.value;
        if (v === undefined || seen.has(v)) return false;
        seen.add(v);
      }
      return true;
    };
    if (unique(a) && unique(b)) return key;
  }
  return null;
}

export function attr(el: XmlElement, name: string): string {
  return el.attributes.find((x) => x.name === name)!.value;
}

/** Child elements grouped by name, in document order of first appearance. */
export function byName(el: XmlElement): Map<string, XmlElement[]> {
  const groups = new Map<string, XmlElement[]>();
  for (const c of el.children) {
    if (c.type !== 'element') continue;
    const list = groups.get(c.name);
    if (list) list.push(c);
    else groups.set(c.name, [c]);
  }
  return groups;
}

/** Parses both documents and lists what was added, removed or changed, with XPaths. */
export function diffXml(left: string, right: string, options: XmlDiffOptions = {}): XmlDiffResult {
  const a = parseXml(left);
  if (!a.ok) return { ok: false, side: 'left', errors: a.errors };
  const b = parseXml(right);
  if (!b.ok) return { ok: false, side: 'right', errors: b.errors };

  const limit = options.limit ?? 5000;
  const ignoreWs = options.ignoreWhitespace ?? true;
  const ignoreComments = options.ignoreComments ?? true;
  const ignoreCase = options.ignoreCase ?? false;
  const matchByKey = (options.elements ?? 'auto') === 'auto';
  const leftLines = new LineIndex(left);
  const rightLines = new LineIndex(right);
  const lineL = (el: XmlElement) => leftLines.position(el.offset).line;
  const lineR = (el: XmlElement) => rightLines.position(el.offset).line;

  const changes: XmlDiffChange[] = [];
  const counts: Record<DiffKind, number> = { added: 0, removed: 0, changed: 0 };
  const matchedBy: Record<string, string> = {};
  const add = (c: XmlDiffChange) => {
    counts[c.kind]++;
    if (changes.length < limit) changes.push(c);
  };

  const norm = (s: string) => {
    let v = ignoreWs ? s.replace(/\s+/g, ' ').trim() : s;
    if (ignoreCase) v = v.toLowerCase();
    return v;
  };
  const ownText = (el: XmlElement) => {
    let s = '';
    for (const c of el.children) if (c.type === 'text' || c.type === 'cdata') s += c.value;
    return ignoreWs ? s.replace(/\s+/g, ' ').trim() : s;
  };
  const comments = (el: XmlElement) =>
    el.children.filter((c): c is Extract<XmlNode, { type: 'comment' }> => c.type === 'comment').map((c) => (ignoreWs ? c.value.trim() : c.value));

  const compare = (l: XmlElement, r: XmlElement, path: string) => {
    const where = { leftLine: lineL(l), rightLine: lineR(r) };
    // Attributes, by name; their order never matters in XML.
    const rightAttrs = new Map(r.attributes.map((x) => [x.name, x.value]));
    for (const x of l.attributes) {
      const other = rightAttrs.get(x.name);
      if (other === undefined) add({ kind: 'removed', target: 'attribute', xpath: `${path}/@${x.name}`, before: short(x.value), ...where });
      else if (norm(other) !== norm(x.value)) add({ kind: 'changed', target: 'attribute', xpath: `${path}/@${x.name}`, before: short(x.value), after: short(other), ...where });
      rightAttrs.delete(x.name);
    }
    for (const [name, value] of rightAttrs) add({ kind: 'added', target: 'attribute', xpath: `${path}/@${name}`, after: short(value), ...where });

    // The element's own text (not its children's).
    const lt = ownText(l);
    const rt = ownText(r);
    if (norm(lt) !== norm(rt)) {
      const kind: DiffKind = lt === '' ? 'added' : rt === '' ? 'removed' : 'changed';
      add({ kind, target: 'text', xpath: `${path}/text()`, ...(lt !== '' ? { before: short(lt) } : {}), ...(rt !== '' ? { after: short(rt) } : {}), ...where });
    }

    if (!ignoreComments) {
      const lc = comments(l).join('\n');
      const rc = comments(r).join('\n');
      if (norm(lc) !== norm(rc)) {
        const kind: DiffKind = lc === '' ? 'added' : rc === '' ? 'removed' : 'changed';
        add({ kind, target: 'comment', xpath: `${path}/comment()`, ...(lc !== '' ? { before: short(lc) } : {}), ...(rc !== '' ? { after: short(rc) } : {}), ...where });
      }
    }
  };

  // Depth-first over matched element pairs, without recursion (documents can nest deeply).
  // Element pairs to compare and whole-element changes share one stack, so the list follows document order.
  type Step = { l: XmlElement; r: XmlElement; path: string } | XmlDiffChange;
  const stack: Step[] = [];
  const rootPath = `/${a.document.root.name}`;
  if (a.document.root.name !== b.document.root.name) {
    add({ kind: 'removed', target: 'element', xpath: rootPath, before: xmlPreview(a.document.root), leftLine: lineL(a.document.root) });
    add({ kind: 'added', target: 'element', xpath: `/${b.document.root.name}`, after: xmlPreview(b.document.root), rightLine: lineR(b.document.root) });
  } else {
    stack.push({ l: a.document.root, r: b.document.root, path: rootPath });
  }

  while (stack.length) {
    const item = stack.pop()!;
    if ('kind' in item) {
      add(item);
      continue;
    }
    const { l, r, path } = item;
    compare(l, r, path);
    const lg = byName(l);
    const rg = byName(r);
    const names = [...lg.keys(), ...[...rg.keys()].filter((n) => !lg.has(n))];
    const next: Step[] = [];
    for (const name of names) {
      const ls = lg.get(name) ?? [];
      const rs = rg.get(name) ?? [];
      const single = ls.length <= 1 && rs.length <= 1;
      const key = matchByKey && !single ? keyAttribute(ls, rs) : null;
      if (key) {
        matchedBy[`${path}/${name}`] = key;
        const step = (el: XmlElement) => `${path}/${name}[@${key}=${literal(attr(el, key))}]`;
        const rightByKey = new Map(rs.map((el) => [attr(el, key), el]));
        for (const el of ls) {
          const other = rightByKey.get(attr(el, key));
          if (other) {
            next.push({ l: el, r: other, path: step(el) });
            rightByKey.delete(attr(el, key));
          } else next.push({ kind: 'removed', target: 'element', xpath: step(el), before: xmlPreview(el), leftLine: lineL(el) });
        }
        for (const el of rightByKey.values()) next.push({ kind: 'added', target: 'element', xpath: step(el), after: xmlPreview(el), rightLine: lineR(el) });
      } else {
        const step = (i: number) => `${path}/${name}${single ? '' : `[${i + 1}]`}`;
        const n = Math.max(ls.length, rs.length);
        for (let i = 0; i < n; i++) {
          const el = ls[i];
          const other = rs[i];
          if (el && other) next.push({ l: el, r: other, path: step(i) });
          else if (el) next.push({ kind: 'removed', target: 'element', xpath: step(i), before: xmlPreview(el), leftLine: lineL(el) });
          else if (other) next.push({ kind: 'added', target: 'element', xpath: step(i), after: xmlPreview(other), rightLine: lineR(other) });
        }
      }
    }
    // Reversed, so the stack visits children in document order.
    for (let i = next.length - 1; i >= 0; i--) stack.push(next[i]!);
  }

  const total = counts.added + counts.removed + counts.changed;
  const view = options.aligned ? { view: alignXml(a.document.root, b.document.root, options) } : {};
  return { ok: true, equal: total === 0, changes, counts, truncated: total > changes.length, matchedBy, ...view };
}
