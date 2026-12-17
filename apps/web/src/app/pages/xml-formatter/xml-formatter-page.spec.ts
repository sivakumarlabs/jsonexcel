import { renderTool } from '../../testing/render-tool';
import { XmlFormatterPage } from './xml-formatter-page';

describe('XmlFormatterPage', () => {
  it('pretty prints and minifies, keeping mixed content', async () => {
    const { output, el, flush } = await renderTool(XmlFormatterPage, { text: '<a><b>1</b><p>Hi <i>Ada</i>!</p></a>', kind: 'xml' });
    expect(output()).toBe('<a>\n  <b>1</b>\n  <p>Hi <i>Ada</i>!</p>\n</a>\n');
    [...el.querySelectorAll<HTMLButtonElement>('[role=radio]')].find((b) => b.textContent!.includes('Minify'))!.click();
    await flush();
    expect(output()).toBe('<a><b>1</b><p>Hi <i>Ada</i>!</p></a>');
  });

  it('shows problems instead of output for broken XML', async () => {
    const { el } = await renderTool(XmlFormatterPage, { text: '<a>Tom & Jerry</a>', kind: 'xml' });
    expect(el.querySelector('app-problems-list')!.textContent).toContain('&amp;');
    expect(el.querySelector('.bad')!.textContent).toContain('Not well-formed');
  });
});
