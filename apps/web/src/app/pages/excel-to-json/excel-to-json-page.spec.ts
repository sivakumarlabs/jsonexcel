import { renderTool } from '../../testing/render-tool';
import { ExcelToJsonPage } from './excel-to-json-page';

describe('ExcelToJsonPage', () => {
  it('opens with the sample workbook converted, sheet by sheet', async () => {
    const { output, el, flush } = await renderTool(ExcelToJsonPage);
    await flush();
    const sheets = [...el.querySelectorAll('.sheet-name')].map((s) => s.textContent!.trim());
    expect(sheets.length).toBeGreaterThan(0);
    const rows = JSON.parse(output()!) as unknown[];
    expect(Array.isArray(rows)).toBe(true);
    expect(rows.length).toBeGreaterThan(0);
  });
});
