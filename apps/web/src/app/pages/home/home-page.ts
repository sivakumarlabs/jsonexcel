import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ConverterNav, parseStep } from '../../features/converter/converter-nav';
import { ConverterStore } from '../../features/converter/converter.store';
import { ConverterWorkspace } from '../../features/converter/converter-workspace';
import { ACCEPT } from '../../features/converter/file-input';
import { QuickConverter } from '../../features/converter/quick-converter';
import { Icon } from '../../shared/icon';
import { FAQS } from './home-content';

/** True once the app has rendered in the browser (after hydration). */
let hydrated = false;

/**
 * "/": the homepage with the live converter in the hero (mockup 01), and the
 * full converter (02–05) as ?app=… states of the same URL.
 */
@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, QuickConverter, ConverterWorkspace],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
  host: {
    '(document:dragover)': 'onDragOver($event)',
    '(document:drop)': 'onDrop($event)',
    '(document:paste)': 'onPaste($event)',
    '(document:keydown)': 'onKey($event)',
  },
})
export class HomePage {
  private readonly store = inject(ConverterStore);
  private readonly nav = inject(ConverterNav);
  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');
  protected readonly accept = ACCEPT;
  protected readonly faqs = FAQS;

  private readonly app = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map((q) => parseStep(q.get('app')))), {
    initialValue: null,
  });

  /**
   * The prerendered HTML is always the homepage, so the first browser render
   * must match it; the converter states appear right after hydration.
   */
  private readonly ready = signal(hydrated);
  protected readonly step = computed(() => (this.ready() ? this.app() : null));

  constructor() {
    afterNextRender(() => {
      hydrated = true;
      this.ready.set(true);
    });
  }

  // ---- Page-wide input: drop, paste, shortcuts ---------------------------

  protected onDragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    if ((await this.store.openFile(file)) && this.step()) void this.nav.go('edit');
  }

  protected onPaste(event: ClipboardEvent): void {
    if (isEditable(event.target) || this.step() === 'settings') return;
    const text = event.clipboardData?.getData('text/plain');
    if (!text?.trim()) return;
    event.preventDefault();
    this.store.setText(text, { name: null }, true);
    if (this.step()) void this.nav.go('edit');
  }

  protected async onKey(event: KeyboardEvent): Promise<void> {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === 'o' && !event.shiftKey) {
      event.preventDefault();
      this.picker()?.nativeElement.click();
    } else if (key === 'enter' && this.store.status() === 'valid') {
      event.preventDefault();
      if (await this.store.download('xlsx')) void this.nav.go('done');
    } else if (key === 'f' && event.shiftKey && this.store.status() === 'valid') {
      event.preventDefault();
      void this.store.formatText('pretty');
    }
  }

  protected async onPick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file && (await this.store.openFile(file))) void this.nav.go('edit');
  }
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === 'TEXTAREA' || (target.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'checkbox');
}
