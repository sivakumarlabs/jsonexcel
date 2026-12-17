import { TestBed } from '@angular/core/testing';
import type { Type } from '@angular/core';
import { provideRouter } from '@angular/router';
import { EngineClient } from '../core/engine/engine-client';
import { JsonHandoff, type HandoffKind } from '../shared/json-handoff';
import { inPageWorker, settle } from './in-page-worker';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Renders a tool page against a real in-page engine, optionally with a
 * handed-over document, and waits for its first result.
 */
export async function renderTool<T>(component: Type<T>, handoff?: { text: string; kind?: HandoffKind; name?: string }) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  TestBed.inject(EngineClient).useTransport(inPageWorker());
  if (handoff) TestBed.inject(JsonHandoff).give(handoff.text, handoff.name ?? 'data', handoff.kind ?? 'json');
  const fixture = TestBed.createComponent(component);
  const el = fixture.nativeElement as HTMLElement;
  const flush = async () => {
    await fixture.whenStable();
    await wait(260);
    await settle();
    await fixture.whenStable();
    await settle();
    await fixture.whenStable();
  };
  await flush();
  /** Text of the read-only editor in the output pane. */
  const output = () => el.querySelector<HTMLTextAreaElement>('.out textarea')?.value ?? null;
  const input = () => el.querySelector<HTMLTextAreaElement>('.pane textarea')!;
  const type = async (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await flush();
  };
  const choose = async (field: HTMLSelectElement | HTMLInputElement, value?: string | boolean) => {
    if (typeof value === 'boolean') (field as HTMLInputElement).checked = value;
    else if (value !== undefined) field.value = value;
    field.dispatchEvent(new Event('change'));
    await flush();
  };
  const stats = () => el.querySelector('.stats')?.textContent?.trim() ?? '';
  return { fixture, el, flush, output, input, type, choose, stats };
}
