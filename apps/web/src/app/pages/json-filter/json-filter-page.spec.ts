import { renderTool } from '../../testing/render-tool';
import { JsonFilterPage } from './json-filter-page';

describe('JsonFilterPage', () => {
  it('keeps the sample rows that match all conditions and shows the JSONPath', async () => {
    const { output, el, stats, choose } = await renderTool(JsonFilterPage);
    expect((JSON.parse(output()!) as { id: number }[]).map((r) => r.id)).toEqual([1041, 1043, 1045]);
    expect(stats()).toBe('3 of 5 rows kept');
    expect(el.querySelector('.jp code')!.textContent).toContain('?');
    const value = el.querySelectorAll<HTMLInputElement>('.row .value')[1]!;
    value.value = '40';
    value.dispatchEvent(new Event('input'));
    await choose(el.querySelector<HTMLSelectElement>('.lead select')!, 'any');
    expect(stats()).toBe('4 of 5 rows kept');
  });
});
