import { pathKey, VIEW_MAX_ROWS, type ViewState } from '../view/viewer';
import { serializeXml } from './format';
import { parseXml, xmlTextContent, type XmlElement, type XmlNode, type XmlParseNote, type XmlSyntaxError } from './parse';

/** Children shown per element before a "Show next" row. */
export const XML_VIEW_PAGE = 100;
const TEXT_PREVIEW = 300;
const ATTR_PREVIEW = 120;
const VALUE_LIMIT = 100_000;
const SEARCH_COUNT_LIMIT = 100_000;

/** Indexes into each element's visible children (blank text between tags is skipped). */
export type XmlNodePath = number[];

export type XmlNodeType = 'element' | 'text' | 'cdata' | 'comment' | 'pi';

export interface XmlSummary {
  root: string;
  elements: number;
  attributes: number;
  textNodes: number;
  maxDepth: number;
  namespaces: number;
}

export type XmlViewLoadResult =
  | { ok: true; notes: XmlParseNote[]; summary: XmlSummary; expanded: string[] }
  | { ok: false; errors: XmlSyntaxError[] };

export type XmlViewRow =
  | {
      kind: 'node';
      path: XmlNodePath;
      depth: number;
      type: XmlNodeType;
      /** Element name or PI target. */
      name?: string;
      /** The first few attributes, values shortened. */
      attributes?: { name: string; value: string }[];
      /** Attributes not listed. */
      moreAttributes?: number;
      /** Text, CDATA, comment or PI content; or, for an element holding only text, that text. */
      text?: string;
      /** Visible children, for elements. */
      size?: number;
      expanded?: boolean;
    }
  | { kind: 'more'; path: XmlNodePath; depth: number; remaining: number; next: number; step: number };

export interface XmlViewRowsResult {
  rows: XmlViewRow[];
  truncated: boolean;
}

export interface XmlNodeInfo {
  path: XmlNodePath;
  type: XmlNodeType;
  name: string | null;
  /** An XPath that selects exactly this node, e.g. /catalog/book[2]/title. */
  xpath: string;
  attributes: { name: string; value: string }[];
  /** Text content (all descendant text for an element). */
  text: string;
  textTruncated: boolean;
  childElements: number;
  depth: number;
}

export interface XmlViewSearchResult {
  matches: XmlNodePath[];
  total: number;
  capped: boolean;
}

const MAX_ATTRS_IN_ROW = 4;

