import type { QuickFix } from '../parse/explain';
import { LineIndex } from '../parse/line-index';

/**
 * A small, well-formedness-checking XML 1.0 parser. It runs anywhere (no DOM,
 * so it works inside a Web Worker) and keeps offsets so problems can be shown
 * at a line and column. It does not fetch or expand external entities and
 * does not validate against a DTD or schema.
 */

export interface XmlAttribute {
  name: string;
  value: string;
}

export interface XmlElement {
  type: 'element';
  name: string;
  attributes: XmlAttribute[];
  children: XmlNode[];
  /** Offset of the "<" that opens the start tag. */
  offset: number;
}

export interface XmlText {
  type: 'text';
  value: string;
}

export interface XmlCData {
  type: 'cdata';
  value: string;
}

export interface XmlComment {
  type: 'comment';
  value: string;
}

export interface XmlProcessingInstruction {
  type: 'pi';
  target: string;
  value: string;
}

export type XmlNode = XmlElement | XmlText | XmlCData | XmlComment | XmlProcessingInstruction;

export interface XmlDeclaration {
  version: string;
  encoding?: string;
  standalone?: string;
}

export interface XmlDocument {
  declaration: XmlDeclaration | null;
  /** The raw DOCTYPE text, e.g. `<!DOCTYPE note SYSTEM "note.dtd">`, kept but never resolved. */
  doctype: string | null;
  /** Everything at the top level, in order (comments, PIs and the root element). */
  children: XmlNode[];
  root: XmlElement;
}

export type XmlProblemCode =
  | 'empty'
  | 'no-root'
  | 'multiple-roots'
  | 'text-outside-root'
  | 'misplaced-declaration'
  | 'invalid-name'
  | 'unclosed-tag'
  | 'mismatched-tag'
  | 'unexpected-close-tag'
  | 'unclosed-start-tag'
  | 'duplicate-attribute'
  | 'unquoted-attribute'
  | 'missing-attribute-value'
  | 'missing-attribute-space'
  | 'lt-in-attribute'
  | 'unescaped-ampersand'
  | 'unknown-entity'
  | 'invalid-character-reference'
  | 'unclosed-comment'
  | 'double-hyphen-in-comment'
  | 'unclosed-cdata'
  | 'unclosed-pi'
  | 'unclosed-doctype'
  | 'unbound-prefix'
  | 'invalid-character'
  | 'unexpected-end';

export interface XmlSyntaxError {
  code: XmlProblemCode;
  title: string;
  explanation: string;
  offset: number;
  length: number;
  line: number;
  column: number;
  fix?: QuickFix;
}

export type XmlParseResult =
  | { ok: true; document: XmlDocument; notes: XmlParseNote[] }
  | { ok: false; errors: XmlSyntaxError[] };

export interface XmlParseNote {
  code: 'byte-order-mark' | 'doctype-ignored' | 'kept-unknown-entities';
  message: string;
}

const PREDEFINED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** XML names, a little more permissive than the spec's exact ranges (any non-ASCII letter is accepted). */
const NAME = /[A-Za-z_:À-˿Ͱ-ͽͿ-῿‌-‍⁰-↏Ⰰ-⿯、-퟿豈-﷏ﷰ-�][A-Za-z0-9_:.\-·À-˿̀-ͽͿ-῿‌-‍‿⁀⁰-↏Ⰰ-⿯、-퟿豈-﷏ﷰ-�]*/y;

/** Characters XML 1.0 forbids anywhere (C0 controls other than tab, LF and CR). */
const FORBIDDEN_CHAR = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/;

class XmlError extends Error {
  constructor(
    readonly code: XmlProblemCode,
    readonly title: string,
    readonly explanation: string,
    readonly offset: number,
    readonly length: number,
    readonly fix?: QuickFix,
  ) {
    super(title);
  }
}

function isSpace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function quoteFor(value: string): string {
  return value.includes('"') ? `'${value}'` : `"${value}"`;
}

