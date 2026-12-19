import { renderTool } from '../../testing/render-tool';
import { JsonComparePage } from './json-compare-page';

describe('JsonComparePage', () => {
  it('lists the sample’s changes by kind, with paths', async () => {
    const { el } = await renderTool(JsonComparePage);
    const kinds = [...el.querySelectorAll('.changes li')].map((li) => li.className);
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds).toContain('changed');
    expect(el.querySelector('.changes')!.textContent).toContain('$');
  });
});
