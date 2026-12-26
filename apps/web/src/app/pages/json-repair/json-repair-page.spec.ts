import { renderTool } from '../../testing/render-tool';
import { JsonRepairPage } from './json-repair-page';

describe('JsonRepairPage', () => {
  it('repairs the sample and lists what was wrong', async () => {
    const { output, el } = await renderTool(JsonRepairPage);
    expect(JSON.parse(output()!)).toEqual({
      name: 'orders-api',
      replicas: 3,
      debug: true,
      owner: null,
      tags: ['api', 'orders'],
      limits: { rpm: 600 },
    });
    expect(output()).toContain('\n  "name": "orders-api"');
    const found = el.querySelectorAll('.found li');
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]!.textContent).toMatch(/Ln \d+, Col \d+/);
    expect(el.querySelector('.below')?.textContent).toContain('Repaired the JSON.');
  });

  it('can keep the repaired layout, and leaves valid JSON alone', async () => {
    const { output, el, choose, type, input } = await renderTool(JsonRepairPage, { text: "{'a':1,}" });
    expect(output()).toBe('{\n  "a": 1\n}');
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=checkbox]')!, false);
    expect(output()).toBe('{"a":1}');
    await type(input(), '{"ok": true}');
    expect(el.querySelector('.below')?.textContent).toContain('already valid');
    expect(el.querySelector('.found')).toBeNull();
  });

  it('never offers the repair button inside the result', async () => {
    const { el } = await renderTool(JsonRepairPage);
    expect(el.textContent).not.toContain('Try automatic repair');
  });
});
