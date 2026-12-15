import { describe, expect, it } from 'vitest';
import { applyEdits, parseJson, repairJson, type JsonSyntaxError } from '../src';
import { BROKEN_USER, positionOf } from './fixtures';

function errorsOf(text: string): JsonSyntaxError[] {
  const result = parseJson(text);
  if (result.ok) throw new Error('expected a parse failure');
  return result.errors;
}

describe('parseJson: valid input', () => {
  it('parses objects, arrays and primitives', () => {
    expect(parseJson('{"a":[1,true,null,"x"]}')).toEqual({ ok: true, value: { a: [1, true, null, 'x'] }, format: 'json', notes: [] });
    expect(parseJson('42')).toMatchObject({ ok: true, value: 42 });
    expect(parseJson('"text"')).toMatchObject({ ok: true, value: 'text' });
    expect(parseJson('null')).toMatchObject({ ok: true, value: null });
  });

  it('accepts a byte order mark', () => {
    expect(parseJson('\ufeff{"a":1}')).toMatchObject({ ok: true, value: { a: 1 } });
  });

  it('keeps unicode and escapes intact', () => {
    const result = parseJson('{"city":"São Paulo","emoji":"😀","esc":"line\\nbreak","cjk":"東京"}');
    expect(result).toMatchObject({ ok: true, value: { city: 'São Paulo', emoji: '😀', esc: 'line\nbreak', cjk: '東京' } });
  });

  it('keeps integers beyond 2^53 as text instead of losing digits', () => {
    const result = parseJson('{"id": 12345678901234567890, "small": 42, "float": 1.5, "list": [9007199254740993]}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({ id: '12345678901234567890', small: 42, float: 1.5, list: ['9007199254740993'] });
    expect(result.notes[0]).toMatchObject({ code: 'big-integers', count: 2 });
  });

  it('does not flag long digit runs inside strings', () => {
    const result = parseJson('{"phone":"12345678901234567890"}');
    expect(result).toMatchObject({ ok: true, value: { phone: '12345678901234567890' }, notes: [] });
  });

  it('keeps a "__proto__" key as plain data on the precise path', () => {
    const result = parseJson('{"__proto__": {"polluted": true}, "n": 12345678901234567890}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const value = result.value as Record<string, unknown>;
    expect(Object.keys(value)).toEqual(['__proto__', 'n']);
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
  });

  it('reads JSON Lines as an array', () => {
    const result = parseJson('{"a":1}\n{"a":2}\r\n\n{"a":3}\n');
    expect(result).toMatchObject({ ok: true, format: 'json-lines', value: [{ a: 1 }, { a: 2 }, { a: 3 }] });
  });

  it('can refuse JSON Lines', () => {
    expect(parseJson('{"a":1}\n{"a":2}', { allowJsonLines: false }).ok).toBe(false);
  });
});

describe('parseJson: errors', () => {
  it('reports empty input', () => {
    expect(errorsOf('   \n ')[0]).toMatchObject({ code: 'empty', title: 'No JSON yet' });
    expect(errorsOf('')[0]?.code).toBe('empty');
  });

  it('finds all three problems in the validator mockup with exact positions', () => {
    const errors = errorsOf(BROKEN_USER);
    expect(errors.map((e) => e.code)).toEqual(['missing-comma', 'single-quotes', 'trailing-comma']);

    const comma = positionOf(BROKEN_USER, '"notifications": true', '"notifications": true'.length);
    expect(errors[0]).toMatchObject({ title: 'Missing comma between properties', line: comma.line, column: comma.column });
    expect(errors[0]?.explanation).toContain('"language"');

    const quote = positionOf(BROKEN_USER, "'2026-12-01'");
    expect(errors[1]).toMatchObject({ title: 'Single quotes around a string', line: quote.line, column: quote.column });

    const trailing = positionOf(BROKEN_USER, '"active": true,', '"active": true'.length);
    expect(errors[2]).toMatchObject({ line: trailing.line, column: trailing.column });
  });

  it('quick fixes repair the mockup document one by one', () => {
    let text = BROKEN_USER;
    for (let i = 0; i < 5; i++) {
      const result = parseJson(text);
      if (result.ok) break;
      const fix = result.errors[0]?.fix;
      expect(fix).toBeDefined();
      text = applyEdits(text, fix?.edits ?? []);
    }
    const final = parseJson(text);
    expect(final.ok).toBe(true);
    if (final.ok) expect(final.value).toMatchObject({ user: { lastLogin: '2026-12-01', settings: { language: 'pt-BR' } } });
  });

  it.each([
    ['{"a": 1,}', 'trailing-comma'],
    ['[1, 2,]', 'trailing-comma'],
    ["{'a': 1}", 'single-quotes'],
    ['{a: 1}', 'unquoted-key'],
    ['{"a": hello}', 'unquoted-value'],
    ['{"a": True}', 'python-literal'],
    ['{"a": None}', 'python-literal'],
    ['{"a": undefined}', 'invalid-literal'],
    ['{"a": NaN}', 'invalid-literal'],
    ['{"a": 1 // note\n}', 'comment'],
    ['{"a": /* x */ 1}', 'comment'],
    ['{"a" 1}', 'missing-colon'],
    ['{"a": 1 "b": 2}', 'missing-comma'],
    ['[1 2]', 'missing-comma'],
    ['{"a": 1', 'missing-close-brace'],
    ['[1, 2', 'missing-close-bracket'],
    ['{"a": "unclosed}', 'unclosed-string'],
    ['{"a": "tab\there"}', 'invalid-string-character'],
    ['{"path": "C:\\Users"}', 'invalid-escape'],
    ['{"a": 01}', 'missing-comma'],
    ['{"a": 1.}', 'invalid-number'],
    ['{"a":1} {"b":2}', 'extra-content'],
    ['{"a": }', 'expected-value'],
    ['{"a":', 'unexpected-end'],
  ])('%s → %s', (text, code) => {
    expect(errorsOf(text)[0]?.code).toBe(code);
  });

  it.each([
    "{'a': 'b'}",
    '{a: 1}',
    '{"a": True, "b": None}',
    '{"a": 1,}',
    '{"a": 1 // c\n}',
    '{"a" 1}',
    '{"a": "tab\there"}',
    '{"path": "C:\\Users"}',
    '{"a": 1',
    '{"a": undefined}',
  ])('the first quick fix moves %s towards valid JSON', (input) => {
    let text = input;
    for (let i = 0; i < 6; i++) {
      const result = parseJson(text);
      if (result.ok) return;
      const fix = result.errors[0]?.fix;
      if (!fix) throw new Error(`no fix for ${result.errors[0]?.code}`);
      text = applyEdits(text, fix.edits);
    }
    expect(parseJson(text).ok).toBe(true);
  });

  it('reports offsets against the original text when a BOM is present', () => {
    const [error] = errorsOf('\ufeff{"a": 1,}');
    expect(error?.code).toBe('trailing-comma');
    expect(error?.offset).toBe('\ufeff{"a": 1'.length);
  });

  it('caps the number of problems', () => {
    const text = Array.from({ length: 200 }, () => '{a: 1}').join('\n');
    expect(parseJson(text, { maxErrors: 10, allowJsonLines: false }).ok).toBe(false);
    const result = parseJson(text, { maxErrors: 10 });
    if (!result.ok) expect(result.errors.length).toBeLessThanOrEqual(10);
  });
});

describe('repairJson', () => {
  it('fixes the validator mockup in one go', () => {
    const result = repairJson(BROKEN_USER);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.changed).toBe(true);
    expect(parseJson(result.text)).toMatchObject({ ok: true, value: { user: { id: 5521, active: true } } });
  });

  it('reports that valid JSON needed no change', () => {
    expect(repairJson('{"a":1}')).toEqual({ ok: true, text: '{"a":1}', changed: false });
  });
});

// The JSON Validator page promises these repairs and explanations; keep them true.
describe('validator page claims', () => {
  it('repairs quotes, commas, comments and Python values', () => {
    const broken = "{\n  // user\n  name: 'Ada',\n  \"tags\": [\"a\", \"b\",],\n  \"admin\": True,\n  \"boss\": None\n  \"id\": 1\n}";
    const r = repairJson(broken);
    expect(r.ok).toBe(true);
    if (r.ok) expect(JSON.parse(r.text)).toEqual({ name: 'Ada', tags: ['a', 'b'], admin: true, boss: null, id: 1 });
  });

  it('explains each common error from the page table', () => {
    const code = (text: string) => {
      const r = parseJson(text, { allowJsonLines: false });
      return r.ok ? 'ok' : r.errors[0]!.code;
    };
    expect(code('["a", "b",]')).toBe('trailing-comma');
    expect(code('{"a": 1 "b": 2}')).toBe('missing-comma');
    expect(code("{'name': 'Ada'}")).toBe('single-quotes');
    expect(code('{name: "Ada"}')).toBe('unquoted-key');
    expect(code('{"a": 1 // note\n}')).toBe('comment');
    expect(code('{"a": True}')).toBe('python-literal');
  });
});