function short(s: string, n: number): string {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n - 1)}…` : one;
}

/** A parsed XML document for the viewer. The document never leaves the engine. */
export class XmlViewDocument {
  private readonly visible = new WeakMap<XmlElement, XmlNode[]>();

  private constructor(
    private readonly root: XmlElement,
    private readonly keepEntities: boolean,
  ) {}

  static load(text: string): { doc: XmlViewDocument | null; result: XmlViewLoadResult } {
    const parsed = parseXml(text);
    if (!parsed.ok) return { doc: null, result: parsed };
    const doc = new XmlViewDocument(parsed.document.root, parsed.document.doctype !== null);
    return { doc, result: { ok: true, notes: parsed.notes, summary: doc.summary(), expanded: doc.initialExpanded() } };
  }

  /** Children worth showing: elements, non-blank text, CDATA, comments and PIs. */
  children(el: XmlElement): XmlNode[] {
    let list = this.visible.get(el);
    if (!list) {
      list = el.children.filter((c) => c.type !== 'text' || /\S/.test(c.value));
      this.visible.set(el, list);
    }
    return list;
  }

  private at(path: XmlNodePath): XmlNode | null {
    let node: XmlNode = this.root;
    for (const i of path) {
      if (node.type !== 'element') return null;
      const next: XmlNode | undefined = this.children(node)[i];
      if (!next) return null;
      node = next;
    }
    return node;
  }

  private summary(): XmlSummary {
    const s: XmlSummary = { root: this.root.name, elements: 0, attributes: 0, textNodes: 0, maxDepth: 0, namespaces: 0 };
    const ns = new Set<string>();
    const stack: [XmlNode, number][] = [[this.root, 1]];
    while (stack.length) {
      const [n, d] = stack.pop()!;
      if (n.type === 'element') {
        s.elements++;
        s.maxDepth = Math.max(s.maxDepth, d);
        for (const a of n.attributes) {
          if (a.name === 'xmlns' || a.name.startsWith('xmlns:')) ns.add(a.value);
          else s.attributes++;
        }
        for (const c of n.children) stack.push([c, d + 1]);
      } else if ((n.type === 'text' && /\S/.test(n.value)) || n.type === 'cdata') s.textNodes++;
    }
    s.namespaces = ns.size;
    return s;
  }

  /** Root and the first branch, so the structure is visible straight away. */
  private initialExpanded(): string[] {
    const out = [pathKey([])];
    let el = this.root;
    let path: XmlNodePath = [];
    for (let depth = 0; depth < 3; depth++) {
      const kids = this.children(el);
      const i = kids.findIndex((c) => c.type === 'element' && this.children(c).some((g) => g.type === 'element'));
      if (i === -1) break;
      path = [...path, i];
      out.push(pathKey(path));
      el = kids[i] as XmlElement;
    }
    return out;
  }

  /** An element whose only child is text is shown on one line, not as a branch. */
  private inlineText(el: XmlElement): string | null {
    const kids = this.children(el);
    if (kids.length === 1 && (kids[0]!.type === 'text' || kids[0]!.type === 'cdata')) return kids[0]!.value;
    return null;
  }

  rows(state: ViewState, maxRows = VIEW_MAX_ROWS): XmlViewRowsResult {
    const toggled = new Set(state.toggled);
    const shown = state.shown ?? {};
    const isExpanded = (key: string) => (state.expandAll ? !toggled.has(key) : toggled.has(key));
    const rows: XmlViewRow[] = [];
    type Frame = { path: XmlNodePath; kids: XmlNode[]; next: number; end: number; depth: number };
    const stack: Frame[] = [];

    const emit = (node: XmlNode, path: XmlNodePath, depth: number) => {
      if (node.type !== 'element') {
        rows.push({
          kind: 'node',
          path,
          depth,
          type: node.type,
          ...(node.type === 'pi' ? { name: node.target } : {}),
          text: short(node.value, TEXT_PREVIEW),
        });
        return;
      }
      const row: XmlViewRow & { kind: 'node' } = {
        kind: 'node',
        path,
        depth,
        type: 'element',
        name: node.name,
        attributes: node.attributes.slice(0, MAX_ATTRS_IN_ROW).map((a) => ({ name: a.name, value: short(a.value, ATTR_PREVIEW) })),
      };
      if (node.attributes.length > MAX_ATTRS_IN_ROW) row.moreAttributes = node.attributes.length - MAX_ATTRS_IN_ROW;
      const inline = this.inlineText(node);
      if (inline !== null) {
        row.text = short(inline, TEXT_PREVIEW);
        rows.push(row);
        return;
      }
      const kids = this.children(node);
      row.size = kids.length;
      const key = pathKey(path);
      row.expanded = kids.length > 0 && isExpanded(key);
      rows.push(row);
      if (row.expanded) {
        let end = Math.min(kids.length, Math.max(XML_VIEW_PAGE, shown[key] ?? 0));
        const reveal = state.reveal as XmlNodePath | null | undefined;
        if (reveal && reveal.length > path.length && path.every((s, i) => s === reveal[i])) {
          const child = reveal[path.length]!;
          if (child >= end) end = Math.min(kids.length, child + 1);
        }
        stack.push({ path, kids, next: 0, end, depth: depth + 1 });
      }
    };

    emit(this.root, [], 0);
    while (stack.length > 0 && rows.length < maxRows) {
      const f = stack[stack.length - 1]!;
      if (f.next >= f.end) {
        stack.pop();
        if (f.end < f.kids.length) {
          const next = Math.min(f.kids.length, f.end + XML_VIEW_PAGE);
          rows.push({ kind: 'more', path: f.path, depth: f.depth, remaining: f.kids.length - f.end, next, step: next - f.end });
        }
        continue;
      }
      const i = f.next++;
      emit(f.kids[i]!, [...f.path, i], f.depth);
    }
    return { rows, truncated: stack.length > 0 };
  }

  node(path: XmlNodePath): XmlNodeInfo | null {
    const n = this.at(path);
    if (!n) return null;
    const text = n.type === 'element' ? xmlTextContent(n) : n.value;
    return {
      path,
      type: n.type,
      name: n.type === 'element' ? n.name : n.type === 'pi' ? n.target : null,
      xpath: this.xpath(path),
      attributes: n.type === 'element' ? n.attributes.map((a) => ({ name: a.name, value: a.value.length > VALUE_LIMIT ? a.value.slice(0, VALUE_LIMIT) : a.value })) : [],
      text: text.length > VALUE_LIMIT ? text.slice(0, VALUE_LIMIT) : text,
      textTruncated: text.length > VALUE_LIMIT,
      childElements: n.type === 'element' ? n.children.filter((c) => c.type === 'element').length : 0,
      depth: path.length,
    };
  }

  /**
   * For copying: the text of a text-only element (like a JSON scalar), the XML of an
   * element that holds other elements (like a JSON object), or a node's own content.
   */
  valueText(path: XmlNodePath): string | null {
    const n = this.at(path);
    if (!n) return null;
    if (n.type !== 'element') return n.value;
    if (!n.children.some((c) => c.type === 'element')) return xmlTextContent(n);
    return serializeXml({ declaration: null, doctype: this.keepEntities ? '' : null, children: [n], root: n }).replace(/^\n/, '');
  }

  /** XPath with positions only where needed: /catalog/book[2]/title, /a/text()[1]. */
  xpath(path: XmlNodePath): string {
    let out = `/${this.root.name}`;
    let el = this.root;
    for (const i of path) {
      const kids = this.children(el);
      const n = kids[i]!;
      if (n.type === 'element') {
        const same = el.children.filter((c) => c.type === 'element' && c.name === n.name);
        out += `/${n.name}${same.length > 1 ? `[${same.indexOf(n) + 1}]` : ''}`;
        el = n;
      } else {
        const test = n.type === 'comment' ? 'comment()' : n.type === 'pi' ? `processing-instruction('${n.target}')` : 'text()';
        const same = el.children.filter((c) => (n.type === 'cdata' || n.type === 'text' ? c.type === 'text' || c.type === 'cdata' : c.type === n.type));
        out += `/${test}[${same.indexOf(n) + 1}]`;
      }
    }
    return out;
  }

  /** Matches element and attribute names, attribute values and text, in document order. */
  search(query: string, limit = 1000): XmlViewSearchResult {
    const q = query.trim().toLowerCase();
    const result: XmlViewSearchResult = { matches: [], total: 0, capped: false };
    if (!q) return result;
    const stack: [XmlNode, XmlNodePath][] = [[this.root, []]];
    while (stack.length && !result.capped) {
      const [n, path] = stack.pop()!;
      let hit = false;
      if (n.type === 'element') {
        hit = n.name.toLowerCase().includes(q) || n.attributes.some((a) => a.name.toLowerCase().includes(q) || a.value.toLowerCase().includes(q));
        const inline = this.inlineText(n);
        if (inline !== null) hit ||= inline.toLowerCase().includes(q);
        else {
          const kids = this.children(n);
          for (let i = kids.length - 1; i >= 0; i--) stack.push([kids[i]!, [...path, i]]);
        }
      } else {
        hit = n.value.toLowerCase().includes(q) || (n.type === 'pi' && n.target.toLowerCase().includes(q));
      }
      if (hit) {
        result.total++;
        if (result.matches.length < limit) result.matches.push(path);
        if (result.total >= SEARCH_COUNT_LIMIT) result.capped = true;
      }
    }
    return result;
  }
}