export interface XmlParseOptions {
  /** Check that every namespace prefix is declared. Default true. */
  checkNamespaces?: boolean;
}

/** Parses XML text. Reports the first well-formedness problem, with its position and a fix when one is obvious. */
export function parseXml(input: string, options: XmlParseOptions = {}): XmlParseResult {
  const notes: XmlParseNote[] = [];
  const hasBom = input.charCodeAt(0) === 0xfeff;
  if (hasBom) notes.push({ code: 'byte-order-mark', message: 'The file starts with a byte order mark, which was ignored.' });
  const parser = new Parser(input, hasBom ? 1 : 0, options.checkNamespaces !== false, notes);
  try {
    const document = parser.parse();
    return { ok: true, document, notes };
  } catch (e) {
    if (!(e instanceof XmlError)) throw e;
    const lines = new LineIndex(input);
    const { line, column } = lines.position(e.offset);
    return {
      ok: false,
      errors: [
        {
          code: e.code,
          title: e.title,
          explanation: e.explanation,
          offset: e.offset,
          length: e.length,
          line,
          column,
          ...(e.fix ? { fix: e.fix } : {}),
        },
      ],
    };
  }
}

interface OpenElement {
  element: XmlElement;
  /** Namespace prefixes declared on this element. */
  prefixes: Set<string> | null;
}

class Parser {
  private pos: number;
  private hasDoctype = false;
  private keptUnknownEntity = false;

  constructor(
    private readonly text: string,
    start: number,
    private readonly checkNamespaces: boolean,
    private readonly notes: XmlParseNote[],
  ) {
    this.pos = start;
  }

  parse(): XmlDocument {
    const t = this.text;
    if (!/\S/.test(t)) {
      throw new XmlError('empty', 'No XML yet', 'Paste XML, drop an .xml file or open one from your computer.', 0, 0);
    }
    let declaration: XmlDeclaration | null = null;
    let doctype: string | null = null;
    const top: XmlNode[] = [];
    let root: XmlElement | null = null;

    if (t.startsWith('<?xml', this.pos) && isSpace(t.charCodeAt(this.pos + 5))) {
      declaration = this.readDeclaration();
    }

    while (this.pos < t.length) {
      const c = t.charCodeAt(this.pos);
      if (isSpace(c)) {
        this.pos++;
        continue;
      }
      if (c !== 60 /* < */) {
        const end = this.nextOf('<');
        const run = t.slice(this.pos, end).trimEnd();
        throw new XmlError(
          'text-outside-root',
          root ? 'Text after the root element' : 'Text before the root element',
          root
            ? 'An XML document has one root element, and everything else must be inside it. Move this text inside the root or delete it.'
            : 'XML must start with an element (or a declaration, comment or processing instruction). Move this text inside the root element or delete it.',
          this.pos,
          Math.min(run.length, 200),
          { label: 'Delete text', edits: [{ offset: this.pos, length: run.length, text: '' }] },
        );
      }
      if (t.startsWith('<!--', this.pos)) {
        top.push(this.readComment());
      } else if (t.startsWith('<?', this.pos)) {
        const at = this.pos;
        const pi = this.readPI();
        if (pi.target.toLowerCase() === 'xml') {
          throw new XmlError(
            'misplaced-declaration',
            'XML declaration not at the start',
            'The <?xml … ?> declaration is only allowed at the very beginning of the document, before anything else, including blank lines.',
            at,
            5,
          );
        }
        top.push(pi);
      } else if (t.startsWith('<!DOCTYPE', this.pos)) {
        if (root) throw new XmlError('unexpected-end', 'DOCTYPE after the root element', 'The DOCTYPE must come before the root element.', this.pos, 9);
        doctype = this.readDoctype();
      } else if (t.startsWith('<![CDATA[', this.pos)) {
        throw new XmlError('text-outside-root', 'CDATA outside the root element', 'CDATA sections are only allowed inside an element.', this.pos, 9);
      } else if (t.charCodeAt(this.pos + 1) === 47 /* / */) {
        const at = this.pos;
        const name = this.peekCloseName();
        throw new XmlError(
          'unexpected-close-tag',
          `Closing tag </${name}> has no opening tag`,
          `There is no open <${name}> element to close here. Delete the closing tag or add the matching opening tag.`,
          at,
          name.length + 3,
          { label: 'Delete closing tag', edits: [{ offset: at, length: this.closeTagLength(at), text: '' }] },
        );
      } else {
        if (root) {
          throw new XmlError(
            'multiple-roots',
            'More than one root element',
            `An XML document has exactly one root element, but <${root.name}> is already closed. Wrap both elements in a single parent element.`,
            this.pos,
            1,
          );
        }
        root = this.readElementTree();
        top.push(root);
      }
    }
    if (!root) {
      throw new XmlError('no-root', 'No root element', 'The document has no element. XML needs one root element that contains everything else.', 0, 0);
    }
    if (this.keptUnknownEntity) {
      this.notes.push({
        code: 'kept-unknown-entities',
        message: 'Entities defined in the DOCTYPE were not expanded and are kept as written (for example &copy;).',
      });
    }
    return { declaration, doctype, children: top, root };
  }

