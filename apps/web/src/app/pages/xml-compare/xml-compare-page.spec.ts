import { renderTool } from '../../testing/render-tool';
import { XmlComparePage } from './xml-compare-page';

describe('XmlComparePage', () => {
  it('lists the sample’s changes by XPath, matching items by sku', async () => {
    const { el } = await renderTool(XmlComparePage);
    const rows = [...el.querySelectorAll('.changes li')].map((li) => `${li.className} ${li.querySelector('.path')!.textContent!.trim()}`);
    expect(rows).toContain('changed /order/@status');
    expect(rows).toContain("changed /order/items/item[@sku='B220']/@qty");
    expect(rows).toContain("added /order/items/item[@sku='C310']");
    expect(rows).toContain('removed /order/coupon');
    // Reordered attributes and items are not changes.
    expect(rows.some((r) => r.includes('@id') || r.includes("@sku='A100'"))).toBe(false);
    expect(el.querySelector('.below')!.textContent).toContain('/order/items/item by @sku');
  });

  it('reports which side is not well-formed', async () => {
    const { el, input, type } = await renderTool(XmlComparePage);
    await type(input(), '<order><item></order>');
    expect(el.querySelector('.side')?.textContent).toContain('original document is not well-formed');
  });
});
