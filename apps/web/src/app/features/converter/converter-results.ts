import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { ConverterNav } from './converter-nav';
import { ConverterStore, type ExportKind } from './converter.store';
import { formatBytes } from '../../shared/file-input';
import { track } from '../../core/analytics/events';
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
  protected readonly copied = signal<string | null>(null);

  protected readonly summary = computed(() => {
    const r = this.store.result();
    if (!r) return '';
    const rows = r.sheets.reduce((n, s) => n + s.rows, 0);
    const sheets = r.sheets.length;
    return `${sheets} ${sheets === 1 ? 'sheet' : 'sheets'} · ${rows.toLocaleString('en-US')} rows · ${formatBytes(r.bytes)} · generated on this device`;
  });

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
