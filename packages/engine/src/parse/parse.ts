import { printParseErrorCode, visit } from 'jsonc-parser';
import type { JsonArray, JsonObject, JsonValue } from '../types';
import { explainParseError, type JsonSyntaxError } from './explain';
import { LineIndex } from './line-index';

export interface ParseNote {
  code: 'big-integers' | 'json-lines' | 'byte-order-mark' | 'inexact-numbers';
  message: string;
  count?: number;
}

export interface ParseSuccess {
  ok: true;
  value: JsonValue;
  format: 'json' | 'json-lines';
  notes: ParseNote[];
}

export interface ParseFailure {
  ok: false;
  errors: JsonSyntaxError[];
}

export type ParseResult = ParseSuccess | ParseFailure;

export interface ParseOptions {
  /** Accept JSON Lines (one value per line) and return the values as an array. Default true. */
  allowJsonLines?: boolean;
  /** Maximum problems to report. Default 50. */
  maxErrors?: number;
}

const BOM = 0xfeff;

/**
 * Parses JSON text.
 *
 * The fast path is the native JSON.parse. Only when that fails do we run the
 * slower, error-tolerant scanner to report every problem with its line and
 * column. Integers too large for a JavaScript number are kept as strings so
 * no digits are silently lost.
 */
export function parseJson(input: string, options: ParseOptions = {}): ParseResult {
  const hasBom = input.charCodeAt(0) === BOM;
  const text = hasBom ? input.slice(1) : input;
  const shift = hasBom ? 1 : 0;
  const notes: ParseNote[] = [];

  if (!/\S/.test(text)) {
    return {
      ok: false,
      errors: [
        {
          code: 'empty',
          title: 'No JSON yet',
          explanation: 'Paste JSON, drop a .json file or open one from your computer.',
          offset: 0,
          length: 0,
          line: 1,
          column: 1,
        },
      ],
    };
  }

  let value: JsonValue;
  try {
    value = JSON.parse(text) as JsonValue;
  } catch {
    if (options.allowJsonLines !== false) {
      const lines = parseJsonLines(text);
      if (lines) {
        notes.push({ code: 'json-lines', message: `Read ${lines.values.length} JSON Lines records as an array.` });
        if (lines.bigIntegers > 0) notes.push(bigIntegerNote(lines.bigIntegers));
        return { ok: true, value: lines.values, format: 'json-lines', notes };
      }
    }
    return { ok: false, errors: collectErrors(text, options.maxErrors ?? 50, shift) };
  }

  if (mayContainUnsafeIntegers(text)) {
    const precise = parsePrecise(text);
    if (precise.bigIntegers > 0) {
      value = precise.value;
      notes.push(bigIntegerNote(precise.bigIntegers));
    }
  }
  return { ok: true, value, format: 'json', notes };
}

function bigIntegerNote(count: number): ParseNote {
  return {
    code: 'big-integers',
    count,
    message: `${count} ${count === 1 ? 'integer is' : 'integers are'} too large to store as a number without losing digits, so ${count === 1 ? 'it was' : 'they were'} kept as text.`,
  };
}

function parseJsonLines(text: string): { values: JsonArray; bigIntegers: number } | null {
  if (!text.includes('\n')) return null;
  const values: JsonArray = [];
  let bigIntegers = 0;
  for (const line of text.split('\n')) {
    if (!/\S/.test(line)) continue;
    try {
      if (mayContainUnsafeIntegers(line)) {
        const precise = parsePrecise(line);
        if (precise.errors > 0) return null;
        bigIntegers += precise.bigIntegers;
        values.push(precise.value);
      } else {
        values.push(JSON.parse(line) as JsonValue);
      }
    } catch {
      return null;
    }
  }
  return values.length >= 2 ? { values, bigIntegers } : null;
}

/** Cheap pre-check: any run of 16+ digits might be an integer beyond 2^53. */
function mayContainUnsafeIntegers(text: string): boolean {
  return /\d{16,}/.test(text);
}

function setProperty(target: JsonObject, key: string, value: JsonValue): void {
  // defineProperty keeps a key named "__proto__" as plain data, exactly like JSON.parse.
  Object.defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true });
}