  // ---- helpers ------------------------------------------------------------

  private nextOf(s: string, from = this.pos): number {
    const i = this.text.indexOf(s, from);
    return i === -1 ? this.text.length : i;
  }

  private skipSpace(): void {
    while (this.pos < this.text.length && isSpace(this.text.charCodeAt(this.pos))) this.pos++;
  }

  private readName(what: string): string {
    NAME.lastIndex = this.pos;
    const m = NAME.exec(this.text);
    if (!m) {
      const ch = this.text.charAt(this.pos);
      if (this.pos >= this.text.length) this.unexpectedEnd();
      throw new XmlError(
        'invalid-name',
        `Invalid ${what}`,
        `"${ch}" can't start an XML ${what}. Names start with a letter, underscore or colon, and contain no spaces.`,
        this.pos,
        1,
      );
    }
    this.pos += m[0].length;
    return m[0];
  }

  private unexpectedEnd(): never {
    throw new XmlError('unexpected-end', 'Unexpected end of the document', 'The XML ends in the middle of a tag. Check that the last tag is complete.', this.text.length, 0);
  }

  private checkChars(from: number, to: number): void {
    const s = this.text.slice(from, to);
    const m = FORBIDDEN_CHAR.exec(s);
    if (m) {
      const code = m[0].charCodeAt(0).toString(16).toUpperCase().padStart(4, '0');
      throw new XmlError(
        'invalid-character',
        `Character U+${code} is not allowed in XML`,
        'XML 1.0 forbids most control characters. Delete it, or if it must be kept, encode the data (for example as Base64).',
        from + m.index,
        1,
        { label: 'Delete character', edits: [{ offset: from + m.index, length: 1, text: '' }] },
      );
    }
  }

  private peekCloseName(): string {
    NAME.lastIndex = this.pos + 2;
    return NAME.exec(this.text)?.[0] ?? '';
  }

  private closeTagLength(at: number): number {
    const end = this.text.indexOf('>', at);
    return end === -1 ? this.text.length - at : end + 1 - at;
  }

  // ---- prolog -------------------------------------------------------------

  private readDeclaration(): XmlDeclaration {
    const start = this.pos;
    const end = this.text.indexOf('?>', start);
    if (end === -1) {
      throw new XmlError('unclosed-pi', 'XML declaration is not closed', 'The <?xml … declaration must end with "?>".', start, 5, {
        label: 'Add ?>',
        edits: [{ offset: this.nextOf('\n', start), length: 0, text: '?>' }],
      });
    }
    const body = this.text.slice(start + 5, end);
    const attr = (name: string) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(body);
    const v = attr('version');
    if (!v) {
      throw new XmlError('invalid-name', 'XML declaration without a version', 'Write the declaration as <?xml version="1.0"?>, optionally with encoding="UTF-8".', start, end + 2 - start, {
        label: 'Use <?xml version="1.0"?>',
        edits: [{ offset: start, length: end + 2 - start, text: '<?xml version="1.0" encoding="UTF-8"?>' }],
      });
    }
    const e = attr('encoding');
    const s = attr('standalone');
    this.pos = end + 2;
    return {
      version: v[1] ?? v[2] ?? '1.0',
      ...(e ? { encoding: e[1] ?? e[2] } : {}),
      ...(s ? { standalone: s[1] ?? s[2] } : {}),
    };
  }

