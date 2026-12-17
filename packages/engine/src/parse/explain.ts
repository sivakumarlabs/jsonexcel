import type { LineIndex } from './line-index';

export type SyntaxProblemCode =
  | 'empty'
  | 'missing-comma'
  | 'trailing-comma'
  | 'missing-colon'
  | 'single-quotes'
  | 'unquoted-key'
  | 'unquoted-value'
  | 'python-literal'
  | 'invalid-literal'
  | 'comment'
  | 'unclosed-string'
  | 'invalid-string-character'
  | 'invalid-escape'
  | 'invalid-number'
  | 'unexpected-end'
  | 'missing-close-brace'
  | 'missing-close-bracket'
  | 'extra-content'
  | 'expected-value'
  | 'expected-property'
  | 'unexpected-character';

/** Replace `length` characters at `offset` with `text`. Offsets refer to the original input. */
export interface TextEdit {
  offset: number;
  length: number;
  text: string;
}

export interface QuickFix {
  label: string;
  edits: TextEdit[];
}

export interface JsonSyntaxError {
  code: SyntaxProblemCode;
  /** Short headline, e.g. "Missing comma between properties". */
  title: string;
  /** One or two plain-English sentences explaining the rule and the fix. */
  explanation: string;
  offset: number;
  length: number;
  line: number;
  column: number;
  fix?: QuickFix;
}

const WHITESPACE = /\s/;
const UNKNOWN_TOKEN = /[^\s{}[\]",:/]+/y;
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$-]*$/;

const PYTHON_LITERALS: Record<string, string> = { True: 'true', False: 'false', None: 'null' };
const NON_JSON_LITERALS = new Set(['undefined', 'NaN', 'Infinity', '-Infinity']);

function previousSignificant(text: string, offset: number): number {
  let i = Math.min(offset, text.length) - 1;
  while (i >= 0 && WHITESPACE.test(text[i] ?? '')) i--;
  return i;
}

function nextSignificant(text: string, offset: number): number {
  let i = offset;
  while (i < text.length && WHITESPACE.test(text[i] ?? '')) i++;
  return i;
}

function unknownTokenAt(text: string, offset: number): string {
  UNKNOWN_TOKEN.lastIndex = offset;
  return UNKNOWN_TOKEN.exec(text)?.[0] ?? text.charAt(offset);
}

/** Text of a JSON string token starting at `offset`, or null. */
function stringTokenAt(text: string, offset: number): string | null {
  if (text[offset] !== '"') return null;
  for (let i = offset + 1; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') i++;
    else if (ch === '"') return text.slice(offset, i + 1);
    else if (ch === '\n') return null;
  }
  return null;
}

/** Finds a 'single-quoted' string on one line, honoring \' escapes. */
function singleQuotedAt(text: string, offset: number): string | null {
  for (let i = offset + 1; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') i++;
    else if (ch === "'") return text.slice(offset, i + 1);
    else if (ch === '\n') return null;
  }
  return null;
}

function singleToDoubleQuoted(token: string): string {
  const inner = token.slice(1, -1).replace(/\\'/g, "'").replace(/(?<!\\)"/g, '\\"');
  return `"${inner}"`;
}

function snippet(text: string, from: number, to: number, max = 40): string {
  const raw = text.slice(from, to).replace(/\s+/g, ' ').trim();
  return raw.length > max ? `…${raw.slice(raw.length - max)}` : raw;
}

function lineStart(text: string, offset: number): number {
  const index = text.lastIndexOf('\n', offset - 1);
  return index + 1;
}

const CONTROL_ESCAPES: Record<string, string> = { '\t': '\\t', '\n': '\\n', '\r': '\\r', '\b': '\\b', '\f': '\\f' };

interface Problem {
  code: SyntaxProblemCode;
  title: string;
  explanation: string;
  offset: number;
  length: number;
  fix?: QuickFix;
}

