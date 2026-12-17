import { renderTool } from '../../testing/render-tool';
import { SampleDataPage } from './sample-data-page';

describe('SampleDataPage', () => {
  it('generates the same records for the same seed', async () => {
    const { output, stats, el, choose } = await renderTool(SampleDataPage);
    const first = output()!;
    const rows = JSON.parse(first) as Record<string, unknown>[];
    expect(rows).toHaveLength(10);
    expect(['pending', 'paid', 'shipped']).toContain(rows[0]!['status']);
    expect(stats()).toBe('10 records from the schema');
    const count = el.querySelectorAll<HTMLInputElement>('.bar input[type=number]')[0]!;
    await choose(count, '3');
    expect(JSON.parse(output()!)).toEqual(rows.slice(0, 3));
  });
});