  private readDoctype(): string {
    const start = this.pos;
    let i = start + 9;
    let depth = 0;
    let quote = 0;
    for (; i < this.text.length; i++) {
      const c = this.text.charCodeAt(i);
      if (quote) {
        if (c === quote) quote = 0;
      } else if (c === 34 || c === 39) quote = c;
      else if (c === 91) depth++;
      else if (c === 93) depth--;
      else if (c === 62 && depth <= 0) break;
    }
    if (i >= this.text.length) {
      throw new XmlError('unclosed-doctype', 'DOCTYPE is not closed', 'The <!DOCTYPE declaration must end with ">".', start, 9);
    }
    this.pos = i + 1;
    this.hasDoctype = true;
    this.notes.push({ code: 'doctype-ignored', message: 'The DOCTYPE is kept but not used: external DTDs are never fetched and the document is not validated against it.' });
    return this.text.slice(start, this.pos);
  }

  // ---- misc nodes ---------------------------------------------------------

  private readComment(): XmlComment {
    const start = this.pos;
    const end = this.text.indexOf('-->', start + 4);
    if (end === -1) {
      throw new XmlError('unclosed-comment', 'Comment is not closed', 'A comment that starts with "<!--" must end with "-->".', start, 4, {
        label: 'Add -->',
        edits: [{ offset: this.text.length, length: 0, text: '-->' }],
      });
    }
    const value = this.text.slice(start + 4, end);
    const dd = value.indexOf('--');
    if (dd !== -1 || value.endsWith('-')) {
      const at = dd !== -1 ? start + 4 + dd : end - 1;
      throw new XmlError(
        'double-hyphen-in-comment',
        'Two hyphens inside a comment',
        'XML comments may not contain "--" or end with "-". Replace the hyphens or add a space between them.',
        at,
        dd !== -1 ? 2 : 1,
        dd !== -1 ? { label: 'Separate the hyphens', edits: [{ offset: at, length: 2, text: '- -' }] } : undefined,
      );
    }
    this.checkChars(start, end);
    this.pos = end + 3;
    return { type: 'comment', value };
  }

  private readPI(): XmlProcessingInstruction {
    const start = this.pos;
    this.pos += 2;
    const target = this.readName('processing instruction name');
    const end = this.text.indexOf('?>', this.pos);
    if (end === -1) {
      throw new XmlError('unclosed-pi', 'Processing instruction is not closed', `<?${target} … must end with "?>".`, start, target.length + 2);
    }
    const value = this.text.slice(this.pos, end).replace(/^\s+/, '');
    this.pos = end + 2;
    return { type: 'pi', target, value };
  }

  private readCData(): XmlCData {
    const start = this.pos;
    const end = this.text.indexOf(']]>', start + 9);
    if (end === -1) {
      throw new XmlError('unclosed-cdata', 'CDATA section is not closed', 'A section that starts with "<![CDATA[" must end with "]]>".', start, 9, {
        label: 'Add ]]>',
        edits: [{ offset: this.text.length, length: 0, text: ']]>' }],
      });
    }
    this.checkChars(start + 9, end);
    this.pos = end + 3;
    return { type: 'cdata', value: this.text.slice(start + 9, end).replace(/\r\n?/g, '\n') };
  }

  // ---- text and references ------------------------------------------------

