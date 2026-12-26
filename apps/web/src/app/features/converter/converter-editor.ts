import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import type { JsonSyntaxError } from '@jsonexcel/engine';
import { DataGrid } from '../../shared/data-grid/data-grid';
import { Icon } from '../../shared/icon';
import { JsonEditor, type CursorPosition } from '../../shared/json-editor/json-editor';
import { ProblemsList } from '../../shared/problems-list';
import { AnalysisPanel } from './analysis-panel';
import { ConverterNav } from './converter-nav';
import { Router } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { ConverterStore, type ExportKind } from './converter.store';
import { ACCEPT, EDITABLE_LIMIT, formatBytes } from '../../shared/file-input';

/** Step 2: JSON on the left, the sheets on the right (mockup 03; mobile 14). */
@Component({
  selector: 'app-converter-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, JsonEditor, DataGrid, ProblemsList, AnalysisPanel],
  templateUrl: './converter-editor.html',
  styleUrl: './converter-editor.css',
})
export class ConverterEditor {
  protected readonly store = inject(ConverterStore);
  private readonly nav = inject(ConverterNav);
  private readonly router = inject(Router);
  private readonly handoff = inject(JsonHandoff);

  /** The same document in the Viewer (tree, search, table), handed over in memory. */
  protected openInViewer(): void {
    this.handoff.give(this.store.text(), this.store.source().name);
    void this.router.navigateByUrl('/json-viewer');
  }
  protected readonly accept = ACCEPT;

  protected readonly view = signal<'table' | 'analysis'>('table');
  /** Phones show one pane at a time. */
  protected readonly pane = signal<'json' | 'table'>('table');
  protected readonly selectedSheet = signal<string | null>(null);
  protected readonly cursor = signal<CursorPosition>({ line: 1, column: 1 });
  protected readonly changingTable = signal(false);
  private readonly editor = viewChild(JsonEditor);

  protected readonly tooBig = computed(() => this.store.text().length > EDITABLE_LIMIT);
  protected readonly errorLines = computed(() => this.store.errors().map((e) => e.line));
  protected readonly size = computed(() => formatBytes(this.store.source().bytes));
  protected readonly fileName = computed(() => this.store.source().name ?? 'Pasted JSON');

  protected readonly current = computed(() => {
    const preview = this.store.preview();
    if (!preview) return null;
    const sheets = preview.workbook.sheets;
    return sheets.find((s) => s.id === this.selectedSheet()) ?? sheets[0] ?? null;
  });

  protected readonly footer = computed(() => {
    const sheet = this.current();
    const preview = this.store.preview();
    if (!sheet || !preview) return '';
    const shown = Math.min(sheet.rows.length, sheet.totalRows);
    const sheets = preview.workbook.sheets.length;
    return `Showing ${fmt(shown)} of ${fmt(sheet.totalRows)} rows · ${sheet.columns.length} columns · ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'}`;
  });

  protected async download(kind: ExportKind): Promise<void> {
    if (await this.store.download(kind)) void this.nav.go('done');
  }

  protected settings(): void {
    void this.nav.go('settings');
  }

  protected clear(): void {
    this.store.clear();
    void this.nav.go('start');
  }

  protected async onPick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.store.openFile(file);
  }

  protected locate(error: JsonSyntaxError): void {
    this.pane.set('json');
    this.editor()?.goTo(error.line, error.column);
  }

  protected async changeTable(value: string): Promise<void> {
    this.changingTable.set(false);
    this.selectedSheet.set(null);
    await this.store.setTable(value === '' ? null : (JSON.parse(value) as string[]));
  }

  protected tableValue(path: string[]): string {
    return JSON.stringify(path);
  }
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}
