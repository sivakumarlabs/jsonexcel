/**
 * Small text-in, text-out JSON tools: escape and unescape a JSON string,
 * JSON Lines to a JSON array and back, and repair with a list of what was
 * wrong. Each works on the text, so numbers keep every digit.
 */
import { formatJson, minifyJson } from '../format/format';
import type { SourceProblem } from '../parse/explain';
import { LineIndex } from '../parse/line-index';
import { parseJson } from '../parse/parse';
import { repairJson } from '../parse/repair';

type Indent = number | '\t';
type TextResult = { ok: true; text: string; notes: string[] } | { ok: false; errors: SourceProblem[] };

/** Most problems listed for one input; the count in the note includes them all. */
const MAX_PROBLEMS = 100;

// ── Escape ──────────────────────────────────────────────────────────────

export interface EscapeOptions {
  /** Wrap the result in double quotes, making it a complete JSON string. Default false. */
  quotes?: boolean;
  /** Write every character outside ASCII as \uXXXX. Default false. */
  ascii?: boolean;
}

const SHORT: Record<number, string> = { 0x22: '\\"', 0x5c: '\\\\', 0x08: '\\b', 0x0c: '\\f', 0x0a: '\\n', 0x0d: '\\r', 0x09: '\\t' };

const hex4 = (code: number) => '\\u' + code.toString(16).padStart(4, '0');

/**
 * Turns any text into the inside of a JSON string: quotes, backslashes and
 * control characters escaped. Line and paragraph separators (U+2028/2029)
 * and unpaired surrogates are always escaped, so the result is safe in
 * JavaScript and valid UTF-8.
 */
export function escapeJsonString(text: string, options: EscapeOptions = {}): string {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    let rep: string | undefined = SHORT[code];
    if (rep === undefined) {
      if (code < 0x20 || code === 0x2028 || code === 0x2029) rep = hex4(code);
      else if (code >= 0xd800 && code <= 0xdbff) {
        const next = text.charCodeAt(i + 1);
        const paired = next >= 0xdc00 && next <= 0xdfff;
        if (!paired) rep = hex4(code);
        else if (options.ascii) {
          rep = hex4(code) + hex4(next);
          out.push(text.slice(start, i), rep);
          i++;
          start = i + 1;
          continue;
        } else {
          i++; // keep the pair as it is
          continue;
        }
      } else if (code >= 0xdc00 && code <= 0xdfff) rep = hex4(code);
      else if (options.ascii && code > 0x7e) rep = hex4(code);
    }
    if (rep !== undefined) {
      out.push(text.slice(start, i), rep);
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  const body = out.join('');
  return options.quotes ? `"${body}"` : body;
}

// ── Unescape ────────────────────────────────────────────────────────────

export type UnescapeResult =
  | { ok: true; text: string; notes: string[]; /** The result is itself a JSON object or array. */ isJson: boolean }
  | { ok: false; errors: SourceProblem[] };

const SIMPLE: Record<string, string> = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };

/**
 * Reads the escapes in a JSON string back to the text they stand for. The
 * surrounding quotes are optional. Raw line breaks and unescaped quotes,
 * which strict JSON forbids, are kept as they are, so pasted text works.
 */
