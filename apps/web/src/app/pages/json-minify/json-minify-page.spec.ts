import { renderTool } from '../../testing/render-tool';
import { JsonMinifyPage } from './json-minify-page';

describe('JsonMinifyPage', () => {
  it('minifies the sample, keeps every digit and shows the saving', async () => {
    const { output, stats } = await renderTool(JsonMinifyPage);
    expect(output()).toBe(
      '{"service":"orders-api","version":"2.4.0","replicas":3,"owner":{"team":"Platform","email":"platform@example.com"},"features":["search","export","webhooks"],"limits":{"requestsPerMinute":600,"maxPayloadKb":512},"lastOrderId":12345678901234567890}',
    );
    expect(stats()).toMatch(/^\d+ B → \d+ B · \d+% smaller$/);
  });

  it('sorts keys when asked, and says when there is nothing to remove', async () => {
    const { output, el, choose, stats } = await renderTool(JsonMinifyPage, { text: '{"b":1,"a":{"d":2,"c":3}}' });
    expect(stats()).toContain('already minified');
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=checkbox]')!, true);
    expect(output()).toBe('{"a":{"c":3,"d":2},"b":1}');
  });

  it('shows problems in invalid JSON', async () => {
    const { el } = await renderTool(JsonMinifyPage, { text: '{"a": 1,}' });
    expect(el.querySelector('app-problems-list')?.textContent).toContain('Ln 1');
  });
});
