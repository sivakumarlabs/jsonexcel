import type { JsonSyntaxError } from '../parse/explain';
import { parseJson, parseWithNumberText, type NumberText } from '../parse/parse';
import type { JsonArray, JsonObject, JsonValue } from '../types';

export interface JsonToYamlOptions {
  /** Spaces per level (YAML doesn't allow tabs). Default 2. */
  indent?: 2 | 4;
  /** Indent "- " items under their key (true, default) or align them with it (Kubernetes style). */
  indentLists?: boolean;
  /** Quote every string, not only the ones YAML would otherwise read as something else. */
  quoteAll?: boolean;
  /** Write text with line breaks as a | block (default) instead of one quoted line. */
  blockText?: boolean;
  /** Start with "---". */
  documentStart?: boolean;
}

export type JsonToYamlResult = { ok: true; text: string; notes: string[] } | { ok: false; errors: JsonSyntaxError[] };

const KEY_STYLE = { quoteAll: false, blockText: false };

/** YAML can't read an implicit key longer than this; longer keys are written as "? key". */
const MAX_IMPLICIT_KEY = 1000;

interface Style {
  unit: string;
  indentLists: boolean;
  quoteAll: boolean;
  blockText: boolean;
  numbers: NumberText;
}

/**
 * Converts JSON text to YAML (block style). Numbers keep their exact digits,
 * and strings YAML would read as something else ("yes", "1.0", "2024-01-15",
 * "null"…) are quoted, so the YAML reads back as the same data.
 */
export function jsonToYaml(text: string, options: JsonToYamlOptions = {}): JsonToYamlResult {
  const checked = parseJson(text, { allowJsonLines: false });
  if (!checked.ok) return checked;
  const style: Style = {
    unit: ' '.repeat(options.indent === 4 ? 4 : 2),
    indentLists: options.indentLists ?? true,
    quoteAll: options.quoteAll ?? false,
    blockText: options.blockText ?? true,
    numbers: { inside: new WeakMap() },
  };
  const notes: string[] = [];
  const big = checked.notes.find((n) => n.code === 'big-integers');
  if (big?.count) {
    notes.push(
      `${big.count} ${big.count === 1 ? 'integer is' : 'integers are'} larger than many YAML readers store exactly. ${big.count === 1 ? 'It is' : 'They are'} written with every digit.`,
    );
  }
  const out: string[] = options.documentStart ? ['---'] : [];
  try {
    const { value, numberText } = parseWithNumberText(text);
    style.numbers = numberText;
    const root = scalar(value, numberText.root, style, style.unit, false);
    if (root !== null) out.push(root);
    else if (Array.isArray(value)) writeSequence(value, '', style, out);
    else writeMapping(value as JsonObject, '', style, out);
  } catch (error) {
    if (error instanceof RangeError) {
      return {
        ok: false,
        errors: [
          {
            code: 'unexpected-character',
            title: 'Too deeply nested to convert',
            explanation: 'This document is nested more deeply than the browser can convert.',
            offset: 0,
            length: 0,
            line: 1,
            column: 1,
          },
        ],
      };
    }
    throw error;
  }
  return { ok: true, text: `${out.join('\n')}\n`, notes };
}

function writeMapping(obj: JsonObject, ind: string, style: Style, out: string[]): void {
  const numbers = style.numbers.inside.get(obj);
  for (const key of Object.keys(obj)) {
    const v = obj[key] as JsonValue;
    // Keys are quoted only when they must be, whatever the option for values.
    const keyText = yamlString(key, KEY_STYLE, '', true);
    const explicit = keyText.length > MAX_IMPLICIT_KEY;
    const inline = scalar(v, numbers?.get(key), style, ind + style.unit, false);
    if (explicit) {
      out.push(`${ind}? ${keyText}`);
      if (inline !== null) out.push(`${ind}: ${inline}`);
      else nested(v, ind, `${ind}: `, style, out);
    } else if (inline !== null) {
      out.push(`${ind}${keyText}: ${inline}`);
    } else {
      out.push(`${ind}${keyText}:`);
      if (Array.isArray(v)) writeSequence(v, style.indentLists ? ind + style.unit : ind, style, out);
      else writeMapping(v as JsonObject, ind + style.unit, style, out);
    }
  }
}

function writeSequence(arr: JsonArray, ind: string, style: Style, out: string[]): void {
  const numbers = style.numbers.inside.get(arr);
  arr.forEach((v, i) => {
    const inline = scalar(v, numbers?.get(i), style, ind + '  ', false);
    if (inline !== null) out.push(`${ind}- ${inline}`);
    else nested(v, ind, `${ind}- `, style, out);
  });
}

