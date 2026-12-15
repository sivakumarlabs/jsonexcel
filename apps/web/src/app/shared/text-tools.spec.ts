import { applyTextEdits, countLines, lineAt } from './text-tools';

describe('text tools', () => {
  it('applies several edits against the original offsets', () => {
    const text = `{'a': 1,}`;
    const out = applyTextEdits(text, [
      { offset: 1, length: 3, text: '"a"' },
      { offset: 7, length: 1, text: '' },
    ]);
    expect(out).toBe('{"a": 1}');
  });

  it('counts lines and finds the line around an offset', () => {
    expect(countLines('')).toBe(0);
    expect(countLines('{}')).toBe(1);
    expect(countLines('{\n  "a": 1\n}\n')).toBe(4);
    const text = '{\n  "a": 1\n}';
    expect(lineAt(text, 0)).toBe('{');
    expect(lineAt(text, 4)).toBe('  "a": 1');
    expect(lineAt(text, text.length)).toBe('}');
  });
});
