import { renderTool } from '../../testing/render-tool';
import { JsonPathPage } from './jsonpath-page';

describe('JsonPathPage', () => {
  it('runs the sample query, then paths, then reports a broken query', async () => {
    const { output, el, type, flush, stats } = await renderTool(JsonPathPage);
    expect(JSON.parse(output()!)).toEqual(['Sayings of the Century', 'Moby Dick']);
    expect(stats()).toBe('2 matches');
    [...el.querySelectorAll<HTMLButtonElement>('[role=radio]')].find((b) => b.textContent!.trim() === 'Paths')!.click();
    await flush();
    expect(JSON.parse(output()!)).toEqual(['$.store.book[0].title', '$.store.book[2].title']);
    await type(el.querySelector<HTMLInputElement>('#jp-q')!, '$.store.book[');
    expect(el.querySelector('.q-err')).not.toBeNull();
  });
});
