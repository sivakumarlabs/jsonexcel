import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { EngineClient } from '../../core/engine/engine-client';
import { ACCEPT_XLSX, baseName, checkFile, formatBytes } from '../../shared/file-input';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { JsonHandoff } from '../../shared/json-handoff';
import { copyText, saveFile } from '../../shared/text-tools';
import { ToolBand } from '../../shared/tool/tool-band';
import { indentValue, plural, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { EXCEL_TO_JSON_GUIDE, SAMPLE_WORKBOOK_XML } from './excel-to-json-content';

interface SheetInfo {
  name: string;
  rows: number;
  columns: number;
  hidden: boolean;
  /** With Nested JSON on: the sheet whose rows this sheet's rows went under. */
  nestedIn?: string;
}

/** "/excel-to-json" (mockup 10 layout, with a file drop in place of the editor). */
@Component({
  selector: 'app-excel-to-json-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, JsonEditor, ToolBand, ToolGuide],
  templateUrl: './excel-to-json-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './excel-to-json-page.css'],
})
export class ExcelToJsonPage {
  private readonly engine = inject(EngineClient);
  private readonly handoff = inject(JsonHandoff);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly guide = EXCEL_TO_JSON_GUIDE;
  protected readonly accept = ACCEPT_XLSX;

  protected readonly bytes = signal<Uint8Array | null>(null);
  protected readonly fileName = signal<string | null>(null);
  protected readonly fileSize = signal(0);
  protected readonly sample = signal(false);
  /** null = all sheets in one object. */
  protected readonly sheet = signal<string | null>('');
  protected readonly header = signal(true);
  protected readonly dates = signal<'iso' | 'serial'>('iso');
  /** Rebuild nesting: dotted headers and linked sheets (off by default). */
  protected readonly nested = signal(false);
  /** The workbook has dotted headers or linked sheets. */
  protected readonly nestable = signal(false);
  protected readonly indent = signal<IndentChoice>('2');

  protected readonly sheets = signal<SheetInfo[]>([]);
  protected readonly output = signal('');
  protected readonly problem = signal<{ title: string; explanation: string } | null>(null);
  protected readonly notes = signal<string[]>([]);
  protected readonly message = signal<string | null>(null);
  protected readonly working = signal(false);
  protected readonly dragging = signal(false);

  protected readonly ready = computed(() => !!this.output() && !this.problem());
  protected readonly selected = computed(() => {
    const s = this.sheet();
    return s === null ? null : (this.sheets().find((x) => x.name === s) ?? this.sheets()[0] ?? null);
  });
  protected readonly stats = computed(() => {
    if (!this.ready()) return '';
    const sel = this.selected();
    if (sel) return `${plural(sel.rows, 'row')} · ${plural(sel.columns, 'column')}`;
    return `${plural(this.sheets().length, 'sheet')} · ${plural(this.sheets().reduce((n, s) => n + s.rows, 0), 'row')}`;
  });
  protected readonly sizeLabel = computed(() => formatBytes(this.fileSize()));

  private gen = 0;

  constructor() {
    afterNextRender(() => void this.loadSample());
    effect(() => {
      this.bytes();
      this.sheet();
      this.header();
      this.dates();
      this.nested();
      this.indent();
      untracked(() => void this.convert());
    });
  }

  /** A small workbook made in the worker by the JSON to Excel writer, so the page shows itself working. */
  private async loadSample(): Promise<void> {
    const r = await this.engine.request('xml-table', { text: SAMPLE_WORKBOOK_XML, options: { output: 'xlsx' } });
    if (!r.ok || r.file?.kind !== 'xlsx' || this.bytes()) return;
    this.fileName.set('sample.xlsx');
    this.fileSize.set(r.file.bytes.length);
    this.sample.set(true);
    this.bytes.set(r.file.bytes);
  }

  protected async onPick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.open(file);
  }

  protected onDragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dragging.set(true);
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    await this.open(file);
  }

  private async open(file: File): Promise<void> {
    const check = checkFile(file, 'xlsx');
    if (!check.ok) {
      this.message.set(check.message);
      return;
    }
    // Read first, then switch file and sheet together: clearing the sheet earlier would
    // re-run the old workbook and select one of its sheets for the new file.
    const bytes = new Uint8Array(await file.arrayBuffer());
    this.message.set(check.warning ?? null);
    this.fileName.set(file.name);
    this.fileSize.set(file.size);
    this.sample.set(false);
    this.sheet.set('');
    this.bytes.set(bytes);
  }

  private async convert(): Promise<void> {
    const bytes = this.bytes();
    if (!bytes || !this.browser) return;
    const gen = ++this.gen;
    this.working.set(true);
    try {
      const wanted = this.sheet();
      const r = await this.engine.request('excel-to-json', {
        // A copy, so the file stays here for the next option change.
        bytes: bytes.slice(),
        options: { sheet: wanted === '' ? undefined : wanted, header: this.header(), dates: this.dates(), nested: this.nested() },
        indent: indentValue(this.indent()),
      });
      if (gen !== this.gen) return;
      if (r.ok) {
        this.problem.set(null);
        this.sheets.set(r.sheets);
        this.output.set(r.text);
        this.notes.set(r.notes);
        this.nestable.set(r.nestable);
        if (wanted === '' || (wanted !== null && !r.sheets.some((s) => s.name === wanted))) this.sheet.set(r.sheets[0]?.name ?? null);
      } else {
        this.problem.set({ title: r.title, explanation: r.explanation });
        this.sheets.set([]);
        this.output.set('');
        this.notes.set([]);
        this.nestable.set(false);
      }
    } catch (e) {
      if (gen === this.gen) this.message.set((e as Error).message);
    } finally {
      if (gen === this.gen) this.working.set(false);
    }
  }

  protected pickSheet(name: string): void {
    this.sheet.set(name === '*' ? null : name);
  }

  protected async copy(): Promise<void> {
    const ok = await copyText(this.output());
    this.message.set(ok ? 'JSON copied to the clipboard.' : 'Copy failed. Download the file instead.');
  }

  protected download(): void {
    const s = this.sheet();
    const suffix = s ? `-${baseName(s)}` : '';
    saveFile(this.document, this.output(), `${baseName(this.fileName())}${suffix}.json`, 'application/json');
  }

  protected go(path: string): void {
    const name = `${baseName(this.fileName())}.json`;
    if (path === '/') {
      this.handoff.toConverter(this.output(), name);
      void this.router.navigate(['/'], { queryParams: { app: 'edit' } });
      return;
    }
    this.handoff.give(this.output(), name);
    void this.router.navigate([path]);
  }
}
