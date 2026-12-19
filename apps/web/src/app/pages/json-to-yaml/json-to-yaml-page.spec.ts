import { renderTool } from '../../testing/render-tool';
import { JsonToYamlPage } from './json-to-yaml-page';

describe('JsonToYamlPage', () => {
  it('converts the sample, quoting values YAML would misread', async () => {
    const { output, stats } = await renderTool(JsonToYamlPage);
    expect(output()).toContain('apiVersion: apps/v1\nkind: Deployment\n');
    expect(output()).toContain('value: "on"');
    expect(output()).toContain('value: "1.10"');
    expect(output()).toContain('value: "2024-05-01"');
    expect(output()).toContain('notes: |-\n  Deployed by CI.\n  Roll back with: kubectl rollout undo\n');
    expect(stats()).toMatch(/lines/);
  });

  it('applies the indent and list options', async () => {
    const { output, el, choose } = await renderTool(JsonToYamlPage, { text: '{"a":{"b":[1,2]}}' });
    expect(output()).toBe('a:\n  b:\n    - 1\n    - 2\n');
    const [lists] = Array.from(el.querySelectorAll<HTMLSelectElement>('.bar select'));
    await choose(lists!, 'aligned');
    expect(output()).toBe('a:\n  b:\n  - 1\n  - 2\n');
    await choose(el.querySelector<HTMLSelectElement>('.out select')!, '4');
    expect(output()).toBe('a:\n    b:\n    - 1\n    - 2\n');
    const [quote, , start] = Array.from(el.querySelectorAll<HTMLInputElement>('.bar input[type=checkbox]'));
    await choose(start!, true);
    expect(output()!.startsWith('---\n')).toBe(true);
    await choose(quote!, true);
    expect(output()).toContain('a:');
  });

  it('shows problems in invalid JSON', async () => {
    const { el } = await renderTool(JsonToYamlPage, { text: '{"a": 1,}' });
    expect(el.querySelector('app-problems-list')?.textContent).toContain('Ln 1');
  });
});
