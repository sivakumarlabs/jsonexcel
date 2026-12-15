import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EngineClient } from '../../core/engine/engine-client';
import { JsonHandoff } from '../../shared/json-handoff';
import { inPageWorker, settle } from '../../testing/in-page-worker';
import { JsonToCsvPage } from './json-to-csv-page';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('JsonToCsvPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(EngineClient).useTransport(inPageWorker());
  });

  async function render(handoff?: string) {
    if (handoff) TestBed.inject(JsonHandoff).give(handoff, 'people.json');
    const fixture = TestBed.createComponent(JsonToCsvPage);
    const el = fixture.nativeElement as HTMLElement;
    const flush = async () => {
      await fixture.whenStable();
      await wait(250);
      await settle();
      await fixture.whenStable();
    };
    await flush();
    const csv = () => el.querySelector<HTMLTextAreaElement>('textarea.csv')?.value ?? null;
    return { el, csv, flush };
  }

  it('opens with the example converted', async () => {
    const { el, csv } = await render();
    expect(csv()!.split('\n')[0]).toBe('name,team.id,team.label,remote');
    expect(el.querySelector('.stats')!.textContent!.trim()).toBe('3 rows · 4 columns');
  });

  it('re-converts when the delimiter or array rule changes', async () => {
    const { el, csv, flush } = await render('[{"id":1,"tags":["a","b"]}]');
    expect(csv()).toBe('id,tags\n1,a; b\n');
    const [delimiter, , values] = [...el.querySelectorAll<HTMLSelectElement>('select')];
    delimiter!.value = 'semicolon';
    delimiter!.dispatchEvent(new Event('change'));
    values!.value = 'columns';
    values!.dispatchEvent(new Event('change'));
    await flush();
    expect(csv()).toBe('id;tags[0];tags[1]\n1;a;b\n');
    expect(el.querySelector('.bar .btn-primary')!.textContent!.trim()).toBe('Download .csv');
  });

  it('lists problems instead of CSV for invalid JSON', async () => {
    const { el, csv } = await render('[{"a": 1},]');
    expect(csv()).toBeNull();
    expect(el.querySelector('app-problems-list')!.textContent).toContain('Trailing comma');
    expect(el.querySelector<HTMLButtonElement>('.bar .btn-primary')!.disabled).toBe(true);
  });
});
