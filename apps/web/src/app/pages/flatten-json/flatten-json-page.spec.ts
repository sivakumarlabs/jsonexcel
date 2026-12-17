import { renderTool } from '../../testing/render-tool';
import { FlattenJsonPage } from './flatten-json-page';

describe('FlattenJsonPage', () => {
  it('flattens to dot keys and unflattens back', async () => {
    const { output, el, flush } = await renderTool(FlattenJsonPage, { text: '{"a":{"b":1,"c":[true]}}' });
    expect(JSON.parse(output()!)).toEqual({ 'a.b': 1, 'a.c.0': true });
    [...el.querySelectorAll<HTMLButtonElement>('[role=radio]')].find((b) => b.textContent!.includes('Unflatten'))!.click();
    await flush();
    expect(JSON.parse(output()!)).toEqual({ a: { b: 1, c: [true] } });
  });
});