/**
 * Turns a raw jsonc-parser error (named by `printParseErrorCode`) into a
 * readable problem with an exact position and, where safe, a one-click fix.
 */
export function explainParseError(
  text: string,
  errorName: string,
  offset: number,
  length: number,
  lines: LineIndex,
): JsonSyntaxError {
  const problem = describe(text, errorName, offset, length);
  const { line, column } = lines.position(problem.offset);
  return { ...problem, line, column };
}

function describe(text: string, errorName: string, offset: number, length: number): Problem {
  const ch = text.charAt(offset);
  const prev = previousSignificant(text, offset);
  const prevChar = prev >= 0 ? text.charAt(prev) : '';
  const atEnd = offset >= text.length;

  // A comma directly before a closing bracket is the most common cause of several codes.
  if ((ch === '}' || ch === ']') && prevChar === ',' &&
      (errorName === 'PropertyNameExpected' || errorName === 'ValueExpected')) {
    return {
      code: 'trailing-comma',
      title: ch === '}' ? 'Trailing comma before closing brace' : 'Trailing comma before closing bracket',
      explanation:
        ch === '}'
          ? "The last property in an object can't be followed by a comma."
          : "The last item in an array can't be followed by a comma.",
      offset: prev,
      length: 1,
      fix: { label: 'Remove comma', edits: [{ offset: prev, length: 1, text: '' }] },
    };
  }

  switch (errorName) {
    case 'InvalidCommentToken':
      return {
        code: 'comment',
        title: "Comments aren't allowed in JSON",
        explanation: 'JSON has no comment syntax. Remove the // or /* */ comment, or move the note into a property such as "_comment".',
        offset,
        length,
        fix: { label: 'Remove comment', edits: [{ offset, length, text: '' }] },
      };

    case 'UnexpectedEndOfComment':
      return {
        code: 'comment',
        title: 'Unclosed comment',
        explanation: "A /* comment is never closed, and comments aren't allowed in JSON anyway. Remove it.",
        offset,
        length,
      };

    case 'InvalidSymbol':
      return describeSymbol(text, offset, length);

    case 'InvalidNumberFormat':
    case 'UnexpectedEndOfNumber':
      return {
        code: 'invalid-number',
        title: 'Invalid number',
        explanation:
          'JSON numbers are plain decimals such as 42, -3.5 or 1e6: no leading zeros, no leading + sign, and at least one digit after a decimal point.',
        offset,
        length: Math.max(length, 1),
      };

    case 'PropertyNameExpected':
      return {
        code: 'expected-property',
        title: 'Expected a property name',
        explanation: 'Inside an object, each entry starts with a property name in double quotes, followed by a colon and a value.',
        offset,
        length: Math.max(length, 1),
      };

    case 'ValueExpected':
      if (atEnd) return unexpectedEnd(text);
      return {
        code: 'expected-value',
        title: 'Expected a value',
        explanation:
          ch === ',' || ch === '}' || ch === ']'
            ? 'A value is missing here. Each property and array item needs a value: a string, number, object, array, true, false or null.'
            : 'A value must be a string in double quotes, a number, an object, an array, true, false or null.',
        offset,
        length: Math.max(length, 1),
      };

    case 'ColonExpected': {
      const insertAt = prev + 1;
      return {
        code: 'missing-colon',
        title: 'Missing colon after property name',
        explanation: 'Each property name must be followed by a colon and then its value, as in "name": "Ada".',
        offset: insertAt,
        length: 0,
        fix: { label: 'Add colon', edits: [{ offset: insertAt, length: 0, text: ':' }] },
      };
    }

    case 'CommaExpected': {
      const insertAt = prev + 1;
      const before = snippet(text, lineStart(text, insertAt), insertAt);
      const key = stringTokenAt(text, offset);
      const isKey = key !== null && text.charAt(nextSignificant(text, offset + key.length)) === ':';
      const found = key ?? unknownTokenAt(text, offset);
      return {
        code: 'missing-comma',
        title: isKey ? 'Missing comma between properties' : 'Missing comma between values',
        explanation: isKey
          ? `After ${before} the parser found another key, ${found}. In JSON, each property in an object must be separated by a comma.`
          : `After ${before} the parser found ${found}. In JSON, items and properties must be separated by commas.`,
        offset: insertAt,
        length: 0,
        fix: { label: 'Add comma', edits: [{ offset: insertAt, length: 0, text: ',' }] },
      };
    }

    case 'CloseBraceExpected':
      if (atEnd) {
        return {
          code: 'missing-close-brace',
          title: 'Object is never closed',
          explanation: 'An object opened with { is missing its closing }. The file may have been cut off.',
          offset: text.length,
          length: 0,
          fix: { label: 'Add }', edits: [{ offset: text.length, length: 0, text: '}' }] },
        };
      }
      return {
        code: 'missing-close-brace',
        title: 'Expected a comma or }',
        explanation: 'After a property value, an object continues with a comma and the next property, or ends with }.',
        offset,
        length: Math.max(length, 1),
      };

    case 'CloseBracketExpected':
      if (atEnd) {
        return {
          code: 'missing-close-bracket',
          title: 'Array is never closed',
          explanation: 'An array opened with [ is missing its closing ]. The file may have been cut off.',
          offset: text.length,
          length: 0,
          fix: { label: 'Add ]', edits: [{ offset: text.length, length: 0, text: ']' }] },
        };
      }
      return {
        code: 'missing-close-bracket',
        title: 'Expected a comma or ]',
        explanation: 'After an item, an array continues with a comma and the next item, or ends with ].',
        offset,
        length: Math.max(length, 1),
      };

    case 'EndOfFileExpected':
      return {
        code: 'extra-content',
        title: 'Unexpected content after the JSON ends',
        explanation:
          'A JSON document holds one value, but more content follows it. If the file has one JSON value per line, it is JSON Lines (NDJSON); otherwise wrap the values in [ ] and separate them with commas.',
        offset,
        length: Math.max(length, 1),
      };

    case 'UnexpectedEndOfString': {
      const end = offset + length;
      return {
        code: 'unclosed-string',
        title: 'String is never closed',
        explanation: 'A string is missing its closing double quote. Strings must also stay on one line; write line breaks as \\n.',
        offset,
        length,
        fix: { label: 'Add closing quote', edits: [{ offset: end, length: 0, text: '"' }] },
      };
    }

    case 'InvalidCharacter': {
      let at = offset;
      for (let i = offset; i < offset + length; i++) {
        if (text.charCodeAt(i) < 0x20) {
          at = i;
          break;
        }
      }
      const raw = text.charAt(at);
      const escape = CONTROL_ESCAPES[raw] ?? `\\u${raw.charCodeAt(0).toString(16).padStart(4, '0')}`;
      return {
        code: 'invalid-string-character',
        title: raw === '\t' ? 'Raw tab inside a string' : 'Control character inside a string',
        explanation: `Strings can't contain raw tabs, line breaks or other control characters. Write it as ${escape} instead.`,
        offset: at,
        length: 1,
        fix: { label: `Replace with ${escape}`, edits: [{ offset: at, length: 1, text: escape }] },
      };
    }

    case 'InvalidEscapeCharacter': {
      const bad = text.slice(offset, offset + length).search(/\\(?!["\\/bfnrtu])/);
      const at = bad >= 0 ? offset + bad : offset;
      return {
        code: 'invalid-escape',
        title: 'Invalid escape sequence',
        explanation:
          'A backslash in a string must start an escape such as \\n, \\" or \\\\. For a literal backslash (common in Windows paths), write \\\\.',
        offset: at,
        length: 2,
        fix: bad >= 0 ? { label: 'Escape the backslash', edits: [{ offset: at, length: 1, text: '\\\\' }] } : undefined,
      };
    }

    case 'InvalidUnicode':
      return {
        code: 'invalid-escape',
        title: 'Invalid \\u escape',
        explanation: '\\u must be followed by exactly four hexadecimal digits, as in \\u00e9.',
        offset,
        length: Math.max(length, 1),
      };

    default:
      return {
        code: 'unexpected-character',
        title: 'Unexpected character',
        explanation: 'The parser could not read the JSON at this position.',
        offset,
        length: Math.max(length, 1),
      };
  }
}

function unexpectedEnd(text: string): Problem {
  return {
    code: 'unexpected-end',
    title: 'JSON ends unexpectedly',
    explanation: 'The document stops before a value is complete. The file may have been cut off while copying or downloading.',
    offset: text.length,
    length: 0,
  };
}

function describeSymbol(text: string, offset: number, length: number): Problem {
  const ch = text.charAt(offset);

  if (ch === "'") {
    const token = singleQuotedAt(text, offset);
    return {
      code: 'single-quotes',
      title: 'Single quotes around a string',
      explanation: 'JSON only allows double quotes. Common when copying from JavaScript or Python.',
      offset,
      length: token?.length ?? length,
      fix: token
        ? { label: 'Use double quotes', edits: [{ offset, length: token.length, text: singleToDoubleQuoted(token) }] }
        : undefined,
    };
  }

  const word = text.slice(offset, offset + length) || unknownTokenAt(text, offset);
  const python = PYTHON_LITERALS[word];
  if (python) {
    return {
      code: 'python-literal',
      title: `${word} is not valid JSON`,
      explanation: `JSON writes true, false and null in lowercase. Python's ${word} becomes ${python}.`,
      offset,
      length: word.length,
      fix: { label: `Replace with ${python}`, edits: [{ offset, length: word.length, text: python }] },
    };
  }

  if (NON_JSON_LITERALS.has(word)) {
    return {
      code: 'invalid-literal',
      title: `${word} is not valid JSON`,
      explanation: `JSON has no ${word}. Use null for a missing value, or a string if you need to keep the text.`,
      offset,
      length: word.length,
      fix: { label: 'Replace with null', edits: [{ offset, length: word.length, text: 'null' }] },
    };
  }

  if (IDENTIFIER.test(word)) {
    const isKey = text.charAt(nextSignificant(text, offset + word.length)) === ':';
    return {
      code: isKey ? 'unquoted-key' : 'unquoted-value',
      title: isKey ? 'Property name without quotes' : 'Text value without quotes',
      explanation: isKey
        ? 'JSON property names must be wrapped in double quotes, as in "name": "Ada".'
        : 'Text values must be wrapped in double quotes. Only numbers, true, false and null go without quotes.',
      offset,
      length: word.length,
      fix: { label: 'Add quotes', edits: [{ offset, length: word.length, text: JSON.stringify(word) }] },
    };
  }

  return {
    code: 'unexpected-character',
    title: `Unexpected ${JSON.stringify(word.length > 20 ? `${word.slice(0, 20)}…` : word)}`,
    explanation: 'This is not valid JSON syntax. Values must be strings in double quotes, numbers, objects, arrays, true, false or null.',
    offset,
    length: Math.max(word.length, 1),
  };
}

/**
 * A problem at a place in some source text (JSON, XML, CSV, a schema…), in
 * the shape the problems list shows: every parser's errors fit it.
 */
export interface SourceProblem {
  code: string;
  title: string;
  explanation: string;
  offset: number;
  length: number;
  line: number;
  column: number;
  fix?: QuickFix;
}

export function applyEdits(text: string, edits: readonly TextEdit[]): string {
  const sorted = [...edits].sort((a, b) => b.offset - a.offset);
  let out = text;
  for (const edit of sorted) {
    out = out.slice(0, edit.offset) + edit.text + out.slice(edit.offset + edit.length);
  }
  return out;
}
