import { describe, expect, it } from 'vitest';
import { EngineSession, escapeJsonString, jsonToJsonl, jsonlToJson, repairText, unescapeJsonString } from '../src';

describe('escapeJsonString', () => {
  it('escapes quotes, backslashes and control characters', () => {
    expect(escapeJsonString('She said "hi"\\ok\n\tend\r\b\f')).toBe('She said \\"hi\\"\\\\ok\\n\\tend\\r\\b\\f');
    expect(escapeJsonString('\u0000\u001f')).toBe('\\u0000\\u001f');
  });

  it('can add the surrounding quotes, making a complete JSON string', () => {
    const s = escapeJsonString('a "b"\n', { quotes: true });
    expect(s).toBe('"a \\"b\\"\\n"');
    expect(JSON.parse(s)).toBe('a "b"\n');
  });

  it('keeps unicode by default, and can write it as \\u escapes', () => {
    expect(escapeJsonString('café 😀')).toBe('café 😀');
    expect(escapeJsonString('café 😀', { ascii: true })).toBe('caf\\u00e9 \\ud83d\\ude00');
  });

  it('always escapes line separators and lone surrogates', () => {
    expect(escapeJsonString('a\u2028b\u2029c')).toBe('a\\u2028b\\u2029c');
    expect(escapeJsonString('x\ud800y\udc00')).toBe('x\\ud800y\\udc00');
  });

  it('round-trips random text through JSON.parse', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let n = 0; n < 300; n++) {
      const chars = Array.from({ length: Math.floor(rand() * 40) }, () => String.fromCharCode(Math.floor(rand() * 0x3000)));
      const text = chars.join('');
      for (const ascii of [false, true]) {
        const escaped = escapeJsonString(text, { quotes: true, ascii });
        expect(JSON.parse(escaped)).toBe(text);
        if (ascii) expect(escaped).toMatch(/^[\x20-\x7e]*$/);
      }
    }
  });
});

describe('unescapeJsonString', () => {
  it('reads every JSON escape back', () => {
    const r = unescapeJsonString('a\\"b\\\\c\\/d\\n\\t\\r\\b\\f\\u00e9\\ud83d\\ude00');
    expect(r.ok && r.text).toBe('a"b\\c/d\n\t\r\b\fé\u{1F600}');
  });

  it('accepts the text with or without its surrounding quotes', () => {
    const wrapped = unescapeJsonString('  "{\\"id\\":1}"  ');
    expect(wrapped.ok && wrapped.text).toBe('{"id":1}');
    expect(wrapped.ok && wrapped.notes[0]).toContain('surrounding quotes');
    const bare = unescapeJsonString('{\\"id\\":1}');
    expect(bare.ok && bare.text).toBe('{"id":1}');
  });

  it('says when the result is JSON', () => {
    const r = unescapeJsonString('{\\"a\\": [1, 2]}');
    expect(r.ok && r.isJson).toBe(true);
    expect(r.ok && r.notes.join(' ')).toContain('JSON Formatter');
    const t = unescapeJsonString('plain \\"text\\"');
    expect(t.ok && t.isJson).toBe(false);
  });

  it('keeps raw line breaks and unescaped quotes that strict JSON forbids', () => {
    const r = unescapeJsonString('line 1\nsays "hi"\\n');
    expect(r.ok && r.text).toBe('line 1\nsays "hi"\n');
  });

  it('a quote that is itself escaped is not taken as a closing quote', () => {
    const r = unescapeJsonString('"ends with \\"');
    expect(r.ok && r.text).toBe('"ends with "');
  });

  it('reports unknown escapes, short \\u escapes and a trailing backslash with line and column', () => {
    const r = unescapeJsonString('ok\n\\x and \\u12 and \\');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => [e.title, e.line, e.column])).toEqual([
      ['Unknown escape \\x', 2, 1],
      ['Incomplete \\u escape', 2, 8],
      ['Backslash at the end', 2, 17],
    ]);
    expect(r.errors.every((e) => e.code === 'invalid-escape')).toBe(true);
  });

  it('undoes escapeJsonString', () => {
    for (const text of ['', 'plain', 'a "q" \\ b\n', '{"nested":"{\\"x\\":1}"}', 'café 😀 \u2028']) {
      for (const ascii of [false, true]) {
        const r = unescapeJsonString(escapeJsonString(text, { ascii }));
        expect(r.ok && r.text).toBe(text);
      }
    }
  });
});