  /** Decodes text between `from` and `to`, checking entity and character references. */
  private decode(from: number, to: number, inAttribute: boolean): string {
    const t = this.text;
    this.checkChars(from, to);
    // Literal line breaks become \n (and in attributes, tabs and breaks become a
    // space); characters written as references, like &#10;, are kept as they are.
    const literal = (s: string): string => {
      const n = s.replace(/\r\n?/g, '\n');
      return inAttribute ? n.replace(/[\t\n]/g, ' ') : n;
    };
    let amp = indexBefore(t, 38 /* & */, from, to);
    if (amp === -1 || amp >= to) return literal(t.slice(from, to));
    {
      let out = '';
      let last = from;
      while (amp !== -1 && amp < to) {
        out += literal(t.slice(last, amp));
        const semi = t.indexOf(';', amp);
        const ref = semi !== -1 && semi < to && semi - amp <= 40 ? t.slice(amp + 1, semi) : null;
        if (ref === null || !/^(#x[0-9A-Fa-f]+|#[0-9]+|[A-Za-z_:][\w.:-]*)$/.test(ref)) {
          throw new XmlError(
            'unescaped-ampersand',
            'Unescaped "&"',
            'In XML, "&" starts an entity like &amp; or &lt;. To write a literal ampersand, use &amp;.',
            amp,
            1,
            { label: 'Replace with &amp;', edits: [{ offset: amp, length: 1, text: '&amp;' }] },
          );
        }
        if (ref.startsWith('#')) {
          const code = ref[1] === 'x' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
          const valid =
            code === 9 || code === 10 || code === 13 || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff);
          if (!valid) {
            throw new XmlError(
              'invalid-character-reference',
              `&${ref}; is not an allowed character`,
              'This character reference points to a character XML does not allow.',
              amp,
              ref.length + 2,
              { label: 'Delete reference', edits: [{ offset: amp, length: ref.length + 2, text: '' }] },
            );
          }
          out += String.fromCodePoint(code);
        } else if (ref in PREDEFINED) {
          out += PREDEFINED[ref];
        } else if (this.hasDoctype) {
          // Defined (we assume) in the DTD, which we don't expand: keep it as written.
          this.keptUnknownEntity = true;
          out += `&${ref};`;
        } else {
          throw new XmlError(
            'unknown-entity',
            `Unknown entity &${ref};`,
            `XML only knows &amp; &lt; &gt; &quot; and &apos; (HTML names like &nbsp; aren't defined). Use a character reference such as &#160;, or the character itself.`,
            amp,
            ref.length + 2,
            HTML_ENTITIES[ref] !== undefined
              ? { label: `Replace with &#${HTML_ENTITIES[ref]};`, edits: [{ offset: amp, length: ref.length + 2, text: `&#${HTML_ENTITIES[ref]};` }] }
              : { label: 'Escape the &', edits: [{ offset: amp, length: 1, text: '&amp;' }] },
          );
        }
        last = semi + 1;
        amp = indexBefore(t, 38 /* & */, last, to);
      }
      return out + literal(t.slice(last, to));
    }
  }

  // ---- elements -----------------------------------------------------------

