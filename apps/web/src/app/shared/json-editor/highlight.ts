/**
 * Syntax colouring for the editor: a lenient lexer for JSON and XML that
 * never fails on broken input (the editor shows whatever is typed), works one
 * line at a time and carries what it needs across lines (XML comments, tags
 * and attribute values, JSON block comments). Tokens are plain text with a
 * class name; the editor renders them as text, never as HTML.
 */

export type Syntax = 'json' | 'xml';

/** k key, s string, n number, b true/false/null, p punctuation, c comment, t XML tag name, a XML attribute name, e entity. */
export type TokenClass = '' | 'k' | 's' | 'n' | 'b' | 'p' | 'c' | 't' | 'a' | 'e';

export interface Token {
  readonly t: string;
  readonly c: TokenClass;
}

/** The lexer's state at the start of a line. */
export enum State {
  Text = 0,
  /** JSON: inside a block comment. */
  Comment = 1,
  /** XML: inside a tag, after its name. */
  Tag = 2,
  /** XML: inside a "double-quoted" attribute value. */
  ValueDq = 3,
  /** XML: inside a 'single-quoted' attribute value. */
  ValueSq = 4,
  /** XML: inside <!-- ... -->. */
  XmlComment = 5,
  /** XML: inside <![CDATA[ ... ]]>. */
  Cdata = 6,
  /** XML: inside <? ... ?> or <!DOCTYPE ... >. */
  Decl = 7,
}

/** Guesses the language from the first character that isn't white space. */
export function detectSyntax(text: string): Syntax | null {
  const m = /\S/.exec(text.length > 4096 ? text.slice(0, 4096) : text);
  if (!m) return null;
  const ch = m[0];
  if (ch === '{' || ch === '[') return 'json';
  if (ch === '<') return 'xml';
  return null;
}

/** Offsets where each line starts, and the longest line's length. */
export function lineStarts(text: string): { starts: Int32Array; longest: number } {
  let n = 1;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) n++;
  const starts = new Int32Array(n);
  let longest = 0;
  let line = 1;
  let prev = 0;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) {
    if (i - prev > longest) longest = i - prev;
    starts[line++] = prev = i + 1;
  }
  if (text.length - prev > longest) longest = text.length - prev;
  return { starts, longest };
}