/**
 * Writes a non-empty collection whose first line starts after `lead`
 * ("- " or ": "): its lines are indented two past `ind`, then the first
 * line's indent is replaced by the lead ("- name: Ada", "- - 1").
 */
function nested(v: JsonValue, ind: string, lead: string, style: Style, out: string[]): void {
  const start = out.length;
  const inner = `${ind}  `;
  if (Array.isArray(v)) writeSequence(v, inner, style, out);
  else writeMapping(v as JsonObject, inner, style, out);
  out[start] = lead + (out[start] as string).slice(inner.length);
}

/** One-line text for a scalar or an empty collection; null for a collection to write as a block. */
function scalar(v: JsonValue, numberText: string | undefined, style: Style, blockIndent: string, key: boolean): string | null {
  if (numberText !== undefined) return yamlNumber(numberText);
  if (v === null) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return yamlNumber(String(v));
  if (typeof v === 'string') return yamlString(v, style, blockIndent, key);
  if (Array.isArray(v)) return v.length ? null : '[]';
  return Object.keys(v).length ? null : '{}';
}

/**
 * A JSON number as YAML that both YAML 1.2 and 1.1 readers (PyYAML…) read as a
 * number: 1.1 needs a dot and a signed exponent, so "1e3" becomes "1.0e+3".
 */
export function yamlNumber(text: string): string {
  const m = /^(-?\d+)(\.\d+)?([eE])([-+]?)(\d+)$/.exec(text);
  if (!m) return text;
  return `${m[1]}${m[2] ?? '.0'}${m[3]}${m[4] || '+'}${m[5]}`;
}

/** A string as YAML: plain when that reads back as the same string, else a | block or double quotes. */
export function yamlString(s: string, style: Pick<Style, 'quoteAll' | 'blockText'>, blockIndent: string, key = false): string {
  if (!style.quoteAll && isPlainSafe(s)) return s;
  if (!key && style.blockText && s.includes('\n')) {
    const block = literalBlock(s, blockIndent);
    if (block !== null) return block;
  }
  return doubleQuoted(s);
}

/** Characters YAML can't hold unescaped, or that some readers treat as line breaks. */
const UNPRINTABLE =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029\ufeff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
/** First characters with a meaning in YAML. */
const INDICATOR = /^[-?:,[\]{}#&*!|>'"%@`\s]/;
/** Words YAML 1.1 or 1.2 reads as null or a boolean. */
const RESERVED = /^(?:null|~|true|false|yes|no|on|off|y|n|<<|=)$/i;
const SPECIAL_FLOAT = /^[-+]?\.(?:inf|nan)$/i;
const NUMBER_LIKE = [
  /^[-+]?(?:\d[\d_]*)?(?:\.[\d_]*)?(?:[eE][-+]?\d+)?$/, // 12, 1_000, 1.5, .5, 1e3 (checked for a digit below)
  /^[-+]?0[xob][\da-f_]+$/i, // 0x1F, 0o17, 0b101
  /^[-+]?\d[\d_]*(?::[0-5]?\d)+(?:\.[\d_]*)?$/, // 1:30 (YAML 1.1 base 60)
  /^\d{4}-\d{1,2}-\d{1,2}(?:[Tt\s]|$)/, // dates and timestamps
];

function isPlainSafe(s: string): boolean {
  if (s === '' || s.length > MAX_IMPLICIT_KEY) return false;
  if (INDICATOR.test(s) || /\s$/.test(s)) return false;
  if (s.includes('\n') || s.includes('\t') || s.includes('\r') || UNPRINTABLE.test(s)) return false;
  if (s.includes(': ') || s.includes(' #') || s.endsWith(':')) return false;
  if (RESERVED.test(s) || SPECIAL_FLOAT.test(s) || s.startsWith('...')) return false;
  if (/\d/.test(s) && NUMBER_LIKE.some((re) => re.test(s))) return false;
  return true;
}

/** A | block for text with line breaks, or null when the text needs quoting instead. */
function literalBlock(s: string, indent: string): string | null {
  if (s.includes('\r') || UNPRINTABLE.test(s)) return null;
  // A leading space or line break would need an indentation indicator; quotes are clearer.
  if (s.startsWith(' ') || s.startsWith('\n')) return null;
  let body = s;
  let chomp = '-';
  if (s.endsWith('\n')) {
    if (s.endsWith('\n\n')) return null;
    body = s.slice(0, -1);
    chomp = '';
  }
  const lines = body.split('\n').map((line) => (line ? indent + line : ''));
  return `|${chomp}\n${lines.join('\n')}`;
}

function doubleQuoted(s: string): string {
  // JSON escapes are valid YAML escapes; also escape what JSON leaves raw but YAML doesn't allow.
  return JSON.stringify(s).replace(/[\u007f-\u009f\u2028\u2029\ufeff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}
