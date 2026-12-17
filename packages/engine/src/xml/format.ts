import { parseXml, type XmlDocument, type XmlElement, type XmlNode, type XmlSyntaxError } from './parse';

export interface XmlFormatOptions {
  /** Spaces per level, or "\t". Default 2. */
  indent?: number | '\t';
  /** Remove all insignificant whitespace instead of indenting. */
  minify?: boolean;
  /** Drop comments. Default false. */
  removeComments?: boolean;
  /** Keep the <?xml … ?> declaration if there is one. Default true. */
  keepDeclaration?: boolean;
}

export type XmlFormatResult = { ok: true; text: string } | { ok: false; errors: XmlSyntaxError[] };

const DEEP: XmlSyntaxError = {
  code: 'unexpected-end',
  title: 'Too deeply nested to format',
  explanation: 'This document is nested more deeply than the browser can format.',
  offset: 0,
  length: 0,
  line: 1,
  column: 1,
};

/**
 * Pretty-prints or minifies XML. Whitespace is only changed where it can't
 * matter: between elements that contain no text of their own. Elements with
 * mixed content (text and child elements) and xml:space="preserve" are kept
 * exactly as they were.
 */
export function formatXml(input: string, options: XmlFormatOptions = {}): XmlFormatResult {
  const parsed = parseXml(input);
  if (!parsed.ok) return parsed;
  try {
    return { ok: true, text: serializeXml(parsed.document, options) };
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, errors: [DEEP] };
    throw e;
  }
}

/** Writes a parsed document back to text. */
export function serializeXml(doc: XmlDocument, options: XmlFormatOptions = {}): string {
  const pretty = !options.minify;
  const unit = options.indent === '\t' ? '\t' : ' '.repeat(Math.max(0, Math.min(options.indent ?? 2, 8)));
  const keepEntities = doc.doctype !== null;
  const w = new Writer(pretty, unit, options.removeComments ?? false, keepEntities);
  const parts: string[] = [];
  if (doc.declaration && options.keepDeclaration !== false) {
    const d = doc.declaration;
    parts.push(
      `<?xml version="${d.version}"${d.encoding ? ` encoding="${d.encoding}"` : ''}${d.standalone ? ` standalone="${d.standalone}"` : ''}?>`,
    );
  }
  if (doc.doctype) parts.push(doc.doctype);
  for (const node of doc.children) {
    if (node.type === 'comment' && w.removeComments) continue;
    const out: string[] = [];
    w.node(node, 0, out, false);
    parts.push(out.join(''));
  }
  return parts.join(pretty ? '\n' : '') + (pretty ? '\n' : '');
}

export function escapeXmlText(value: string, keepEntities = false): string {
  let s = value;
  s = keepEntities ? s.replace(/&(?!(?!amp;|lt;|gt;|quot;|apos;)[A-Za-z_:][\w.:-]*;)/g, '&amp;') : s.replace(/&/g, '&amp;');
  return s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function escapeXmlAttribute(value: string, keepEntities = false): string {
  return escapeXmlText(value, keepEntities).replace(/"/g, '&quot;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;').replace(/\t/g, '&#9;');
}

class Writer {
  constructor(
    private readonly pretty: boolean,
    private readonly unit: string,
    readonly removeComments: boolean,
    private readonly keepEntities: boolean,
  ) {}

  node(node: XmlNode, depth: number, out: string[], preserve: boolean): void {
    switch (node.type) {
      case 'text':
        out.push(escapeXmlText(node.value, this.keepEntities));
        return;
      case 'cdata':
        out.push(`<![CDATA[${node.value}]]>`);
        return;
      case 'comment':
        if (!this.removeComments) out.push(`<!--${node.value}-->`);
        return;
      case 'pi':
        out.push(`<?${node.target}${node.value ? ` ${node.value}` : ''}?>`);
        return;
      case 'element':
        this.element(node, depth, out, preserve);
    }
  }

  private element(el: XmlElement, depth: number, out: string[], inheritedPreserve: boolean): void {
    const space = el.attributes.find((a) => a.name === 'xml:space')?.value;
    const preserve = space === 'preserve' ? true : space === 'default' ? false : inheritedPreserve;
    out.push(`<${el.name}`);
    for (const a of el.attributes) out.push(` ${a.name}="${escapeXmlAttribute(a.value, this.keepEntities)}"`);

    const children = this.removeComments ? el.children.filter((c) => c.type !== 'comment') : el.children;
    if (children.length === 0) {
      out.push('/>');
      return;
    }
    out.push('>');

    const blank = (n: XmlNode) => n.type === 'text' && !/\S/.test(n.value);
    const hasText = children.some((c) => (c.type === 'text' && !blank(c)) || c.type === 'cdata');
    const hasStructure = children.some((c) => c.type !== 'text' && c.type !== 'cdata');

    if (preserve || (hasText && hasStructure) || !hasStructure) {
      // Text-only, mixed or preserved content: written exactly, with no added whitespace.
      for (const c of children) this.node(c, depth + 1, out, preserve);
    } else {
      const inner = children.filter((c) => !blank(c));
      for (const c of inner) {
        if (this.pretty) out.push('\n', this.unit.repeat(depth + 1));
        this.node(c, depth + 1, out, preserve);
      }
      if (this.pretty) out.push('\n', this.unit.repeat(depth));
    }
    out.push(`</${el.name}>`);
  }
}
