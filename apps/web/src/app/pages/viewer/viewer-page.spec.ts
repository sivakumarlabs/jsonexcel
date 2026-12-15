import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EngineClient } from '../../core/engine/engine-client';
import { JsonHandoff } from '../../shared/json-handoff';
import { inPageWorker, settle } from '../../testing/in-page-worker';
import { ViewerPage } from './viewer-page';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('ViewerPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(EngineClient).useTransport(inPageWorker());
  });

  async function render(text: string) {
    TestBed.inject(JsonHandoff).give(text, 'orders.json');
    const fixture = TestBed.createComponent(ViewerPage);
    await fixture.whenStable();
    await settle();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll('[role=treeitem]')].map((r) => r.textContent!.replace(/\s+/g, '').replace(/Copy$/, ''));
    return { fixture, el, rows };
  }

  const DOC = '{"meta":{"v":1},"orders":[{"id":"A","total":98.00,"customer":{"city":"Chennai"}},{"id":"B","total":5,"customer":{"city":"Lagos"}}]}';

  it('opens handed-off JSON as a tree with the main list open', async () => {
    const { el, rows } = await render(DOC);
    expect(rows()).toEqual([
      '▾root{2}',
      '▸meta{1}',
      '▾orders[2]',
      '▾0{3}',
      'id:"A"',
      'total:98.00',
      '▾customer{1}',
      'city:"Chennai"',
      '▸1{3}B',
    ]);
    expect(el.querySelector('.summary')!.textContent!.replace(/\s+/g, '')).toContain('Maxdepth4Keys11Arrays1');
  });

  it('searches, reveals the match and describes it in the inspector', async () => {
    const { fixture, el } = await render(DOC);
    const search = el.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'lagos';
    search.dispatchEvent(new Event('input'));
    await wait(250);
    await settle();
    await fixture.whenStable();
    expect(el.querySelector('.counter')!.textContent).toBe('1 of 1');
    expect(el.querySelector('.row.on')!.textContent).toContain('"Lagos"');
    const inspector = el.querySelector('.inspector')!.textContent!.replace(/\s+/g, '');
    expect(inspector).toContain('$.orders[1].customer.city');
    expect(inspector).toContain('Typestring');
    expect(inspector).toContain('Samekeyin2of2orders');
  });

  it('shows problems instead of a tree for invalid JSON', async () => {
    const { el } = await render('{"a": 1,}');
    expect(el.querySelector('.empty')!.textContent).toContain('This JSON has 1 problem.');
  });
});
