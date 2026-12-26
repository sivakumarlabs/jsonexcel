import { renderTool } from '../../testing/render-tool';
import { JsonEscapePage, JsonUnescapePage } from './json-escape-page';
import { JSON_ESCAPE_SAMPLE } from './json-escape-content';

describe('JsonEscapePage', () => {
  it('escapes the sample, and the unescape page reads it back', async () => {
    const { output, el, choose } = await renderTool(JsonEscapePage);
    expect(output()).toBe(
      '{\\n  \\"user\\": \\"Ana\\",\\n  \\"message\\": \\"Hi \\\\\\"Ana\\\\\\", your order shipped.\\",\\n  \\"path\\": \\"C:\\\\\\\\orders\\\\\\\\1041\\"\\n}\\n',
    );
    const [quotes, ascii] = Array.from(el.querySelectorAll<HTMLInputElement>('.bar input[type=checkbox]'));
    await choose(quotes!, true);
    expect(JSON.parse(output()!)).toBe(JSON_ESCAPE_SAMPLE);
    await choose(ascii!, true);
    expect(output()).toMatch(/^[\x20-\x7e]*$/);
  });

  it('escapes accents only when asked', async () => {
    const { output, el, choose } = await renderTool(JsonEscapePage, { text: 'café' });
    expect(output()).toBe('café');
    await choose(el.querySelectorAll<HTMLInputElement>('.bar input[type=checkbox]')[1]!, true);
    expect(output()).toBe('caf\\u00e9');
  });
});

describe('JsonUnescapePage', () => {
  it('unescapes the sample into JSON and offers the JSON tools', async () => {
    const { output, el } = await renderTool(JsonUnescapePage);
    expect(output()).toBe(JSON_ESCAPE_SAMPLE.trimEnd());
    const next = Array.from(el.querySelectorAll('.next button')).map((b) => b.textContent?.trim());
    expect(next).toEqual(['Open in Formatter', 'Open in Viewer', 'Escape it again']);
  });

  it('shows unknown escapes with their line, without offering a JSON repair', async () => {
    const { el } = await renderTool(JsonUnescapePage, { text: 'bad \\x escape' });
    const problems = el.querySelector('app-problems-list')?.textContent ?? '';
    expect(problems).toContain('Unknown escape \\x');
    expect(problems).toContain('Ln 1');
    expect(problems).not.toContain('Try automatic repair');
  });
});
