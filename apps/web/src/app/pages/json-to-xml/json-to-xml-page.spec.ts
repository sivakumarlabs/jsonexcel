import { renderTool } from '../../testing/render-tool';
import { JsonToXmlPage } from './json-to-xml-page';

describe('JsonToXmlPage', () => {
  it('converts the sample with attributes and escaped text', async () => {
    const { output } = await renderTool(JsonToXmlPage);
    expect(output()).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(output()).toContain('<order id="1041" status="paid">');
    expect(output()).toContain('Ben Kim &amp; Co');
  });

  it('refuses an invalid root name and keeps the last valid one', async () => {
    const { output, el, choose } = await renderTool(JsonToXmlPage, { text: '[1]' });
    expect(output()).toContain('<root>');
    const root = el.querySelector<HTMLInputElement>('.bar input.name')!;
    await choose(root, '1bad');
    expect(root.value).toBe('root');
    expect(el.querySelector('.below')!.textContent).toContain('Element names start with a letter');
    await choose(root, 'list');
    expect(output()).toContain('<list>');
  });
});
