import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToolsPage } from './tools-page';

describe('ToolsPage', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ToolsPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const names = () => [...el.querySelectorAll('.name')].map((n) => n.textContent!.trim());
    const headings = () => [...el.querySelectorAll('h2.label')].map((n) => n.textContent!.trim());
    return { fixture, el, names, headings };
  }

  it('lists every tool by category, each a link to its page', async () => {
    const { el, names, headings } = await render();
    expect(headings()).toEqual(['Convert', 'View and check', 'Transform', 'Generate', 'XML']);
    expect(names()).toHaveLength(22);
    const links = [...el.querySelectorAll('a.tool')].map((a) => a.getAttribute('href'));
    expect(links).toHaveLength(22);
    expect(links).toContain('/xml-viewer');
    expect(links).toContain('/json-schema-validator');
    expect(new Set(links).size).toBe(22);
    expect(el.querySelectorAll('.tool.later a')).toHaveLength(0);
  });

  it('filters by search words and category', async () => {
    const { fixture, el, names, headings } = await render();
    const input = el.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = 'csv';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(names()).toEqual(['JSON to CSV', 'CSV to JSON', 'XML to Excel']);

    input.value = '';
    input.dispatchEvent(new Event('input'));
    [...el.querySelectorAll<HTMLButtonElement>('.chip')].find((b) => b.textContent!.trim() === 'Transform')!.click();
    await fixture.whenStable();
    expect(headings()).toEqual(['Transform']);
    expect(el.querySelector('.chip[aria-pressed=true]')!.textContent!.trim()).toBe('Transform');

    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el.querySelector('.none')!.textContent).toContain('No tools match “zzz”');
  });
});
