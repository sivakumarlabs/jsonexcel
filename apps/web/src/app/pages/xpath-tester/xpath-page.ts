import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import type { QuickFix, SourceProblem, XmlSyntaxError } from '@jsonexcel/engine';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits } from '../../shared/text-tools';
import { InputPane } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolPage, plural } from '../../shared/tool/tool-page';
import { XML_ORDERS } from '../../shared/tool/xml-samples';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XPATH_EXAMPLES, XPATH_GUIDE } from './xpath-content';

const MAX_MATCHES = 1000;
const MAX_TEXT = 4000;
/** Prefix given to a default namespace, which XPath 1.0 can't select without one. */
const DEFAULT_PREFIX = 'd';

// DOM constants as numbers: Node and XPathResult don't exist during prerender.
const ELEMENT = 1;
const ATTRIBUTE = 2;
const TEXT = 3;
const CDATA = 4;
const PI = 7;
const COMMENT = 8;
const DOCUMENT = 9;
const NUMBER_TYPE = 1;
const STRING_TYPE = 2;
const BOOLEAN_TYPE = 3;

export interface XPathMatch {
  /** Where the node is, e.g. /orders/order[2]/@id */
  where: string;
  kind: string;
  xml: string;
  text: string;
}

type Outcome =
  | { kind: 'none' }
  | { kind: 'nodes'; matches: XPathMatch[]; total: number }
  | { kind: 'value'; type: 'number' | 'string' | 'boolean'; value: string };

function cut(s: string): string {
  return s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : s;
}

/** An XPath that selects exactly this node: /orders/order[2]/@id. */
export function locationOf(node: Node): string {
  if (node.nodeType === ATTRIBUTE) {
    const a = node as Attr;
    return `${a.ownerElement ? locationOf(a.ownerElement) : ''}/@${a.name}`;
  }
  const parts: string[] = [];
  let n: Node | null = node;
  while (n && n.nodeType !== DOCUMENT) {
    const parent: Node | null = n.parentNode;
    let step: string;
    if (n.nodeType === ELEMENT) step = (n as Element).nodeName;
    else if (n.nodeType === TEXT || n.nodeType === CDATA) step = 'text()';
    else if (n.nodeType === COMMENT) step = 'comment()';
    else if (n.nodeType === PI) step = `processing-instruction('${n.nodeName}')`;
    else step = 'node()';
    if (parent && parent.nodeType !== DOCUMENT) {
      const same = [...parent.childNodes].filter((c) => c.nodeType === n!.nodeType && c.nodeName === n!.nodeName);
      if (same.length > 1) step += `[${same.indexOf(n as ChildNode) + 1}]`;
    }
    parts.unshift(step);
    n = parent;
  }
  return `/${parts.join('/')}`;
}

const KIND: Record<number, string> = {
  [ELEMENT]: 'element',
  [ATTRIBUTE]: 'attribute',
  [TEXT]: 'text',
  [CDATA]: 'CDATA',
  [COMMENT]: 'comment',
  [PI]: 'processing instruction',
  [DOCUMENT]: 'document',
};

/**
 * "/xpath-tester": runs XPath 1.0 with the browser's own engine, in the page.
 * The XML is checked by our parser first (clear errors, no DTD or entity
 * loading); results are shown as text only.
 */
@Component({
  selector: 'app-xpath-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './xpath-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', '../jsonpath/jsonpath-page.css', './xpath-page.css'],
})
export class XPathPage extends ToolPage {
  protected readonly inputKind = 'xml' as const;
  protected readonly sample = XML_ORDERS;
  protected readonly guide = XPATH_GUIDE;
  protected readonly examples = XPATH_EXAMPLES;

  private readonly inputPane = viewChild(InputPane);

