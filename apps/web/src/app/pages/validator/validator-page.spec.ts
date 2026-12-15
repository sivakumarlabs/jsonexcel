import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EngineClient } from '../../core/engine/engine-client';
import { JsonHandoff } from '../../shared/json-handoff';
import { inPageWorker, settle } from '../../testing/in-page-worker';
import { ValidatorPage } from './validator-page';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('ValidatorPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(EngineClient).useTransport(inPageWorker());
  });

  async function render(text: string) {
    TestBed.inject(JsonHandoff).give(text, 'test.json');
    const fixture = TestBed.createComponent(ValidatorPage);
    await fixture.whenStable();
    await wait(300);
    await settle();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('explains an error with its line, column and a fix preview, then applies the fix', async () => {
    const el = await render('{\n  "name": "Ada",\n  "tags": ["a", "b",]\n}');
    expect(el.querySelector('.banner')!.textContent).toContain('Invalid JSON: 1 problem found.');
    const item = el.querySelector('.list li')!;
    expect(item.textContent).toContain('Line 3, column 20');
    expect(item.querySelector('.diff .del')!.textContent).toContain('"tags": ["a", "b",]');
    expect(item.querySelector('.diff .add')!.textContent).toContain('"tags": ["a", "b"]');

    (item.querySelector('.acts .btn-primary') as HTMLButtonElement).click();
    await wait(300);
    await settle();
    expect(el.querySelector('.banner')!.textContent).toContain('Valid JSON.');
    expect(el.querySelector('.foot')!.textContent).toContain('4 lines');
  });

  it('reports a structure summary for valid JSON', async () => {
    const el = await render('{"a":[{"b":1},{"b":2}]}');
    expect(el.querySelector('.banner')!.textContent).toMatch(/Valid JSON\.\s+3 objects, 1 array, 3 keys, nested 3 levels deep\./);
  });
});
