import { renderTool } from '../../testing/render-tool';
import { XPathPage } from './xpath-page';

describe('XPathPage', () => {
  it('lists matching nodes with their location, and values for functions', async () => {
    const { el, type, stats } = await renderTool(XPathPage);
    expect(stats()).toBe('1 match');
    expect(el.querySelector('.matches .where')!.textContent).toContain('/orders/order[1]/customer/name');
    expect(el.querySelector('.matches pre')!.textContent).toBe('<name>Ana Silva</name>');
    const q = el.querySelector<HTMLInputElement>('#xp-q')!;
    await type(q, 'count(//item)');
    expect(el.querySelector('.value-out output')!.textContent).toBe('5');
    await type(q, '//order[');
    expect(el.querySelector('.q-err')).not.toBeNull();
  });

  it('gives a default namespace the prefix d:', async () => {
    // jsdom's XPath can't match default-namespace elements through a prefix; the
    // //d:entry match itself is checked in a real browser.
    const { el } = await renderTool(XPathPage, { text: '<feed xmlns="urn:x"><entry/><entry/></feed>', kind: 'xml' });
    expect(el.querySelector('.q-hint')!.textContent).toContain('/d:feed');
  });
});
