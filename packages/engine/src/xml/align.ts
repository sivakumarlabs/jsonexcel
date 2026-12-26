import { ALIGN_LIMIT, RowSink, type AlignedView } from '../transform/align';
import type { XmlDiffChange, XmlDiffOptions } from './diff';
import { attr, byName, keyAttribute, literal } from './diff';
import { escapeXmlAttribute, escapeXmlText, serializeXml } from './format';
import type { XmlElement, XmlNode } from './parse';

const UNIT = '  ';

/** The row a listed XML difference starts at: whole elements by kind, the rest at their element. */
export function xmlAnchor(c: Pick<XmlDiffChange, 'kind' | 'target' | 'xpath'>): string {
  return c.target === 'element' ? `${c.kind}|${c.xpath}` : `pair|${c.xpath.replace(/\/(@[^/]+|text\(\)|comment\(\))$/, '')}`;
}

type Task = () => void;

/**
 * The side-by-side view of two XML documents: both written as indented XML,
 * walked with the same matching as `diffXml` (child elements grouped by name,
 * repeated ones by an id-like attribute or by position), so every listed
 * difference has its rows.
 */
export function alignXml(left: XmlElement, right: XmlElement, options: XmlDiffOptions = {}, limit = ALIGN_LIMIT): AlignedView {
  const sink = new RowSink(limit);
  const ignoreWs = options.ignoreWhitespace ?? true;
  const ignoreComments = options.ignoreComments ?? true;
  const ignoreCase = options.ignoreCase ?? false;
  const matchByKey = (options.elements ?? 'auto') === 'auto';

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
  const show = (text: string) => escapeXmlText(text).replace(/\r?\n/g, '↵');
  const comments = (el: XmlElement) =>
    ignoreComments ? [] : el.children.filter((c): c is Extract<XmlNode, { type: 'comment' }> => c.type === 'comment').map((c) => `<!--${c.value}-->`);
  const hasElements = (el: XmlElement) => el.children.some((c) => c.type === 'element');
  /** Attributes as written; with `like`, in that element's order (order doesn't matter in XML), so lines compare cleanly. */
  const attrs = (el: XmlElement, like?: XmlElement) => {
    let list = el.attributes;
    if (like) {
      const rank = new Map(like.attributes.map((a, i) => [a.name, i]));
      list = [...list].sort((a, b) => (rank.get(a.name) ?? Infinity) - (rank.get(b.name) ?? Infinity));
    }
    return list.map((a) => ` ${a.name}="${escapeXmlAttribute(a.value)}"`).join('');
  };
  const attrsDiffer = (l: XmlElement, r: XmlElement) => {
    if (l.attributes.length !== r.attributes.length) return true;
    const other = new Map(r.attributes.map((x) => [x.name, x.value]));
    return l.attributes.some((x) => !other.has(x.name) || norm(other.get(x.name)!) !== norm(x.value));
  };
  /** A whole element as indented lines. */
  const block = (el: XmlElement, depth: number): string[] => {
    let text: string;
    try {
      text = serializeXml({ declaration: null, doctype: null, children: [el], root: el }, { removeComments: ignoreComments }).trimEnd();
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      text = `<${el.name}${attrs(el)}>…</${el.name}>`;
    }
    const ind = UNIT.repeat(depth);
    return text.split('\n').map((l) => ind + l);
  };

  const stack: Task[] = [];
  const later = (tasks: Task[]) => {
    for (let i = tasks.length - 1; i >= 0; i--) stack.push(tasks[i]!);
  };
  const removed = (el: XmlElement, depth: number, xpath: string) => () => {
    sink.anchor(`removed|${xpath}`);
    sink.pushBlock('removed', block(el, depth), []);
  };
  const added = (el: XmlElement, depth: number, xpath: string) => () => {
    sink.anchor(`added|${xpath}`);
    sink.pushBlock('added', [], block(el, depth));
  };

  const pair =
    (l: XmlElement, r: XmlElement, depth: number, path: string): Task =>
    () => {
      sink.anchor(`pair|${path}`);
      const ind = UNIT.repeat(depth);
      const tl = ownText(l);
      const tr = ownText(r);
      const cl = comments(l);
      const cr = comments(r);
      const attrChange = attrsDiffer(l, r);

      // An element with only text (or nothing) on both sides: one line each.
      if (!hasElements(l) && !hasElements(r) && cl.length === 0 && cr.length === 0) {
        const line = (el: XmlElement, t: string, like?: XmlElement) =>
          t === '' ? `<${el.name}${attrs(el, like)}/>` : `<${el.name}${attrs(el, like)}>${show(t)}</${el.name}>`;
        const a = line(l, tl);
        const b = line(r, tr, l);
        if (attrChange || norm(tl) !== norm(tr)) sink.pushChanged(ind, a, '', ind, b, '');
        else sink.push('same', { text: ind + a }, { text: ind + b });
        return;
      }

      const openL = `<${l.name}${attrs(l)}>`;
      const openR = `<${r.name}${attrs(r, l)}>`;
      if (attrChange) sink.pushChanged(ind, openL, '', ind, openR, '');
      else sink.push('same', { text: ind + openL }, { text: ind + openR });

      const inner = UNIT.repeat(depth + 1);
      if (tl !== '' || tr !== '') {
        if (norm(tl) === norm(tr)) sink.push('same', { text: inner + show(tl) }, { text: inner + show(tr) });
        else if (tl === '') sink.push('added', undefined, { text: inner + show(tr) });
        else if (tr === '') sink.push('removed', { text: inner + show(tl) });
        else sink.pushChanged(inner, show(tl), '', inner, show(tr), '');
      }
      if (cl.length || cr.length) {
        const same = norm(cl.join('\n')) === norm(cr.join('\n'));
        const kind = same ? 'same' : cl.length === 0 ? 'added' : cr.length === 0 ? 'removed' : 'changed';
        sink.pushBlock(kind, cl.map((c) => inner + c), cr.map((c) => inner + c));
      }

      const children: Task[] = [];
      const lg = byName(l);
      const rg = byName(r);
      const names = [...lg.keys(), ...[...rg.keys()].filter((n) => !lg.has(n))];
      for (const name of names) {
        const ls = lg.get(name) ?? [];
        const rs = rg.get(name) ?? [];
        const single = ls.length <= 1 && rs.length <= 1;
        const key = matchByKey && !single ? keyAttribute(ls, rs) : null;
        if (key) {
          const step = (el: XmlElement) => `${path}/${name}[@${key}=${literal(attr(el, key))}]`;
          const rightByKey = new Map(rs.map((el) => [attr(el, key), el]));
          for (const el of ls) {
            const other = rightByKey.get(attr(el, key));
            if (other) {
              children.push(pair(el, other, depth + 1, step(el)));
              rightByKey.delete(attr(el, key));
            } else children.push(removed(el, depth + 1, step(el)));
          }
          for (const el of rightByKey.values()) children.push(added(el, depth + 1, step(el)));
        } else {
          const step = (i: number) => `${path}/${name}${single ? '' : `[${i + 1}]`}`;
          for (let i = 0; i < Math.max(ls.length, rs.length); i++) {
            const el = ls[i];
            const other = rs[i];
            if (el && other) children.push(pair(el, other, depth + 1, step(i)));
            else if (el) children.push(removed(el, depth + 1, step(i)));
            else if (other) children.push(added(other, depth + 1, step(i)));
          }
        }
      }
      later([...children, () => sink.push('same', { text: `${ind}</${l.name}>` }, { text: `${ind}</${r.name}>` })]);
    };

  if (left.name !== right.name) {
    removed(left, 0, `/${left.name}`)();
    added(right, 0, `/${right.name}`)();
  } else {
    stack.push(pair(left, right, 0, `/${left.name}`));
  }
  while (stack.length && !sink.full) stack.pop()!();
  if (stack.length) sink.truncated = true;
  return sink.view();
}