  /** Reads the root element and everything inside it, without recursion. */
  private readElementTree(): XmlElement {
    const t = this.text;
    const stack: OpenElement[] = [];
    const first = this.readStartTag(stack);
    if (first.selfClosing) return first.open.element;
    stack.push(first.open);

    while (stack.length) {
      const parent = stack[stack.length - 1]!;
      const lt = t.indexOf('<', this.pos);
      if (lt === -1) {
        // Text runs to the end: the open elements were never closed.
        if (this.pos < t.length) this.pushText(parent.element, this.pos, t.length);
        const names = stack.map((s) => s.element.name);
        const innermost = stack[stack.length - 1]!.element;
        throw new XmlError(
          'unclosed-tag',
          `<${innermost.name}> is never closed`,
          names.length > 1
            ? `The document ends while ${names.map((n) => `<${n}>`).reverse().join(', ')} are still open. Each opening tag needs a matching closing tag.`
            : `The document ends before </${innermost.name}>. Each opening tag needs a matching closing tag.`,
          innermost.offset,
          innermost.name.length + 1,
          { label: 'Add closing tags', edits: [{ offset: t.length, length: 0, text: names.map((n) => `</${n}>`).reverse().join('') }] },
        );
      }
      if (lt > this.pos) {
        const gt = t.indexOf('>', this.pos);
        if (gt !== -1 && gt < lt && t.slice(gt - 2, gt) === ']]') {
          throw new XmlError('invalid-character', '"]]>" is not allowed in text', 'The sequence "]]>" may only end a CDATA section. Write "]]&gt;" instead.', gt - 2, 3, {
            label: 'Replace with ]]&gt;',
            edits: [{ offset: gt, length: 1, text: '&gt;' }],
          });
        }
        this.pushText(parent.element, this.pos, lt);
        this.pos = lt;
      }
      const next = t.charCodeAt(lt + 1);
      if (next === 47 /* / */) {
        this.readEndTag(stack);
      } else if (next === 33 /* ! */) {
        if (t.startsWith('<!--', lt)) parent.element.children.push(this.readComment());
        else if (t.startsWith('<![CDATA[', lt)) parent.element.children.push(this.readCData());
        else if (t.startsWith('<!DOCTYPE', lt)) throw new XmlError('invalid-name', 'DOCTYPE inside an element', 'The DOCTYPE must come before the root element.', lt, 9);
        else throw new XmlError('invalid-name', 'Unexpected "<!"', 'Inside an element, "<!" can only start a comment (<!-- … -->) or a CDATA section (<![CDATA[ … ]]>).', lt, 2);
      } else if (next === 63 /* ? */) {
        const pi = this.readPI();
        if (pi.target.toLowerCase() === 'xml') {
          throw new XmlError('misplaced-declaration', 'XML declaration not at the start', 'The <?xml … ?> declaration is only allowed at the very beginning of the document.', lt, 5);
        }
        parent.element.children.push(pi);
      } else {
        NAME.lastIndex = lt + 1;
        if (!NAME.test(t)) {
          throw new XmlError(
            'invalid-name',
            'Unescaped "<" in text',
            'In XML, "<" always starts a tag. To write a literal less-than sign in text, use &lt;.',
            lt,
            1,
            { label: 'Replace with &lt;', edits: [{ offset: lt, length: 1, text: '&lt;' }] },
          );
        }
        const started = this.readStartTag(stack);
        parent.element.children.push(started.open.element);
        if (!started.selfClosing) stack.push(started.open);
      }
    }
    return first.open.element;
  }

  private pushText(element: XmlElement, from: number, to: number): void {
    const value = this.decode(from, to, false);
    const prev = element.children[element.children.length - 1];
    if (prev?.type === 'text') prev.value += value;
    else element.children.push({ type: 'text', value });
  }

