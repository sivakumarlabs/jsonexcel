import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { jsonToYaml, type JsonToYamlOptions } from '../src/write/yaml';

function yaml(json: string, options?: JsonToYamlOptions): string {
  const r = jsonToYaml(json, options);
  if (!r.ok) throw new Error(`not converted: ${r.errors[0]?.title}`);
  return r.text;
}

/** The YAML reads back as the same data in YAML 1.2 and in YAML 1.1 (PyYAML's version). */
function expectRoundTrip(value: unknown, options?: JsonToYamlOptions): void {
  const json = JSON.stringify(value);
  const text = yaml(json, options);
  const expected = JSON.parse(json);
  expect(parseYaml(text, { version: '1.2' }), text).toEqual(expected);
  expect(parseYaml(text, { version: '1.1' }), text).toEqual(expected);
}

const TRICKY = [
  '',
  ' ',
  'plain text',
  ' leading',
  'trailing ',
  'yes',
  'No',
  'ON',
  'off',
  'y',
  'n',
  'true',
  'False',
  'null',
  'NULL',
  '~',
  '0',
  '007',
  '0777',
  '1.0',
  '.5',
  '1e3',
  '1_000',
  '0x1F',
  '0o17',
  '0b101',
  '.inf',
  '-.INF',
  '.nan',
  '1:30',
  '190:20:30',
  '2024-01-15',
  '2024-01-15T10:00:00Z',
  '2001-12-14 21:59:43.10 -5',
  '1.2.3',
  '3 apples',
  '+1',
  '-1',
  '-',
  '- item',
  '-abc',
  '?',
  '? q',
  ':',
  'a: b',
  'a:b',
  'http://example.com/a?b=c#d',
  'ends with:',
  '#comment',
  'a #b',
  'a#b',
  '&anchor',
  '*alias',
  '!tag',
  '!!str',
  '|',
  '>',
  "'single'",
  '"double"',
  "it's",
  '%TAG',
  '@at',
  '`tick',
  '[a, b]',
  '{a: b}',
  'a, b',
  'a[0]',
  '---',
  '...',
  '... and more',
  '<<',
  '=',
  'line1\nline2',
  'line1\nline2\n',
  'ends with two\n\n',
  '\nstarts with newline',
  ' indented\nsecond',
  'a\r\nb',
  'tab\there',
  '\ttab first',
  'bell\u0007',
  'nul\u0000',
  'del\u007f',
  'nel\u0085',
  'ls\u2028ps\u2029',
  'bom\ufeff',
  'emoji 😀 ok',
  'Ünïcödé façade',
  '中文',
  'back\\slash',
  'trailing backslash\\',
  'x'.repeat(1500),
];

