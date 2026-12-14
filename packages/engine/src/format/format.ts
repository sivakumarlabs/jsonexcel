import { parseTree, type Node } from 'jsonc-parser';
import type { JsonSyntaxError } from '../parse/explain';
import { parseJson } from '../parse/parse';

export interface FormatOptions {
  /** Spaces per level, or "\t". Default 2. */
  indent?: number | '\t';
  /** Sort object keys A–Z (by code point, stable). */
  sortKeys?: boolean;
}

export type FormatResult = { ok: true; text: string } | { ok: false; errors: JsonSyntaxError[] };

/**
 * Pretty-prints JSON. Works from the token tree rather than JSON.parse, so
 * numbers keep every digit, string escapes stay as written and duplicate
 * keys are not dropped.
 */
export function formatJson(input: string, options: FormatOptions = {}): FormatResult {
  const indentUnit = options.indent === '\t' ? '\t' : ' '.repeat(Math.max(0, Math.min(options.indent ?? 2, 8)));
  return reformat(input, { pretty: true, indentUnit, sortKeys: options.sortKeys ?? false });
}

/** Removes all insignificant whitespace. */
export function minifyJson(input: string, options: Pick<FormatOptions, 'sortKeys'> = {}): FormatResult {
  return reformat(input, { pretty: false, indentUnit: '', sortKeys: options.sortKeys ?? false });
}

interface Style {
  pretty: boolean;
  indentUnit: string;
  sortKeys: boolean;
}

function reformat(input: string, style: Style): FormatResult {
  const checked = parseJson(input, { allowJsonLines: false });
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const tree = parseTree(text, [], { disallowComments: true, allowTrailingComma: false });
  if (!tree) return { ok: true, text: '' };
  const out: string[] = [];
  try {
    emit(tree, 0, text, style, out);
  } catch (error) {
    if (error instanceof RangeError) {
      return {
        ok: false,
        errors: [
          {
            code: 'unexpected-character',
            title: 'Too deeply nested to format',
            explanation: 'This document is nested more deeply than the browser can format.',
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
  return { ok: true, text: out.join('') };
}

function raw(node: Node, text: string): string {
  return text.slice(node.offset, node.offset + node.length);
}

function emit(node: Node, depth: number, text: string, style: Style, out: string[]): void {
  const children = node.children ?? [];
  if (node.type === 'object') {
    if (children.length === 0) {
      out.push('{}');
      return;
    }
    const properties = style.sortKeys ? [...children].sort(compareKeys) : children;
    const inner = style.pretty ? `\n${style.indentUnit.repeat(depth + 1)}` : '';
    out.push('{');
    properties.forEach((property, i) => {
      const [key, value] = property.children ?? [];
      if (!key || !value) return;
      if (i > 0) out.push(',');
      out.push(inner, raw(key, text), style.pretty ? ': ' : ':');
      emit(value, depth + 1, text, style, out);
    });
    out.push(style.pretty ? `\n${style.indentUnit.repeat(depth)}}` : '}');
    return;
  }
  if (node.type === 'array') {
    if (children.length === 0) {
      out.push('[]');
      return;
    }
    const inner = style.pretty ? `\n${style.indentUnit.repeat(depth + 1)}` : '';
    out.push('[');
    children.forEach((child, i) => {
      if (i > 0) out.push(',');
      out.push(inner);
      emit(child, depth + 1, text, style, out);
    });
    out.push(style.pretty ? `\n${style.indentUnit.repeat(depth)}]` : ']');
    return;
  }
  out.push(raw(node, text));
}

function compareKeys(a: Node, b: Node): number {
  const ka = String(a.children?.[0]?.value ?? '');
  const kb = String(b.children?.[0]?.value ?? '');
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}
