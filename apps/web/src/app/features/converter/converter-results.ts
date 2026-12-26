import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { Icon } from '../../shared/icon';
import { ConverterNav } from './converter-nav';
import { ConverterStore, type ExportKind } from './converter.store';
import { formatBytes } from '../../shared/file-input';
import { type FeedbackAnswer, track } from '../../core/analytics/events';
import { SITE } from '../../core/site';
import { Stepper } from './stepper';

/** Step 3: what was generated, any notes, and what to do next (mockup 05). */
@Component({
  selector: 'app-converter-results',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, Stepper],
  templateUrl: './converter-results.html',
  styleUrl: './converter-results.css',
})
export class ConverterResults {
  protected readonly store = inject(ConverterStore);
  private readonly nav = inject(ConverterNav);
  private readonly router = inject(Router);
  private readonly handoff = inject(JsonHandoff);

  /** The same document in the Viewer, handed over in memory. */
  protected openInViewer(): void {
    this.handoff.give(this.store.text(), this.store.source().name);
    void this.router.navigateByUrl('/json-viewer');
  }
  protected readonly copied = signal<string | null>(null);
  private readonly injector = inject(Injector);

  /** Feedback row (mockup 05): ask, then the fixed reasons after "Not quite", then thanks. */
  protected readonly feedback = signal<'ask' | 'reasons' | 'done'>('ask');
  protected readonly answeredNo = signal(false);
  protected readonly reasons: readonly { id: FeedbackAnswer; label: string }[] = [
    { id: 'sheets', label: 'Wrong sheets or columns' },
    { id: 'nesting', label: 'Nested data split badly' },
    { id: 'values', label: 'Numbers or dates wrong' },
    { id: 'missing', label: 'Something missing' },
    { id: 'other', label: 'Something else' },
  ];
  protected readonly newIssue = `${SITE.github}/issues/new`;
  private readonly feedbackBox = viewChild<ElementRef<HTMLElement>>('feedbackBox');

  protected readonly summary = computed(() => {
    const r = this.store.result();
    if (!r) return '';
    const rows = r.sheets.reduce((n, s) => n + s.rows, 0);
    const sheets = r.sheets.length;
    return `${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} · ${rows.toLocaleString('en-US')} rows · ${formatBytes(r.bytes)} · generated on this device`;
  });

  /** The document's name in the breadcrumb, as on the settings screen. */
  protected readonly fileName = computed(() => this.store.source().name ?? 'Pasted JSON');

  protected readonly otherLabel = computed(() => {
    const r = this.store.result();
    if (r?.kind === 'csv') return 'Download Excel (.xlsx)';
    return r && r.sheets.length > 1 ? 'Download CSV (.zip)' : 'Download CSV';
  });

  protected again(): void {
    const r = this.store.result();
    if (r) this.store.saveFile(r);
  }

  protected async other(): Promise<void> {
    const kind: ExportKind = this.store.result()?.kind === 'csv' ? 'xlsx' : 'csv';
    await this.store.download(kind);
  }

  protected another(): void {
    this.store.clear();
    void this.nav.go('start');
  }

  /** Sends only the fixed answer (see core/analytics/events.ts), never anything from the file. */
  protected answer(answer: FeedbackAnswer): void {
    track({ kind: 'feedback', answer });
    if (answer === 'no') {
      this.answeredNo.set(true);
      this.feedback.set('reasons');
    } else {
      this.feedback.set('done');
    }
    // The pressed button is gone: keep keyboard focus in the feedback area.
    afterNextRender(
      () => this.feedbackBox()?.nativeElement.querySelector<HTMLElement>('[data-focus]')?.focus(),
      { injector: this.injector },
    );
  }

  protected async copyTable(): Promise<void> {
    this.copied.set(null);
    const text = await this.store.tableAsText();
    if (text === null) return;
    try {
      await navigator.clipboard.writeText(text);
      track({ kind: 'copy' });
      this.copied.set('Copied. Paste into Google Sheets or Excel.');
    } catch {
      this.copied.set('Your browser blocked clipboard access.');
    }
  }
}
