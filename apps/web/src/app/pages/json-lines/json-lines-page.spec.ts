import { renderTool } from '../../testing/render-tool';
import { JsonToJsonlPage, JsonlToJsonPage } from './json-lines-page';

describe('JsonlToJsonPage', () => {
  it('turns the sample lines into an array, keeping every digit', async () => {
    const { output, el } = await renderTool(JsonlToJsonPage);
    const items = JSON.parse(output()!) as { id: number }[];
    expect(items.map((i) => i.id)).toEqual([1041, 1042, 1043]);
    expect(output()).toContain('"trace": 12345678901234567890');
    expect(el.querySelector('.below')?.textContent).toContain('Read 3 lines as 3 items of an array.');
  });

  it('reports a bad line by its number, or skips it when asked', async () => {
    const { output, el, choose } = await renderTool(JsonlToJsonPage, { text: '{"a":1}\n{"a":2,}\n{"a":3}' });
    expect(el.querySelector('app-problems-list')?.textContent).toContain('Ln 2');
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=checkbox]')!, true);
    expect(JSON.parse(output()!)).toEqual([{ a: 1 }, { a: 3 }]);
    expect(el.querySelector('.below')?.textContent).toContain("Left out 1 line that isn't valid JSON: 2.");
  });

  it('applies the indent option', async () => {
    const { output, el, choose } = await renderTool(JsonlToJsonPage, { text: '{"a":1}' });
    await choose(el.querySelector<HTMLSelectElement>('.out select')!, '4');
    expect(output()).toBe('[\n    {\n        "a": 1\n    }\n]');
  });
});

describe('JsonToJsonlPage', () => {
  it('writes each item of the sample on its own line', async () => {
    const { output } = await renderTool(JsonToJsonlPage);
    const lines = output()!.split('\n');
    expect(lines).toHaveLength(4); // three items and the final line break
    expect(lines[0]).toBe('{"id":1041,"event":"order.created","customer":"Ana Lima","total":25.5}');
    expect(lines[2]).toContain('"note":"Refund requested by phone.\\nApproved by Dana."');
    expect(lines[3]).toBe('');
  });

  it('sorts keys when asked', async () => {
    const { output, el, choose } = await renderTool(JsonToJsonlPage, { text: '[{"b":1,"a":2}]' });
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=checkbox]')!, true);
    expect(output()).toBe('{"a":2,"b":1}\n');
  });
});