export function unescapeJsonString(text: string): UnescapeResult {
  if (!text) return { ok: true, text: '', notes: [], isJson: false };
  let from = 0;
  let to = text.length;
  const notes: string[] = [];
  const trimmed = text.trim();
  const lead = text.indexOf(trimmed);
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"') && !escapedAt(trimmed, trimmed.length - 1)) {
    from = lead + 1;
    to = lead + trimmed.length - 1;
    notes.push('Read the text inside the surrounding quotes.');
  }

  const out: string[] = [];
  const errors: SourceProblem[] = [];
  let problems = 0;
  let index: LineIndex | null = null;
  const problem = (offset: number, length: number, title: string, explanation: string) => {
    problems++;
    if (errors.length >= MAX_PROBLEMS) return;
    index ??= new LineIndex(text);
    errors.push({ code: 'invalid-escape', title, explanation, offset, length, ...index.position(offset) });
  };

  let start = from;
  for (let i = from; i < to; i++) {
    if (text.charCodeAt(i) !== 0x5c) continue;
    out.push(text.slice(start, i));
    const c = text[i + 1];
    if (i + 1 >= to || c === undefined) {
      problem(i, 1, 'Backslash at the end', 'A backslash starts an escape such as \\n or \\", but nothing follows it. Remove it, or write \\\\ for a backslash.');
      start = i + 1;
      break;
    }
    const simple = SIMPLE[c];
    if (simple !== undefined) {
      out.push(simple);
      i++;
    } else if (c === 'u') {
      const digits = text.slice(i + 2, i + 6);
      if (i + 6 <= to && /^[0-9a-fA-F]{4}$/.test(digits)) {
        out.push(String.fromCharCode(parseInt(digits, 16)));
        i += 5;
      } else {
        problem(i, Math.min(6, to - i), 'Incomplete \\u escape', '\\u must be followed by exactly four hexadecimal digits, for example \\u00e9 for é.');
        i++;
      }
    } else {
      problem(i, 2, `Unknown escape \\${c}`, 'JSON strings only allow \\" \\\\ \\/ \\b \\f \\n \\r \\t and \\uXXXX. Remove the backslash, or write \\\\ for a backslash.');
      i++;
    }
    start = i + 1;
  }
  if (errors.length) {
    if (problems > errors.length) errors[errors.length - 1] = { ...errors[errors.length - 1]!, title: `${errors[errors.length - 1]!.title} (showing ${MAX_PROBLEMS} of ${problems})` };
    return { ok: false, errors };
  }
  out.push(text.slice(start, to));
  const result = out.join('');
  const head = result.trimStart()[0];
  const isJson = (head === '{' || head === '[') && parseJson(result, { allowJsonLines: false }).ok;
  if (isJson) notes.push('The result is JSON. Open it in the JSON Formatter to read it.');
  return { ok: true, text: result, notes, isJson };
}

/** Whether the character at `i` is preceded by an odd number of backslashes. */
function escapedAt(text: string, i: number): boolean {
  let n = 0;
  for (let j = i - 1; j >= 0 && text.charCodeAt(j) === 0x5c; j--) n++;
  return n % 2 === 1;
}

// ── JSON Lines ──────────────────────────────────────────────────────────

export interface JsonlToJsonOptions {
  indent?: Indent;
  /** Leave out lines that aren't valid JSON, and say which, instead of stopping. Default false. */
  skipInvalid?: boolean;
}

export type JsonlToJsonResult = { ok: true; text: string; notes: string[]; records: number } | { ok: false; errors: SourceProblem[] };

/** One JSON value per line → a JSON array. Blank lines are skipped. */
export function jsonlToJson(text: string, options: JsonlToJsonOptions = {}): JsonlToJsonResult {
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const shift = text.length - body.length;
  const items: string[] = [];
  const errors: SourceProblem[] = [];
  const skipped: number[] = [];
  let bad = 0;
  let line = 0;
  let pos = 0;
  while (pos <= body.length) {
    const end = body.indexOf('\n', pos);
    const stop = end === -1 ? body.length : end;
    line++;
    const raw = body.slice(pos, stop);
    const content = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (content.trim()) {
      const parsed = parseJson(content, { allowJsonLines: false, maxErrors: 1 });
      if (parsed.ok) items.push(content.trim());
      else if (options.skipInvalid) skipped.push(line);
      else {
        bad++;
        if (errors.length < MAX_PROBLEMS) {
          for (const e of parsed.errors) errors.push(onLine(e, line, pos + shift));
        }
      }
    }
    if (end === -1) break;
    pos = end + 1;
  }
  if (errors.length && line > 1 && parseJson(body, { allowJsonLines: false }).ok) {
    return {
      ok: false,
      errors: [
        {
          code: 'not-json-lines',
          title: 'This is a JSON document, not JSON Lines',
          explanation: 'JSON Lines has one complete JSON value on each line. To turn a JSON array into JSON Lines, use JSON to JSONL.',
          offset: 0,
          length: 0,
          line: 1,
          column: 1,
        },
      ],
    };
  }
  if (errors.length) {
    if (bad > MAX_PROBLEMS) errors.push({ ...errors[errors.length - 1]!, title: `${bad.toLocaleString('en-US')} lines aren't valid JSON (showing ${MAX_PROBLEMS})` });
    return { ok: false, errors };
  }
  if (!items.length) {
    const message = skipped.length ? 'No line is valid JSON.' : 'No JSON Lines yet';
    return {
      ok: false,
      errors: [{ code: 'empty', title: message, explanation: 'Paste JSON Lines: one JSON value, usually an object, on each line.', offset: 0, length: 0, line: 1, column: 1 }],
    };
  }
  const formatted = formatJson(`[${items.join(',')}]`, { indent: options.indent ?? 2 });
  if (!formatted.ok) return { ok: false, errors: formatted.errors };
  const notes = [`Read ${plural(items.length, 'line')} as ${plural(items.length, 'item')} of an array.`];
  if (skipped.length) notes.push(`Left out ${plural(skipped.length, 'line')} that ${skipped.length === 1 ? "isn't" : "aren't"} valid JSON: ${lineList(skipped)}.`);
  return { ok: true, text: formatted.text, notes, records: items.length };
}