describe('jsonlToJson', () => {
  it('turns each line into an item, keeping every digit', () => {
    const r = jsonlToJson('{"id":12345678901234567890,"n":-0.5}\r\n\n{"id":2}\n');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text).toBe('[\n  {\n    "id": 12345678901234567890,\n    "n": -0.5\n  },\n  {\n    "id": 2\n  }\n]');
    expect(r.records).toBe(2);
    expect(r.notes[0]).toBe('Read 2 lines as 2 items of an array.');
  });

  it('accepts any JSON value per line, a BOM, and the indent option', () => {
    const r = jsonlToJson('\ufeff1\n"two"\n[3]\nnull', { indent: 4 });
    expect(r.ok && r.text).toBe('[\n    1,\n    "two",\n    [\n        3\n    ],\n    null\n]');
  });

  it('reports bad lines with their own line numbers and a fix that points at the right place', () => {
    const text = '{"a":1}\n{"b":2,}\n{"c":3}\n{d:4}\n';
    const r = jsonlToJson(text);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.line)).toEqual([2, 4]);
    const trailing = r.errors[0]!;
    expect(trailing.code).toBe('trailing-comma');
    expect(text.slice(trailing.offset, trailing.offset + trailing.length)).toBe(',');
    const edit = trailing.fix!.edits[0]!;
    expect(text.slice(edit.offset, edit.offset + edit.length)).toBe(',');
  });

  it('can skip bad lines and say which', () => {
    const r = jsonlToJson('{"a":1}\nnot json\n{"b":2}\n{', { skipInvalid: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.records).toBe(2);
    expect(r.notes[1]).toBe("Left out 2 lines that aren't valid JSON: 2, 4.");
    expect(jsonlToJson('x\ny', { skipInvalid: true }).ok).toBe(false);
  });

  it('explains when the input is an ordinary JSON document', () => {
    const r = jsonlToJson('[\n  {"a": 1},\n  {"a": 2}\n]');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]!.title).toBe('This is a JSON document, not JSON Lines');
  });

  it('asks for input when there is none', () => {
    const r = jsonlToJson('  \n\n');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]!.code).toBe('empty');
  });

  it('handles 50,000 lines quickly', () => {
    const text = Array.from({ length: 50_000 }, (_, i) => `{"id":${i},"name":"user ${i}"}`).join('\n');
    const t = performance.now();
    const r = jsonlToJson(text);
    expect(r.ok && r.records).toBe(50_000);
    expect(performance.now() - t).toBeLessThan(3000);
  });
});

describe('jsonToJsonl', () => {
  it('writes each item of the array as one compact line, keeping every digit', () => {
    const r = jsonToJsonl('[\n {"id": 12345678901234567890, "tags": ["a,b", "]"]},\n {"s": "x\\"y,z"},\n 3, [1, [2]]\n]');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text).toBe('{"id":12345678901234567890,"tags":["a,b","]"]}\n{"s":"x\\"y,z"}\n3\n[1,[2]]\n');
    expect(r.records).toBe(4);
    expect(r.notes[0]).toBe('Wrote 4 items as 4 lines.');
  });

  it('can sort keys, and turns a non-array into one line', () => {
    expect(jsonToJsonl('[{"b":1,"a":2}]', { sortKeys: true }).ok && jsonToJsonl('[{"b":1,"a":2}]', { sortKeys: true })).toMatchObject({ text: '{"a":2,"b":1}\n' });
    const one = jsonToJsonl('{"a": 1}');
    expect(one.ok && one.text).toBe('{"a":1}\n');
    expect(one.ok && one.notes[0]).toContain("isn't an array");
    const empty = jsonToJsonl('[]');
    expect(empty.ok && empty.text).toBe('');
  });

  it('round-trips with jsonlToJson', () => {
    const lines = '{"a":1,"b":[1,2,{"c":"d,e"}]}\n"text with \\"quotes\\""\n-12345678901234567890\n';
    const json = jsonlToJson(lines);
    expect(json.ok).toBe(true);
    if (!json.ok) return;
    const back = jsonToJsonl(json.text);
    expect(back.ok && back.text).toBe(lines);
  });

  it('reports syntax errors in the JSON', () => {
    const r = jsonToJsonl('[{"a":1},]');
    expect(r.ok).toBe(false);
  });
});

describe('repairText', () => {
  it('repairs broken JSON, formats it and lists what was wrong', () => {
    const r = repairText("{name: 'Ana', tags: ['a', 'b',], // note\n}");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.changed).toBe(true);
    expect(JSON.parse(r.text)).toEqual({ name: 'Ana', tags: ['a', 'b'] });
    expect(r.text).toContain('\n  "name": "Ana"');
    expect(r.problems.length).toBeGreaterThan(0);
    expect(r.notes[0]).toMatch(/^Repaired the JSON\. The validator found \d+ problems? in the input/);
  });

  it('can keep the repaired layout as it is', () => {
    const r = repairText("{'a':1,}", { format: false });
    expect(r.ok && r.text).toBe('{"a":1}');
  });

  it('leaves valid JSON alone, apart from formatting, and keeps big numbers', () => {
    const r = repairText('{"id":12345678901234567890}');
    expect(r.ok && r.changed).toBe(false);
    expect(r.ok && r.text).toBe('{\n  "id": 12345678901234567890\n}');
    expect(r.ok && r.notes[0]).toContain('already valid');
  });

  it('asks for input when there is none', () => {
    const r = repairText('   ');
    expect(r.ok).toBe(false);
  });
});

describe('EngineSession runs the new tools', () => {
  it('handles each request', () => {
    const s = new EngineSession();
    expect(s.handle({ op: 'json-escape', text: 'a"b', options: { quotes: true } })).toBe('"a\\"b"');
    expect(s.handle({ op: 'json-unescape', text: 'a\\"b' })).toMatchObject({ ok: true, text: 'a"b' });
    expect(s.handle({ op: 'jsonl-to-json', text: '1\n2' })).toMatchObject({ ok: true, records: 2 });
    expect(s.handle({ op: 'json-to-jsonl', text: '[1,2]' })).toMatchObject({ ok: true, text: '1\n2\n' });
    expect(s.handle({ op: 'json-repair', text: "{'a':1}" })).toMatchObject({ ok: true, changed: true });
  });
});