  protected readonly query = signal(XPATH_EXAMPLES[0]!);
  protected readonly shown = signal<'xml' | 'text'>('xml');
  protected readonly errors = signal<XmlSyntaxError[]>([]);
  protected readonly queryError = signal<string | null>(null);
  protected readonly outcome = signal<Outcome>({ kind: 'none' });
  protected readonly defaultNs = signal<{ uri: string; root: string } | null>(null);
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));

  protected readonly summary = computed(() => {
    const o = this.outcome();
    if (o.kind === 'nodes') return o.total > o.matches.length ? `First ${plural(o.matches.length, 'match', 'matches')} of ${o.total.toLocaleString('en-US')}` : plural(o.total, 'match', 'matches');
    if (o.kind === 'value') return `A ${o.type}`;
    return '';
  });

  private parsed: { text: string; doc: Document; ns: Map<string, string> } | null = null;

  protected watch(): void {
    this.query();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) {
      this.reset();
      return;
    }
    if (this.parsed?.text !== text) {
      this.parsed = null;
      const check = await this.engine.request('xml-validate', { text });
      if (!current()) return;
      if (!check.ok) {
        this.reset();
        this.errors.set(check.errors);
        return;
      }
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length && !text.includes('parsererror')) {
        this.reset();
        this.message.set('Your browser couldn’t read this XML, although it is well-formed. Try removing the DOCTYPE.');
        return;
      }
      this.parsed = { text, doc, ns: namespaces(doc) };
    }
    this.errors.set([]);
    const root = this.parsed.doc.documentElement;
    this.defaultNs.set(root?.namespaceURI && !root.prefix ? { uri: root.namespaceURI, root: root.localName } : null);
    this.evaluate();
  }

  private reset(): void {
    this.parsed = null;
    this.errors.set([]);
    this.outcome.set({ kind: 'none' });
    this.queryError.set(null);
    this.defaultNs.set(null);
  }

  private evaluate(): void {
    const p = this.parsed;
    const expr = this.query().trim();
    if (!p || !expr) {
      this.outcome.set({ kind: 'none' });
      this.queryError.set(null);
      return;
    }
    const resolver = { lookupNamespaceURI: (prefix: string | null) => (prefix ? p.ns.get(prefix) ?? null : null) };
    try {
      const r = p.doc.evaluate(expr, p.doc, resolver, 0 /* ANY_TYPE */, null);
      this.queryError.set(null);
      switch (r.resultType) {
        case NUMBER_TYPE:
          this.outcome.set({ kind: 'value', type: 'number', value: formatNumber(r.numberValue) });
          return;
        case STRING_TYPE:
          this.outcome.set({ kind: 'value', type: 'string', value: cut(r.stringValue) });
          return;
        case BOOLEAN_TYPE:
          this.outcome.set({ kind: 'value', type: 'boolean', value: String(r.booleanValue) });
          return;
      }
      const serializer = new XMLSerializer();
      const matches: XPathMatch[] = [];
      let total = 0;
      for (let n = r.iterateNext(); n; n = r.iterateNext()) {
        total++;
        if (matches.length >= MAX_MATCHES) continue;
        const text = n.nodeType === ATTRIBUTE ? (n as Attr).value : (n.textContent ?? '');
        const xml = n.nodeType === ATTRIBUTE ? `${(n as Attr).name}="${(n as Attr).value}"` : serializer.serializeToString(n);
        matches.push({ where: locationOf(n), kind: KIND[n.nodeType] ?? 'node', xml: cut(xml), text: cut(text) });
      }
      this.outcome.set({ kind: 'nodes', matches, total });
    } catch (e) {
      this.outcome.set({ kind: 'none' });
      this.queryError.set(xpathMessage(e, expr));
    }
  }

  protected locate(e: SourceProblem): void {
    this.inputPane()?.goTo(e.line, e.column);
  }

  protected applyFix(fix: QuickFix): void {
    this.input.set(applyTextEdits(this.input(), fix.edits));
  }

  protected copyResult(): void {
    const o = this.outcome();
    if (o.kind === 'value') void this.copy(o.value, 'Result');
    else if (o.kind === 'nodes') void this.copy(o.matches.map((m) => (this.shown() === 'xml' ? m.xml : m.text)).join('\n'), 'Matches');
  }
}

/** Every prefix declared in the document, plus "d" for a default namespace. */
function namespaces(doc: Document): Map<string, string> {
  const map = new Map<string, string>();
  const all = doc.getElementsByTagName('*');
  for (let i = 0; i < all.length && i < 50_000; i++) {
    for (const a of all[i]!.attributes) {
      if (a.prefix === 'xmlns' && !map.has(a.localName)) map.set(a.localName, a.value);
    }
  }
  const root = doc.documentElement;
  if (root?.namespaceURI && !root.prefix && !map.has(DEFAULT_PREFIX)) map.set(DEFAULT_PREFIX, root.namespaceURI);
  return map;
}

function formatNumber(n: number): string {
  if (Number.isNaN(n)) return 'NaN (the values aren’t all numbers)';
  return Number.isInteger(n) ? n.toLocaleString('en-US', { useGrouping: false }) : String(n);
}

function xpathMessage(e: unknown, expr: string): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NamespaceError') return 'This XPath uses a prefix that isn’t declared in the document.';
  if (/\[\s*$|\(\s*$|\/\s*$/.test(expr)) return 'This XPath isn’t finished yet.';
  return 'This isn’t a valid XPath 1.0 expression. Check brackets, quotes and function names.';
}
