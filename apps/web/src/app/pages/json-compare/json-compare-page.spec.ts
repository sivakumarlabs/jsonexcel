import { renderTool } from '../../testing/render-tool';
import { JsonComparePage } from './json-compare-page';

describe('JsonComparePage', () => {
  it('compares only when asked, then shows both documents side by side', async () => {
    const { el, flush } = await renderTool(JsonComparePage);
    expect(el.querySelector('.changes')).toBeNull();
    expect(el.querySelector('app-compare-view')).toBeNull();
    const compare = [...el.querySelectorAll<HTMLButtonElement>('.bar .btn')].find((b) => b.textContent!.trim() === 'Compare')!;
    compare.click();
    await flush();
    const kinds = [...el.querySelectorAll('.changes li')].map((li) => li.className);
    expect(kinds).toContain('changed');
    expect(el.querySelector('.changes')!.textContent).toContain('$.status');
    const changed = [...el.querySelectorAll('app-compare-view .cv-row.changed')].map((r) => r.textContent!.replace(/\s+/g, ' '));
    expect(changed.some((t) => t.includes('"status": "paid"') && t.includes('"status": "shipped"'))).toBe(true);
    expect(el.querySelector('app-compare-view mark')).not.toBeNull();
    expect(el.querySelector('app-compare-view .cv-row.removed')!.textContent).toContain('coupon');
    expect(el.querySelector('app-compare-view .cv-row.added')).not.toBeNull();
  });

  it('marks the result out of date after editing, and compares again', async () => {
    const { el, flush, type, input } = await renderTool(JsonComparePage);
    (el.querySelector('.bar .btn-primary') as HTMLButtonElement).click();
    await flush();
    const edit = el.querySelector<HTMLButtonElement>('.bar .btn-primary')!;
    expect(edit.textContent!.trim()).toBe('Edit documents');
    edit.click();
    await flush();
    await type(input(), '{"status": "paid"}');
    expect(el.querySelector('.result [role=status]')!.textContent).toContain('out of date');
    (el.querySelector('.bar .btn-primary') as HTMLButtonElement).click();
    await flush();
    expect(el.querySelector('.result [role=status]')!.textContent).not.toContain('out of date');
  });

  it('opens full screen and closes it again', async () => {
    const { el, flush } = await renderTool(JsonComparePage);
    const full = [...el.querySelectorAll<HTMLButtonElement>('.bar .btn')].find((b) => b.textContent!.includes('Full screen'))!;
    full.click();
    await flush();
    expect(el.querySelector('.frame')!.classList).toContain('full');
    expect(full.textContent!.trim()).toBe('Exit full screen');
    full.click();
    await flush();
    expect(el.querySelector('.frame')!.classList).not.toContain('full');
  });
});
