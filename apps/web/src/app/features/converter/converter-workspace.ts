import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  untracked,
} from '@angular/core';
import { ConverterEditor } from './converter-editor';
import { type ConverterStep } from './converter-nav';
import { ConverterResults } from './converter-results';
import { ConverterSettings } from './converter-settings';
import { ConverterStart } from './converter-start';
import { ConverterStore } from './converter.store';

/**
 * The full converter: screens 02–05 as states of "/". Steps that need data
 * fall back to an earlier step when there is none (e.g. after a reload, since
 * nothing is stored).
 */
@Component({
  selector: 'app-converter-workspace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConverterStart, ConverterEditor, ConverterSettings, ConverterResults],
  template: `
    @switch (shown()) {
      @case ('start') {
        <app-converter-start />
      }
      @case ('edit') {
        <app-converter-editor />
      }
      @case ('settings') {
        <app-converter-settings />
      }
      @case ('done') {
        <app-converter-results />
      }
    }
  `,
})
export class ConverterWorkspace {
  readonly step = input.required<ConverterStep>();
  private readonly store = inject(ConverterStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly shown = computed<ConverterStep>(() => {
    const step = this.step();
    const status = this.store.status();
    const hasInput = status !== 'empty';
    if (step === 'start') return 'start';
    if (step === 'edit') return hasInput ? 'edit' : 'start';
    if (step === 'settings') return status === 'valid' ? 'settings' : hasInput ? 'edit' : 'start';
    return this.store.result() ? 'done' : hasInput ? 'edit' : 'start';
  });

  constructor() {
    // Move focus to the new screen's heading so screen readers announce it.
    afterRenderEffect(() => {
      this.shown();
      untracked(() => {
        const h1 = this.host.nativeElement.querySelector('h1');
        if (!h1) return;
        h1.setAttribute('tabindex', '-1');
        h1.focus({ preventScroll: true });
      });
    });
  }
}