/**
 * Number literals whose text differs from how JavaScript prints the parsed
 * number (`98.00`, `1e3`, big integers), keyed by the container holding them.
 * Lets a viewer show numbers exactly as written while the value stays plain JSON.
 */
export interface NumberText {
  /** Container → (key or index → literal text). */
  readonly inside: WeakMap<JsonObject | JsonArray, Map<string | number, string>>;
  /** Literal text when the whole document is one such number. */
  root?: string;
}

/** Same value as `parseJson` (big integers kept as text), plus the original text of non-canonical numbers. */
export function parseWithNumberText(text: string): { value: JsonValue; numberText: NumberText; errors: number } {
  const start = text.charCodeAt(0) === BOM ? 1 : 0;
  const numberText: NumberText = { inside: new WeakMap() };
  const result = parsePrecise(start ? text.slice(start) : text, numberText);
  return { value: result.value, numberText, errors: result.errors };
}

/** Builds the value with jsonc-parser so the raw text of each number is available. */
function parsePrecise(
  text: string,
  numberText?: NumberText,
): { value: JsonValue; bigIntegers: number; errors: number } {
  const stack: (JsonObject | JsonArray)[] = [];
  let root: JsonValue = null;
  let pendingKey = '';
  let bigIntegers = 0;
  let errors = 0;

  const add = (value: JsonValue) => {
    const top = stack[stack.length - 1];
    if (top === undefined) root = value;
    else if (Array.isArray(top)) top.push(value);
    else setProperty(top, pendingKey, value);
  };

  const remember = (raw: string) => {
    if (!numberText) return;
    const top = stack[stack.length - 1];
    if (top === undefined) {
      numberText.root = raw;
      return;
    }
    let map = numberText.inside.get(top);
    if (!map) numberText.inside.set(top, (map = new Map()));
    map.set(Array.isArray(top) ? top.length : pendingKey, raw);
  };

  visit(
    text,
    {
      onObjectBegin: () => {
        const object: JsonObject = {};
        add(object);
        stack.push(object);
      },
      onObjectProperty: (name) => {
        pendingKey = name;
      },
      onObjectEnd: () => {
        stack.pop();
      },
      onArrayBegin: () => {
        const array: JsonArray = [];
        add(array);
        stack.push(array);
      },
      onArrayEnd: () => {
        stack.pop();
      },
      onLiteralValue: (value: JsonValue, offset: number, length: number) => {
        if (typeof value === 'number') {
          const raw = text.slice(offset, offset + length);
          if (!Number.isSafeInteger(value) && /^-?\d+$/.test(raw)) {
            bigIntegers++;
            remember(raw);
            add(raw);
            return;
          }
          if (numberText && raw !== String(value)) remember(raw);
        }
        add(value);
      },
      onError: () => {
        errors++;
      },
    },
    { disallowComments: true, allowTrailingComma: false },
  );
  return { value: root, bigIntegers, errors };
}

function collectErrors(text: string, maxErrors: number, shift: number): JsonSyntaxError[] {
  const lines = new LineIndex(text);
  const errors: JsonSyntaxError[] = [];
  const seenLines = new Set<number>();

  visit(
    text,
    {
      onError: (code, offset, length) => {
        if (errors.length >= maxErrors) return;
        const error = explainParseError(text, printParseErrorCode(code), offset, length, lines);
        // Recovery after one mistake often reports a cascade on the same line; keep the first.
        if (seenLines.has(error.line)) return;
        seenLines.add(error.line);
        errors.push(error);
      },
    },
    { disallowComments: true, allowTrailingComma: false, allowEmptyContent: false },
  );

  if (errors.length === 0) {
    // JSON.parse rejected something the tolerant scanner accepted; report it generically.
    errors.push({
      code: 'unexpected-character',
      title: 'Invalid JSON',
      explanation: 'The browser could not parse this JSON.',
      offset: 0,
      length: 0,
      line: 1,
      column: 1,
    });
  }

  errors.sort((a, b) => a.offset - b.offset);
  if (shift === 0) return errors;
  return errors.map((error) => ({
    ...error,
    offset: error.offset + shift,
    fix: error.fix && {
      ...error.fix,
      edits: error.fix.edits.map((edit) => ({ ...edit, offset: edit.offset + shift })),
    },
  }));
}