const WORD = /[A-Za-z_$][\w$.-]*/y;
const NUMBER = /-?(?:\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)/y;
const XML_NAME = /[^\s<>/=!?"']+/y;
const ENTITY = /&(?:#\d+|#x[0-9A-Fa-f]+|[A-Za-z_][\w.-]*);/y;

function match(re: RegExp, line: string, at: number): number {
  re.lastIndex = at;
  return re.test(line) ? re.lastIndex : -1;
}

/** Whether the next character after white space is a colon (the token before it is a key). */
function beforeColon(line: string, at: number): boolean {
  while (at < line.length && (line[at] === ' ' || line[at] === '\t')) at++;
  return line[at] === ':';
}

/** One JSON line. Also colours what Repair accepts: comments, 'single quotes' and bare keys. */
function jsonLine(line: string, state: State, out: Token[] | null): State {
  const push = (t: string, c: TokenClass) => {
    if (out && t) out.push({ t, c });
  };
  let i = 0;
  let plain = 0;
  const flush = (to: number) => {
    if (to > plain) push(line.slice(plain, to), '');
  };
  if (state === State.Comment) {
    const end = line.indexOf('*/');
    if (end === -1) {
      push(line, 'c');
      return State.Comment;
    }
    push(line.slice(0, end + 2), 'c');
    i = plain = end + 2;
  }
  while (i < line.length) {
    const ch = line[i];
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j += line[j] === '\\' ? 2 : 1;
      j = Math.min(line.length, j + 1);
      flush(i);
      push(line.slice(i, j), beforeColon(line, j) ? 'k' : 's');
      i = plain = j;
    } else if (ch === '/' && line[i + 1] === '/') {
      flush(i);
      push(line.slice(i), 'c');
      return State.Text;
    } else if (ch === '/' && line[i + 1] === '*') {
      flush(i);
      const end = line.indexOf('*/', i + 2);
      if (end === -1) {
        push(line.slice(i), 'c');
        return State.Comment;
      }
      push(line.slice(i, end + 2), 'c');
      i = plain = end + 2;
    } else if (ch === '-' || ch === '.' || (ch >= '0' && ch <= '9')) {
      const j = match(NUMBER, line, i);
      if (j === -1) {
        i++;
        continue;
      }
      flush(i);
      push(line.slice(i, j), 'n');
      i = plain = j;
    } else if (ch === '{' || ch === '}' || ch === '[' || ch === ']' || ch === ':' || ch === ',') {
      flush(i);
      push(ch, 'p');
      i = plain = i + 1;
    } else if (/[A-Za-z_$]/.test(ch)) {
      const j = match(WORD, line, i);
      const word = line.slice(i, j);
      const c: TokenClass = beforeColon(line, j) ? 'k' : word === 'true' || word === 'false' || word === 'null' ? 'b' : '';
      if (c) {
        flush(i);
        push(word, c);
        plain = j;
      }
      i = j;
    } else {
      i++;
    }
  }
  flush(line.length);
  return State.Text;
}

/** Runs to `close` (or the end of the line) in one class; returns the index after it, or -1. */
function until(line: string, at: number, close: string, c: TokenClass, push: (t: string, c: TokenClass) => void): number {
  const end = line.indexOf(close, at);
  if (end === -1) {
    push(line.slice(at), c);
    return -1;
  }
  push(line.slice(at, end + close.length), c);
  return end + close.length;
}

/** One XML line. */
function xmlLine(line: string, state: State, out: Token[] | null): State {
  const push = (t: string, c: TokenClass) => {
    if (out && t) out.push({ t, c });
  };
  let i = 0;
  const value = (quote: string, at: number): number => until(line, at, quote, 's', push);
  while (i < line.length) {
    switch (state) {
      case State.XmlComment: {
        const j = until(line, i, '-->', 'c', push);
        if (j === -1) return state;
        i = j;
        state = State.Text;
        break;
      }
      case State.Decl: {
        const j = until(line, i, '>', 'p', push);
        if (j === -1) return state;
        i = j;
        state = State.Text;
        break;
      }
      case State.Cdata: {
        const end = line.indexOf(']]>', i);
        if (end === -1) {
          push(line.slice(i), '');
          return state;
        }
        push(line.slice(i, end), '');
        push(']]>', 'p');
        i = end + 3;
        state = State.Text;
        break;
      }
      case State.ValueDq:
      case State.ValueSq: {
        const j = value(state === State.ValueDq ? '"' : "'", i);
        if (j === -1) return state;
        i = j;
        state = State.Tag;
        break;
      }
      case State.Tag: {
        const ch = line[i];
        if (ch === '>' || (ch === '/' && line[i + 1] === '>') || (ch === '?' && line[i + 1] === '>')) {
          const t = ch === '>' ? '>' : ch + '>';
          push(t, 'p');
          i += t.length;
          state = State.Text;
        } else if (ch === '"' || ch === "'") {
          push(ch, 's');
          const j = value(ch, i + 1);
          if (j === -1) return ch === '"' ? State.ValueDq : State.ValueSq;
          i = j;
        } else if (ch === '=') {
          push(ch, 'p');
          i++;
        } else if (ch === ' ' || ch === '\t') {
          let j = i;
          while (j < line.length && (line[j] === ' ' || line[j] === '\t')) j++;
          push(line.slice(i, j), '');
          i = j;
        } else {
          const j = match(XML_NAME, line, i);
          const to = j === -1 ? i + 1 : j;
          push(line.slice(i, to), j === -1 ? '' : 'a');
          i = to;
        }
        break;
      }
      default: {
        const lt = line.indexOf('<', i);
        const amp = line.indexOf('&', i);
        const next = lt === -1 ? amp : amp === -1 ? lt : Math.min(lt, amp);
        if (next === -1) {
          push(line.slice(i), '');
          return State.Text;
        }
        push(line.slice(i, next), '');
        i = next;
        if (line[i] === '&') {
          const j = match(ENTITY, line, i);
          push(line.slice(i, j === -1 ? i + 1 : j), j === -1 ? '' : 'e');
          i = j === -1 ? i + 1 : j;
        } else if (line.startsWith('<!--', i)) {
          state = State.XmlComment;
        } else if (line.startsWith('<![CDATA[', i)) {
          push('<![CDATA[', 'p');
          i += 9;
          state = State.Cdata;
        } else if (line[i + 1] === '?' || line[i + 1] === '!') {
          state = State.Decl;
        } else {
          const open = line[i + 1] === '/' ? '</' : '<';
          push(open, 'p');
          i += open.length;
          const j = match(XML_NAME, line, i);
          if (j !== -1) {
            push(line.slice(i, j), 't');
            i = j;
          }
          state = State.Tag;
        }
      }
    }
  }
  return state;
}

/** Tokens of one line, and the state the next line starts in. */
export function tokenizeLine(syntax: Syntax, line: string, state: State): { tokens: Token[]; next: State } {
  const tokens: Token[] = [];
  const next = syntax === 'json' ? jsonLine(line, state, tokens) : xmlLine(line, state, tokens);
  return { tokens, next };
}

/** The state after a line, without building tokens. */
export function stateAfter(syntax: Syntax, line: string, state: State): State {
  return syntax === 'json' ? jsonLine(line, state, null) : xmlLine(line, state, null);
}

/**
 * Line start states for one document, worked out as far as asked and kept:
 * scrolling down only lexes the lines it hasn't seen yet.
 */
export class LineStates {
  private readonly states: State[] = [State.Text];
  /** JSON without block comments needs no state at all. */
  private readonly flat: boolean;

  constructor(
    private readonly syntax: Syntax,
    private readonly text: string,
    private readonly starts: Int32Array,
  ) {
    this.flat = syntax === 'json' && !text.includes('/*');
  }

  get count(): number {
    return this.starts.length;
  }

  /** The state line `index` (0-based) starts in. */
  at(index: number): State {
    if (this.flat) return State.Text;
    for (let i = this.states.length; i <= index; i++) this.states.push(stateAfter(this.syntax, this.line(i - 1), this.states[i - 1]));
    return this.states[index];
  }

  line(index: number): string {
    const start = this.starts[index];
    const end = index + 1 < this.starts.length ? this.starts[index + 1] - 1 : this.text.length;
    return this.text.slice(start, end);
  }
}
