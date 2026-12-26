import { renderTool } from '../../testing/render-tool';
import { JsonToTypeScriptPage } from './json-to-typescript-page';

describe('JsonToTypeScriptPage', () => {
  it('generates types for the sample', async () => {
    const { output, stats } = await renderTool(JsonToTypeScriptPage);
    expect(output()).toContain('export interface Root {\n  id: number;\n');
    expect(output()).toContain('  customer: Customer;\n  items: Item[];\n');
    expect(output()).toContain('  phone: null;');
    expect(output()).toContain('  giftWrap?: boolean;');
    expect(output()).toContain('export interface Address {');
    expect(stats()).toMatch(/lines/);
  });

  it('applies the options', async () => {
    const { output, el, choose } = await renderTool(JsonToTypeScriptPage, { text: '{"user":{"id":1}}' });
    expect(output()).toBe('export interface Root {\n  user: User;\n}\n\nexport interface User {\n  id: number;\n}\n');
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=text]')!, 'api response');
    expect(output()).toMatch(/^export interface ApiResponse \{/);
    await choose(el.querySelector<HTMLSelectElement>('.bar select')!, 'type');
    expect(output()).toMatch(/^export type ApiResponse = \{/);
    const [exp, ro] = Array.from(el.querySelectorAll<HTMLInputElement>('.bar input[type=checkbox]'));
    await choose(exp!, false);
    await choose(ro!, true);
    await choose(el.querySelector<HTMLSelectElement>('.out select')!, '4');
    expect(output()).toBe('type ApiResponse = {\n    readonly user: User;\n};\n\ntype User = {\n    readonly id: number;\n};\n');
    // Several option changes, each waiting for the engine: slower than the default 5 s on a busy machine.
  }, 15_000);

  it('shows problems in invalid JSON', async () => {
    const { el } = await renderTool(JsonToTypeScriptPage, { text: '{"a": 1,}' });
    expect(el.querySelector('app-problems-list')?.textContent).toContain('Ln 1');
  });
});
