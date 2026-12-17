import { renderTool } from '../../testing/render-tool';
import { XmlToJsonPage } from './xml-to-json-page';

describe('XmlToJsonPage', () => {
  it('converts the sample with arrays for repeated elements', async () => {
    const { output } = await renderTool(XmlToJsonPage);
    const json = JSON.parse(output()!);
    expect(json.orders.order).toHaveLength(3);
    expect(json.orders.order[0]['@id']).toBe(1041);
    expect(json.orders.order[1].items.item).toHaveLength(1);
  });

  it('follows the attribute and type options', async () => {
    const { output, el, choose } = await renderTool(XmlToJsonPage, { text: '<r a="1"><n>2</n></r>', kind: 'xml' });
    expect(JSON.parse(output()!)).toEqual({ r: { '@a': 1, n: 2 } });
    await choose(el.querySelectorAll<HTMLSelectElement>('.bar select')[0]!, '_');
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=checkbox]')!, false);
    expect(JSON.parse(output()!)).toEqual({ r: { _a: '1', n: '2' } });
  });
});
