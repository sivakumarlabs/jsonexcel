import { describe, expect, it } from 'vitest';
import { formatJson, minifyJson } from '../src';

describe('formatJson', () => {
  const input = '{"b":1,"a":{"y":[1,2,{}],"x":[]},"big":12345678901234567890,"esc":"\\u00e9\\n"}';

  it('pretty prints with 2 spaces by default', () => {
    expect(formatJson(input)).toEqual({
      ok: true,
      text: [
        '{',
        '  "b": 1,',
        '  "a": {',
        '    "y": [',
        '      1,',
        '      2,',
        '      {}',
        '    ],',
        '    "x": []',
        '  },',
        '  "big": 12345678901234567890,',
        '  "esc": "\\u00e9\\n"',
        '}',
      ].join('\n'),
    });
  });

  it('supports 4 spaces, tabs and sorted keys', () => {
    const four = formatJson('{"a":[1]}', { indent: 4 });
    expect(four).toEqual({ ok: true, text: '{\n    "a": [\n        1\n    ]\n}' });
    expect(formatJson('{"a":1}', { indent: '\t' })).toEqual({ ok: true, text: '{\n\t"a": 1\n}' });
    expect(formatJson('{"b":1,"a":{"d":1,"c":2},"B":0}', { sortKeys: true, indent: 0 })).toEqual({
      ok: true,
      text: '{\n"B": 0,\n"a": {\n"c": 2,\n"d": 1\n},\n"b": 1\n}',
    });
  });

  it('keeps numbers, escapes and duplicate keys exactly as written', () => {
    const result = formatJson('{"n":1.0e+2,"n":0.10,"s":"\\/"}', { indent: 0 });
    expect(result).toEqual({ ok: true, text: '{\n"n": 1.0e+2,\n"n": 0.10,\n"s": "\\/"\n}' });
  });

  it('returns validation errors for invalid JSON', () => {
    const result = formatJson('{"a":1,}');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.code).toBe('trailing-comma');
  });

  it('formats primitives and strips a BOM', () => {
    expect(formatJson('﻿  42 ')).toEqual({ ok: true, text: '42' });
  });
});

describe('minifyJson', () => {
  it('removes whitespace outside strings only', () => {
    expect(minifyJson('{\n  "a b": [ 1, 2 ],\n  "c": " x "\n}')).toEqual({ ok: true, text: '{"a b":[1,2],"c":" x "}' });
  });

  it('can sort keys while minifying', () => {
    expect(minifyJson('{"b":1,"a":2}', { sortKeys: true })).toEqual({ ok: true, text: '{"a":2,"b":1}' });
  });
});

// The JSON Formatter page promises these; keep them true.
describe('formatter page claims', () => {
  it('keeps long numbers, trailing zeros, escapes and duplicate keys', () => {
    const r = formatJson('{"n":12345678901234567890,"d":98.00,"s":"caf\\u00e9","a":1,"a":2}');
    expect(r.ok && r.text).toBe('{\n  "n": 12345678901234567890,\n  "d": 98.00,\n  "s": "caf\\u00e9",\n  "a": 1,\n  "a": 2\n}');
  });

  it('sorts keys only when asked', () => {
    expect(minifyJson('{ "b": 1, "a": [ 1, 2 ] }')).toEqual({ ok: true, text: '{"b":1,"a":[1,2]}' });
    expect(minifyJson('{ "b": 1, "a": [ 1, 2 ] }', { sortKeys: true })).toEqual({ ok: true, text: '{"a":[1,2],"b":1}' });
  });
});
