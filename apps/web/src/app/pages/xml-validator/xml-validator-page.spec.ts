import { renderTool } from '../../testing/render-tool';
import { XmlValidatorPage } from './xml-validator-page';

describe('XmlValidatorPage', () => {
  it('explains the sample’s first problem and fixes it in one click', async () => {
    const { el, flush } = await renderTool(XmlValidatorPage);
    expect(el.querySelector('.banner')!.textContent).toContain('Invalid XML');
    expect(el.querySelector('.where')!.textContent).toContain('Line 4');
    el.querySelector<HTMLButtonElement>('.banner .btn')!.click();
    await flush();
    // The & is fixed; the next problem is the mismatched </Total>.
    expect(el.querySelector('.where')!.textContent).toContain('Line 9');
  });

  it('confirms well-formed XML with a summary', async () => {
    const { el } = await renderTool(XmlValidatorPage, { text: '<a x="1"><b/><b/></a>', kind: 'xml' });
    expect(el.querySelector('.banner')!.textContent).toContain('Well-formed XML.');
    expect(el.querySelector('.banner')!.textContent).toContain('3 elements and 1 attribute');
  });
});
