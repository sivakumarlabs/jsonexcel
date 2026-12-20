import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { jsonToTypeScript, singular, typeName, type JsonToTypeScriptOptions } from '../src/generate/typescript';

function generate(json: string, options?: JsonToTypeScriptOptions): string {
  const r = jsonToTypeScript(json, options);
  if (!r.ok) throw new Error(r.errors[0]?.title);
  return r.text;
}

/**
 * Type-checks the generated declarations with the TypeScript compiler, plus
 * `const data: Root = <the JSON>`, so the types are valid TypeScript and the
 * document really fits them. Returns the compiler's messages (none is a pass).
 */
function typeCheck(declarations: string, json: string, rootName = 'Root'): string[] {
  return compile(`${declarations}\nexport const data: ${rootName} = ${json};\n`);
}

function compile(source: string): string[] {
  const options: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts'], types: [] };
  const host = ts.createCompilerHost(options);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (name, version) =>
    name === 'generated.ts' ? ts.createSourceFile(name, source, version) : read(name, version);
  const program = ts.createProgram(['generated.ts'], options, host);
  return ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
}

describe('jsonToTypeScript', () => {
  it('names nested objects after their keys and list items in the singular', () => {
    const json = JSON.stringify({
      id: 1,
      customer: { name: 'Ada', email: 'ada@example.com' },
      items: [{ sku: 'A1', qty: 2 }],
      tags: ['new'],
    });
    expect(generate(json)).toBe(
      [
        'export interface Root {',
        '  id: number;',
        '  customer: Customer;',
        '  items: Item[];',
        '  tags: string[];',
        '}',
        '',
        'export interface Customer {',
        '  name: string;',
        '  email: string;',
        '}',
        '',
        'export interface Item {',
        '  sku: string;',
        '  qty: number;',
        '}',
        '',
      ].join('\n'),
    );
    expect(typeCheck(generate(json), json)).toEqual([]);
  });

  it('merges list items: missing fields become optional, mixed values a union', () => {
    const json = JSON.stringify([
      { id: 1, note: 'first', score: 9.5 },
      { id: 2, note: null },
      { id: '3', score: 7, extra: true },
    ]);
    expect(generate(json)).toBe(
      [
        'export type Root = RootItem[];',
        '',
        'export interface RootItem {',
        '  id: string | number;',
        '  note?: string | null;',
        '  score?: number;',
        '  extra?: boolean;',
        '}',
        '',
      ].join('\n'),
    );
    expect(typeCheck(generate(json), json)).toEqual([]);
  });

  it('shares one declaration between objects with the same fields', () => {
    const json = JSON.stringify({
      billing: { street: 'Rua A', city: 'Lisbon' },
      shipping: { street: 'Rua B', city: 'Porto' },
    });
    const out = generate(json);
    expect(out).toContain('  billing: Billing;\n  shipping: Billing;');
    expect(out.match(/interface/g)).toHaveLength(2);
    expect(typeCheck(out, json)).toEqual([]);
  });

  it('quotes keys that are not identifiers and avoids built-in type names', () => {
    const json = JSON.stringify({ 'first-name': 'Ada', '2fa': true, date: { day: 1 }, root: { x: 1 } });
    const out = generate(json);
    expect(out).toContain('  "first-name": string;');
    expect(out).toContain('  "2fa": boolean;');
    expect(out).toContain('  date: RootDate;');
    expect(out).toContain('  root: RootRoot;');
    expect(out).toMatch(/^export interface Root \{/);
    expect(typeCheck(out, json)).toEqual([]);
  });

  it('handles roots that are not objects, empty values and nested lists', () => {
    expect(generate('"text"')).toBe('export type Root = string;\n');
    expect(generate('[]')).toBe('export type Root = unknown[];\n');
    expect(generate('{}')).toBe('export type Root = Record<string, unknown>;\n');
    const json = JSON.stringify({ grid: [[1, 2], [3]], mixed: [1, 'a', null, { k: 1 }], meta: {}, list: [] });
    const out = generate(json);
    expect(out).toContain('  grid: number[][];');
    expect(out).toContain('  mixed: (MixedItem | string | number | null)[];');
    expect(out).toContain('  meta: Record<string, unknown>;');
    expect(out).toContain('  list: unknown[];');
    expect(typeCheck(out, json)).toEqual([]);
  });

  it('applies the options', () => {
    const json = JSON.stringify({ user: { id: 1 } });
    const out = generate(json, { rootName: 'api response', declaration: 'type', exportTypes: false, readonly: true, indent: 4 });
    expect(out).toBe('type ApiResponse = {\n    readonly user: User;\n};\n\ntype User = {\n    readonly id: number;\n};\n');
    expect(typeCheck(out, json, 'ApiResponse')).toEqual([]);
  });

  it('reports invalid JSON and very large integers', () => {
    const bad = jsonToTypeScript('{"a": 1,}');
    expect(bad.ok).toBe(false);
    const big = jsonToTypeScript('{"id": 12345678901234567890}');
    expect(big.ok && big.notes[0]).toMatch(/too large for a JavaScript number/);
  });

  it('fits random documents', { timeout: 30_000 }, () => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const keys = ['id', 'name', 'items', 'first-name', 'date', 'children', 'value', 'tags', 'meta'];
    const value = (depth: number): unknown => {
      const r = rand();
      if (depth > 3 || r < 0.35) return [null, true, 1.5, 'x', 42][Math.floor(rand() * 5)];
      if (r < 0.65) return Array.from({ length: Math.floor(rand() * 4) }, () => value(depth + 1));
      const obj: Record<string, unknown> = {};
      for (const k of keys) if (rand() < 0.4) obj[k] = value(depth + 1);
      return obj;
    };
    // One compile for all of them: each document and its types in a namespace of its own.
    const docs = Array.from({ length: 100 }, () => JSON.stringify(value(0)));
    const source = docs
      .map((json, i) => `namespace T${i} {\n${generate(json)}\nexport const data: Root = ${json};\n}`)
      .join('\n');
    expect(compile(`${source}\nexport {};\n`)).toEqual([]);
  });
});

describe('type names', () => {
  it('turns keys into PascalCase names', () => {
    expect(typeName('first_name', 'Item')).toBe('FirstName');
    expect(typeName('shippingAddress', 'Item')).toBe('ShippingAddress');
    expect(typeName('2fa', 'Item')).toBe('Item2fa');
    expect(typeName('---', 'Item')).toBe('Item');
  });

  it('names one item of a list', () => {
    expect(singular('Orders')).toBe('Order');
    expect(singular('Categories')).toBe('Category');
    expect(singular('Addresses')).toBe('Address');
    expect(singular('Statuses')).toBe('Status');
    expect(singular('Boxes')).toBe('Box');
    expect(singular('Children')).toBe('Child');
    expect(singular('Data')).toBe('DataItem');
    expect(singular('Status')).toBe('StatusItem');
    expect(singular('Info')).toBe('InfoItem');
  });
});
