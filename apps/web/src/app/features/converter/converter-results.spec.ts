import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { EngineClient } from '../../core/engine/engine-client';
import { type Signal, setAnalyticsSink } from '../../core/analytics/events';
import { inPageWorker, settle } from '../../testing/in-page-worker';
import { ConverterResults } from './converter-results';
import { ConverterStore } from './converter.store';

describe('ConverterResults feedback', () => {
  let sent: Signal[];

  beforeEach(async () => {
    sent = [];
    setAnalyticsSink((s) => sent.push(s));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(EngineClient).useTransport(inPageWorker());
    URL.createObjectURL ??= () => 'blob:test';
    URL.revokeObjectURL ??= () => undefined;
    HTMLAnchorElement.prototype.click = () => undefined; // no real download in tests
    const store = TestBed.inject(ConverterStore);
    store.loadSample('orders');
    await settle();
    await store.download('xlsx');
  });

  afterEach(() => setAnalyticsSink(null));

  function render() {
    const fixture = TestBed.createComponent(ConverterResults);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('.feedback button')].find((b) => b.textContent?.trim() === label)!;
    return { fixture, el, button };
  }

  it('asks the question from the mockup and sends only a fixed "yes"', async () => {
    const { fixture, el, button } = render();
    expect(el.querySelector('.feedback')?.textContent).toContain('Did this file come out the way you expected?');
    expect(el.querySelector('.feedback')?.textContent).toContain('Your data is never included.');
    sent = [];
    button('Yes').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(sent).toEqual([{ kind: 'feedback', answer: 'yes' }]);
    expect(el.querySelector('.feedback')?.textContent).toContain('Thanks');
    expect(el.querySelector('.feedback a')).toBeNull();
  });

  it('after "Not quite" offers fixed reasons and the GitHub issue link', async () => {
    const { fixture, el, button } = render();
    sent = [];
    button('Not quite').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const labels = [...el.querySelectorAll('.feedback button')].map((b) => b.textContent?.trim());
    expect(labels).toEqual([
      'Wrong sheets or columns',
      'Nested data split badly',
      'Numbers or dates wrong',
      'Something missing',
      'Something else',
    ]);
    const link = el.querySelector<HTMLAnchorElement>('.feedback a')!;
    expect(link.href).toBe('https://github.com/sivakumarlabs/jsonexcel/issues/new');
    expect(link.rel).toBe('noopener');
    expect(el.querySelector('textarea, .feedback input')).toBeNull(); // no free text anywhere

    button('Nested data split badly').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(sent).toEqual([
      { kind: 'feedback', answer: 'no' },
      { kind: 'feedback', answer: 'nesting' },
    ]);
    expect(el.querySelector('.feedback')?.textContent).toContain('Thanks');
    expect(el.querySelector('.feedback a')).not.toBeNull();
    expect(el.querySelector('.feedback [role=status]')?.textContent).toContain('Feedback sent');
  });

  it('has a breadcrumb and links back to the earlier steps', () => {
    const { el } = render();
    const crumbs = el.querySelector('nav.crumbs')!;
    expect(crumbs.getAttribute('aria-label')).toBe('Breadcrumb');
    const links = [...crumbs.querySelectorAll('a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links[0]).toEqual(['Home', '/']);
    expect(links[1]?.[1]).toBe('/?app=edit'); // the document, back to the preview
    expect(crumbs.querySelector('[aria-current=page]')?.textContent).toBe('Download');

    const steps = [...el.querySelectorAll('.steps a')].map((a) => [a.textContent?.replace(/\s+/g, ' ').trim(), a.getAttribute('href')]);
    expect(steps).toEqual([
      ['✓ Add JSON (done, go back)', '/?app=start'],
      ['✓ Preview and configure (done, go back)', '/?app=edit'],
    ]);
    expect(el.querySelector('.steps [aria-current=step]')?.textContent).toContain('Download');
    expect(el.querySelector('.steps [aria-current=step] a')).toBeNull();

    const back = [...el.querySelectorAll<HTMLAnchorElement>('.next a')].find((a) => a.textContent?.includes('Back to preview'));
    expect(back?.getAttribute('href')).toBe('/?app=edit');
  });
});

describe('ConverterResults Open in Viewer', () => {
  it('hands the same JSON to the Viewer in memory, even for a sample', async () => {
    const sent: Signal[] = [];
    setAnalyticsSink((s) => sent.push(s));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(EngineClient).useTransport(inPageWorker());
    URL.createObjectURL ??= () => 'blob:test';
    URL.revokeObjectURL ??= () => undefined;
    HTMLAnchorElement.prototype.click = () => undefined;
    const store = TestBed.inject(ConverterStore);
    store.loadSample('orders');
    await settle();
    await store.download('xlsx');
    const router = TestBed.inject(Router);
    const go = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(ConverterResults);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const cards = [...el.querySelectorAll('.next .t')].map((t) => t.textContent?.trim());
    expect(cards).toEqual(['Back to preview', 'Open in Viewer', 'Convert another file', 'Adjust settings', 'Copy as table']);
    sent.length = 0;
    [...el.querySelectorAll<HTMLButtonElement>('.next button')].find((b) => b.textContent?.includes('Open in Viewer'))!.click();

    expect(go).toHaveBeenCalledWith('/json-viewer');
    expect(TestBed.inject(JsonHandoff).take()).toEqual({ text: store.text(), name: store.source().name });
    expect(sent).toEqual([{ kind: 'handoff' }]);
    setAnalyticsSink(null);
  });
});