export interface JsonToJsonlOptions {
  sortKeys?: boolean;
}

export type JsonToJsonlResult = JsonlToJsonResult;

/** A JSON array → one compact JSON value per line, ending with a line break. */
export function jsonToJsonl(text: string, options: JsonToJsonlOptions = {}): JsonToJsonlResult {
  const parsed = parseJson(text, { allowJsonLines: false });
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  const minified = minifyJson(text, { sortKeys: options.sortKeys ?? false });
  if (!minified.ok) return { ok: false, errors: minified.errors };
  const compact = minified.text;
  if (!compact.startsWith('[')) {
    return { ok: true, text: `${compact}\n`, notes: ["The JSON isn't an array, so it became a single line."], records: 1 };
  }
  const items = splitTopLevel(compact);
  if (!items.length) return { ok: true, text: '', notes: ['The array is empty, so there are no lines.'], records: 0 };
  return { ok: true, text: `${items.join('\n')}\n`, notes: [`Wrote ${plural(items.length, 'item')} as ${plural(items.length, 'line')}.`], records: items.length };
}

/** Splits minified "[a,b,c]" into "a", "b", "c" (commas inside strings, objects and arrays don't count). */
function splitTopLevel(compact: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let inString = false;
  let start = 1;
  for (let i = 1; i < compact.length - 1; i++) {
    const c = compact.charCodeAt(i);
    if (inString) {
      if (c === 0x5c) i++;
      else if (c === 0x22) inString = false;
    } else if (c === 0x22) inString = true;
    else if (c === 0x7b || c === 0x5b) depth++;
    else if (c === 0x7d || c === 0x5d) depth--;
    else if (c === 0x2c && depth === 0) {
      items.push(compact.slice(start, i));
      start = i + 1;
    }
  }
  const last = compact.slice(start, compact.length - 1);
  if (last) items.push(last);
  return items;
}

function onLine(e: SourceProblem, line: number, offset: number): SourceProblem {
  return {
    ...e,
    line,
    offset: e.offset + offset,
    fix: e.fix && { ...e.fix, edits: e.fix.edits.map((x) => ({ ...x, offset: x.offset + offset })) },
  };
}

function lineList(lines: number[]): string {
  const shown = lines.slice(0, 10).join(', ');
  return lines.length > 10 ? `${shown} and ${lines.length - 10} more` : shown;
}

function plural(n: number, one: string): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : `${one}s`}`;
}

// ── Repair ──────────────────────────────────────────────────────────────

export interface RepairTextOptions {
  /** Pretty-print the repaired JSON. Default true. */
  format?: boolean;
  indent?: Indent;
}

export type RepairTextResult =
  | { ok: true; text: string; notes: string[]; changed: boolean; /** What the validator found in the input. */ problems: SourceProblem[] }
  | { ok: false; message: string; problems: SourceProblem[] };

/** Repairs broken JSON and says what was wrong with it. */
export function repairText(text: string, options: RepairTextOptions = {}): RepairTextResult {
  if (!text.trim()) return { ok: false, message: 'Paste the JSON to repair.', problems: [] };
  const pretty = (t: string) => {
    if (options.format === false) return t;
    const f = formatJson(t, { indent: options.indent ?? 2 });
    return f.ok ? f.text : t;
  };
  const checked = parseJson(text, { allowJsonLines: false, maxErrors: 20 });
  if (checked.ok) return { ok: true, text: pretty(text), notes: ['This JSON was already valid, so nothing needed repairing.'], changed: false, problems: [] };
  const problems = checked.errors;
  const repaired = repairJson(text);
  if (!repaired.ok) return { ok: false, message: `Automatic repair couldn't fix this: ${repaired.message}`, problems };
  const n = problems.length;
  const notes = [`Repaired the JSON. The validator found ${n === 1 ? '1 problem' : `${n} problems`} in the input; check that the result is what you meant.`];
  return { ok: true, text: pretty(repaired.text), notes, changed: true, problems };
}
