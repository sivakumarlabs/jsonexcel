import { EngineSession } from '@jsonexcel/engine';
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

describe('ExcelToJsonPage nested JSON', () => {
  it('rebuilds a JSON to Excel workbook when Nested JSON is ticked, and suggests it until then', async () => {
    const doc = [
      { id: 1, customer: { name: 'Ana' }, items: [{ sku: 'A1', qty: 2 }] },
      { id: 2, customer: { name: 'Ben' }, items: [] },
    ];
    const session = new EngineSession();
    session.load(JSON.stringify(doc));
    const bytes = session.exportXlsx({}).bytes;
    const { el, flush, output, choose } = await renderTool(ExcelToJsonPage);
    const picker = el.querySelector<HTMLInputElement>('input[type=file]')!;
    const file = new File([new Uint8Array(bytes)], 'orders.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    Object.defineProperty(picker, 'files', { value: [file], configurable: true });
    picker.dispatchEvent(new Event('change'));
    await flush();
    await flush();

    expect(JSON.parse(output()!)).toEqual([{ id: 1, 'customer.name': 'Ana' }, { id: 2, 'customer.name': 'Ben' }]);
    expect(el.querySelector('.below')?.textContent).toContain('Tick Nested JSON');

    const nested = [...el.querySelectorAll<HTMLLabelElement>('.bar label')].find((l) => l.textContent?.includes('Nested JSON'))!.querySelector('input')!;
    await choose(nested, true);
    expect(JSON.parse(output()!)).toEqual(doc);
    expect(el.querySelector('.below')?.textContent).not.toContain('Tick Nested JSON');
    expect([...el.querySelectorAll('.sheet .muted')].map((m) => m.textContent?.trim())).toContain('1 row · inside data');
  });
});
