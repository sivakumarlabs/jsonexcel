import { renderTool } from '../../testing/render-tool';
import { XmlViewerPage } from './xml-viewer-page';

describe('XmlViewerPage', () => {
  it('shows the sample as a tree, inspects a node and searches', async () => {
    const { el, flush, type } = await renderTool(XmlViewerPage);
    const rows = () => [...el.querySelectorAll('[role=treeitem]')];
    expect(rows()[0]!.textContent).toContain('orders');
    expect(rows()[0]!.textContent).toContain('exported=');
    (rows()[1] as HTMLElement).click();
    await flush();
    expect(el.querySelector('.inspector output')!.textContent).toBe('/orders/order[1]');
    await type(el.querySelector<HTMLInputElement>('input[type=search]')!, 'Daniel Okafor');
    expect(el.querySelector('.counter')!.textContent).toContain('1 of 1');
    expect(el.querySelector('.inspector output')!.textContent).toContain('/orders/order[3]/customer/name');
  });

  it('lists problems for XML that is not well-formed', async () => {
    const { el } = await renderTool(XmlViewerPage, { text: '<a><b></a>', kind: 'xml' });
    expect(el.textContent).toContain('This XML has 1 problem');
  });
});