  private readStartTag(stack: OpenElement[]): { open: OpenElement; selfClosing: boolean } {
    const t = this.text;
    const start = this.pos;
    this.pos++;
    const name = this.readName('element name');
    const attributes: XmlAttribute[] = [];
    let prefixes: Set<string> | null = null;
    const seen = new Set<string>();
    let selfClosing = false;

    for (;;) {
      const before = this.pos;
      this.skipSpace();
      if (this.pos >= t.length) {
        throw new XmlError('unclosed-start-tag', `Start tag <${name}> is not closed`, `The tag must end with ">" (or "/>" for an empty element).`, start, name.length + 1, {
          label: 'Add >',
          edits: [{ offset: t.length, length: 0, text: '>' }],
        });
      }
      const c = t.charCodeAt(this.pos);
      if (c === 62 /* > */) {
        this.pos++;
        break;
      }
      if (c === 47 /* / */ && t.charCodeAt(this.pos + 1) === 62) {
        this.pos += 2;
        selfClosing = true;
        break;
      }
      if (c === 60 /* < */) {
        throw new XmlError('unclosed-start-tag', `Start tag <${name}> is not closed`, `A new tag starts before <${name}> ends with ">".`, start, name.length + 1, {
          label: 'Add >',
          edits: [{ offset: this.trimBack(this.pos), length: 0, text: '>' }],
        });
      }
      if (this.pos === before && attributes.length > 0) {
        throw new XmlError('missing-attribute-space', 'Missing space between attributes', 'Separate attributes with a space, e.g. a="1" b="2".', this.pos, 1, {
          label: 'Add space',
          edits: [{ offset: this.pos, length: 0, text: ' ' }],
        });
      }
      const attrAt = this.pos;
      const attrName = this.readName('attribute name');
      if (seen.has(attrName)) {
        throw new XmlError('duplicate-attribute', `Attribute "${attrName}" appears twice`, `An element can't have the same attribute twice. Delete one of them.`, attrAt, attrName.length);
      }
      seen.add(attrName);
      this.skipSpace();
      if (t.charCodeAt(this.pos) !== 61 /* = */) {
        throw new XmlError(
          'missing-attribute-value',
          `Attribute "${attrName}" has no value`,
          'Every XML attribute needs a quoted value, e.g. checked="checked". HTML-style attributes without a value are not allowed.',
          attrAt,
          attrName.length,
          { label: `Add ="${attrName}"`, edits: [{ offset: attrAt + attrName.length, length: 0, text: `="${attrName}"` }] },
        );
      }
      this.pos++;
      this.skipSpace();
      const q = t.charCodeAt(this.pos);
      if (q !== 34 && q !== 39) {
        const m = /[^\s>"'/]+/y;
        m.lastIndex = this.pos;
        const raw = m.exec(t)?.[0] ?? '';
        throw new XmlError(
          'unquoted-attribute',
          `Value of "${attrName}" is not quoted`,
          'XML attribute values must be in double or single quotes.',
          this.pos,
          Math.max(raw.length, 1),
          raw ? { label: 'Add quotes', edits: [{ offset: this.pos, length: raw.length, text: quoteFor(raw) }] } : undefined,
        );
      }
      const valueStart = this.pos + 1;
      const valueEnd = t.indexOf(q === 34 ? '"' : "'", valueStart);
      if (valueEnd === -1) {
        throw new XmlError('unclosed-start-tag', `Value of "${attrName}" is not closed`, 'Add the closing quote after the attribute value.', this.pos, 1);
      }
      const lt = t.indexOf('<', valueStart);
      if (lt !== -1 && lt < valueEnd) {
        throw new XmlError('lt-in-attribute', '"<" in an attribute value', 'Attribute values may not contain "<". Write &lt; instead.', lt, 1, {
          label: 'Replace with &lt;',
          edits: [{ offset: lt, length: 1, text: '&lt;' }],
        });
      }
      const value = this.decode(valueStart, valueEnd, true);
      this.pos = valueEnd + 1;
      attributes.push({ name: attrName, value });
      if (attrName === 'xmlns' || attrName.startsWith('xmlns:')) {
        (prefixes ??= new Set()).add(attrName === 'xmlns' ? '' : attrName.slice(6));
      }
    }

    const element: XmlElement = { type: 'element', name, attributes, children: [], offset: start };
    const open: OpenElement = { element, prefixes };
    if (this.checkNamespaces) {
      this.checkPrefix(name, start + 1, stack, open);
      for (const a of attributes) {
        if (a.name.startsWith('xmlns')) continue;
        this.checkPrefix(a.name, start, stack, open);
      }
    }
    return { open, selfClosing };
  }

  private trimBack(at: number): number {
    let i = at;
    while (i > 0 && isSpace(this.text.charCodeAt(i - 1))) i--;
    return i;
  }

  private checkPrefix(name: string, offset: number, stack: OpenElement[], self: OpenElement): void {
    const colon = name.indexOf(':');
    if (colon <= 0) return;
    const prefix = name.slice(0, colon);
    if (prefix === 'xml' || prefix === 'xmlns') return;
    if (self.prefixes?.has(prefix)) return;
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i]!.prefixes?.has(prefix)) return;
    throw new XmlError(
      'unbound-prefix',
      `Namespace prefix "${prefix}" is not declared`,
      `"${name}" uses the prefix "${prefix}", but no xmlns:${prefix}="…" declares it on this element or a parent. Add the declaration to the root element.`,
      offset,
      name.length,
    );
  }

  private readEndTag(stack: OpenElement[]): void {
    const t = this.text;
    const start = this.pos;
    this.pos += 2;
    NAME.lastIndex = this.pos;
    const m = NAME.exec(t);
    const name = m?.[0] ?? '';
    if (!m) throw new XmlError('invalid-name', 'Invalid closing tag', 'A closing tag looks like </name>.', start, 2);
    this.pos += name.length;
    this.skipSpace();
    if (t.charCodeAt(this.pos) !== 62) {
      if (this.pos >= t.length) this.unexpectedEnd();
      throw new XmlError('unclosed-start-tag', `Closing tag </${name}> is not closed`, 'A closing tag ends with ">" and has no attributes.', start, name.length + 2, {
        label: 'Add >',
        edits: [{ offset: start + 2 + name.length, length: 0, text: '>' }],
      });
    }
    this.pos++;
    const open = stack[stack.length - 1]!;
    if (open.element.name === name) {
      stack.pop();
      return;
    }
    const outer = stack.findIndex((s) => s.element.name === name);
    if (outer !== -1) {
      // An inner element was never closed, e.g. <a><b></a>.
      const unclosed = stack[stack.length - 1]!.element;
      throw new XmlError(
        'unclosed-tag',
        `<${unclosed.name}> is not closed before </${name}>`,
        `Close <${unclosed.name}> with </${unclosed.name}> before closing <${name}>. Elements must close in the reverse order they opened.`,
        unclosed.offset,
        unclosed.name.length + 1,
        {
          label: `Add </${unclosed.name}>`,
          edits: [{ offset: start, length: 0, text: stack.slice(outer + 1).map((s) => `</${s.element.name}>`).reverse().join('') }],
        },
      );
    }
    throw new XmlError(
      'mismatched-tag',
      `Expected </${open.element.name}> but found </${name}>`,
      `The open element is <${open.element.name}>, so its closing tag must use the same name (XML names are case-sensitive).`,
      start,
      this.pos - start,
      { label: `Change to </${open.element.name}>`, edits: [{ offset: start, length: this.pos - start, text: `</${open.element.name}>` }] },
    );
  }
}

