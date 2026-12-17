import { renderTool } from '../../testing/render-tool';
import { CsvToJsonPage } from './csv-to-json-page';

describe('CsvToJsonPage', () => {
  it('converts the sample with typed values', async () => {
    const { output } = await renderTool(CsvToJsonPage);
    const rows = JSON.parse(output()!) as Record<string, unknown>[];
    expect(rows.length).toBeGreaterThan(1);
    expect(Object.keys(rows[0]!).length).toBeGreaterThan(1);
  });

  it('reads a handed-over CSV, keeps leading zeros, and follows the options', async () => {
    const { output, el, choose } = await renderTool(CsvToJsonPage, { text: 'id;zip;ok\n1;01234;true\n', kind: 'csv' });
    expect(JSON.parse(output()!)).toEqual([{ id: 1, zip: '01234', ok: true }]);
    const types = el.querySelector<HTMLInputElement>('.bar input[type=checkbox]')!;
    await choose(types, false);
    expect(JSON.parse(output()!)).toEqual([{ id: '1', zip: '01234', ok: 'true' }]);
  });
});