describe('jsonToYaml', () => {
  it('writes block style that reads naturally', () => {
    const json = JSON.stringify({
      name: 'Ada',
      age: 36,
      active: true,
      spouse: null,
      tags: ['math', 'engines'],
      address: { city: 'London', zip: 'NW1' },
      orders: [
        { id: 1, items: [{ sku: 'A1', qty: 2 }] },
        { id: 2, items: [] },
      ],
      empty: {},
      matrix: [
        [1, 2],
        [3, 4],
      ],
    });
    expect(yaml(json)).toBe(
      [
        'name: Ada',
        'age: 36',
        'active: true',
        'spouse: null',
        'tags:',
        '  - math',
        '  - engines',
        'address:',
        '  city: London',
        '  zip: NW1',
        'orders:',
        '  - id: 1',
        '    items:',
        '      - sku: A1',
        '        qty: 2',
        '  - id: 2',
        '    items: []',
        'empty: {}',
        'matrix:',
        '  - - 1',
        '    - 2',
        '  - - 3',
        '    - 4',
        '',
      ].join('\n'),
    );
  });

  it('aligns lists with their key and uses 4 spaces when asked', () => {
    const json = '{"spec":{"containers":[{"name":"web","ports":[80,443]}]}}';
    expect(yaml(json, { indentLists: false })).toBe(
      ['spec:', '  containers:', '  - name: web', '    ports:', '    - 80', '    - 443', ''].join('\n'),
    );
    expect(yaml(json, { indent: 4 })).toBe(
      ['spec:', '    containers:', '        - name: web', '          ports:', '              - 80', '              - 443', ''].join('\n'),
    );
    for (const options of [{ indentLists: false }, { indent: 4 as const }, { indent: 4 as const, indentLists: false }]) {
      expect(parseYaml(yaml(json, options))).toEqual(JSON.parse(json));
    }
  });

  it('quotes exactly the strings YAML would read as something else', () => {
    const out = yaml(JSON.stringify({ a: 'yes', b: '1.0', c: '2024-01-15', d: 'null', e: 'hello world', f: 'a:b', g: '' }));
    expect(out).toBe(['a: "yes"', 'b: "1.0"', 'c: "2024-01-15"', 'd: "null"', 'e: hello world', 'f: a:b', 'g: ""', ''].join('\n'));
  });

  it('round-trips awkward strings as values, keys and list items, in YAML 1.2 and 1.1', () => {
    for (const s of TRICKY) {
      expectRoundTrip({ value: s });
      expectRoundTrip({ [s]: 1 });
      expectRoundTrip([s, [s], { k: [s] }]);
      expectRoundTrip(s);
      expectRoundTrip({ value: s }, { quoteAll: true });
      expectRoundTrip([s], { blockText: false, indent: 4, indentLists: false });
    }
  });

  it('writes multi-line text as a | block when it can', () => {
    expect(yaml('{"note":"line 1\\nline 2"}')).toBe('note: |-\n  line 1\n  line 2\n');
    expect(yaml('{"note":"line 1\\nline 2\\n"}')).toBe('note: |\n  line 1\n  line 2\n');
    expect(yaml('{"note":"line 1\\n\\nline 3"}')).toBe('note: |-\n  line 1\n\n  line 3\n');
    expect(yaml('["a\\nb"]')).toBe('- |-\n  a\n  b\n');
    expect(yaml('{"note":"line 1\\nline 2"}', { blockText: false })).toBe('note: "line 1\\nline 2"\n');
    // Leading spaces, CR and extra trailing newlines are quoted instead.
    expect(yaml('{"t":"  x\\ny"}')).toBe('t: "  x\\ny"\n');
    expect(yaml('{"t":"x\\r\\ny"}')).toBe('t: "x\\r\\ny"\n');
    // "n" is false in YAML 1.1, so even a key named n is quoted.
    expect(yaml('{"n":1}')).toBe('"n": 1\n');
  });

  it('keeps every digit of numbers, in a form YAML 1.1 reads as a number', () => {
    const out = yaml('{"price":98.00,"big":12345678901234567890123,"exp":1e3,"neg":-2.5E-4,"small":1E10,"zero":0,"frac":0.1}');
    expect(out).toBe(
      ['price: 98.00', 'big: 12345678901234567890123', 'exp: 1.0e+3', 'neg: -2.5E-4', 'small: 1.0E+10', 'zero: 0', 'frac: 0.1', ''].join('\n'),
    );
    for (const version of ['1.1', '1.2'] as const) {
      const back = parseYaml(out, { version, intAsBigInt: true }) as Record<string, unknown>;
      expect(back['big']).toBe(12345678901234567890123n);
      expect(back['exp']).toBe(1000);
      expect(back['small']).toBe(1e10);
    }
    const r = jsonToYaml('[12345678901234567890123]');
    expect(r.ok && r.notes[0]).toContain('written with every digit');
  });

  it('keeps big integers inside arrays and a top-level number exact', () => {
    expect(yaml('[1, 98.50, 12345678901234567890]')).toBe('- 1\n- 98.50\n- 12345678901234567890\n');
    expect(yaml('98.00')).toBe('98.00\n');
    expect(yaml('"text"')).toBe('text\n');
    expect(yaml('null')).toBe('null\n');
    expect(yaml('[]')).toBe('[]\n');
    expect(yaml('{}')).toBe('{}\n');
  });

  it('writes very long keys as explicit keys', () => {
    const key = 'k'.repeat(1500);
    const out = yaml(JSON.stringify({ [key]: { a: 1 }, short: [1] }));
    expect(out.startsWith(`? "${key}"\n: a: 1\n`)).toBe(true);
    expect(parseYaml(out)).toEqual({ [key]: { a: 1 }, short: [1] });
  });

  it('handles duplicate keys and __proto__ like JSON.parse', () => {
    expect(yaml('{"a":1,"a":2}')).toBe('a: 2\n');
    const out = yaml('{"__proto__":{"x":1}}');
    expect(out).toBe('__proto__:\n  x: 1\n');
  });

  it('adds a document start when asked', () => {
    expect(yaml('{"a":1}', { documentStart: true })).toBe('---\na: 1\n');
  });

  it('reports invalid JSON with a position', () => {
    const r = jsonToYaml('{"a": 1,}');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors[0]?.line).toBe(1);
      expect(r.errors[0]?.code).toBe('trailing-comma');
    }
    const empty = jsonToYaml('   ');
    expect(!empty.ok && empty.errors[0]?.code).toBe('empty');
  });

  it('answers in plain words for documents nested too deeply', () => {
    const depth = 200_000;
    const r = jsonToYaml('['.repeat(depth) + ']'.repeat(depth));
    if (!r.ok) expect(r.errors[0]?.title).toMatch(/deeply nested/);
  });

  it('round-trips random documents with every option', () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
    const value = (depth: number): unknown => {
      const r = rand();
      if (depth > 4 || r < 0.35) {
        return pick<unknown>([pick(TRICKY), Math.round(rand() * 1e6) / 100, -Math.floor(rand() * 1000), true, false, null]);
      }
      if (r < 0.65) return Array.from({ length: Math.floor(rand() * 4) }, () => value(depth + 1));
      const obj: Record<string, unknown> = {};
      for (let i = Math.floor(rand() * 4); i > 0; i--) obj[pick(TRICKY)] = value(depth + 1);
      return obj;
    };
    for (let i = 0; i < 300; i++) {
      const doc = value(0);
      expectRoundTrip(doc);
      expectRoundTrip(doc, { indent: 4, indentLists: false, quoteAll: i % 2 === 0, blockText: i % 3 !== 0 });
    }
  });
});