/** Index of a character in [from, to), or -1. Unlike indexOf, never scans past `to`. */
function indexBefore(t: string, code: number, from: number, to: number): number {
  for (let i = from; i < to; i++) if (t.charCodeAt(i) === code) return i;
  return -1;
}

/** Common HTML entity names, so a stray &nbsp; can be fixed in one click. */
const HTML_ENTITIES: Record<string, number> = {
  nbsp: 160,
  copy: 169,
  reg: 174,
  trade: 8482,
  euro: 8364,
  pound: 163,
  yen: 165,
  cent: 162,
  sect: 167,
  deg: 176,
  plusmn: 177,
  times: 215,
  divide: 247,
  hellip: 8230,
  mdash: 8212,
  ndash: 8211,
  lsquo: 8216,
  rsquo: 8217,
  ldquo: 8220,
  rdquo: 8221,
  laquo: 171,
  raquo: 187,
  bull: 8226,
  middot: 183,
  para: 182,
  frac12: 189,
  frac14: 188,
  frac34: 190,
};

/** Text content of a node and its descendants (comments and PIs excluded). */
export function xmlTextContent(node: XmlNode): string {
  if (node.type === 'text' || node.type === 'cdata') return node.value;
  if (node.type !== 'element') return '';
  let out = '';
  const stack: XmlNode[] = [node];
  while (stack.length) {
    const n = stack.pop()!;
    if (n.type === 'text' || n.type === 'cdata') out += n.value;
    else if (n.type === 'element') for (let i = n.children.length - 1; i >= 0; i--) stack.push(n.children[i]!);
  }
  return out;
}
