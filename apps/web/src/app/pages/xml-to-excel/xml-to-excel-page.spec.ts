import { renderTool } from '../../testing/render-tool';
import { XmlToExcelPage } from './xml-to-excel-page';

describe('XmlToExcelPage', () => {
  it('previews the sample as sheets of rows', async () => {
    const { el, stats } = await renderTool(XmlToExcelPage);
    expect(el.querySelector('app-data-grid')).not.toBeNull();
    expect(el.querySelector('app-data-grid')!.textContent).toContain('@id');
    expect(stats()).toMatch(/sheets, \d+ rows/);
    expect(el.querySelector<HTMLButtonElement>('.bar .btn-primary')!.textContent!.trim()).toBe('Download .xlsx');
  });

  it('lists problems for XML that is not well-formed', async () => {
    const { el } = await renderTool(XmlToExcelPage, { text: '<a><b></a>', kind: 'xml' });
    expect(el.querySelector('app-problems-list')).not.toBeNull();
    expect(el.querySelector<HTMLButtonElement>('.bar .btn-primary')!.disabled).toBe(true);
  });
});
