import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CsvObjectArrays, CsvValueArrays, JsonSyntaxError, JsonToCsvOptions, QuickFix } from '@jsonexcel/engine';
import { EngineClient } from '../../core/engine/engine-client';
import { ACCEPT, EDITABLE_LIMIT, baseName, checkFile, utf8Length } from '../../shared/file-input';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { JsonHandoff } from '../../shared/json-handoff';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits, copyText, saveFile } from '../../shared/text-tools';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { CSV_EXAMPLE, JSON_TO_CSV_GUIDE } from './json-to-csv-content';

type Delimiter = 'comma' | 'semicolon' | 'tab' | 'pipe';
const DELIMITERS: Record<Delimiter, NonNullable<JsonToCsvOptions['delimiter']>> = {
  comma: ',',
  semicolon: ';',
  tab: '\t',
  pipe: '|',
};

/** Lines of CSV drawn in the preview; the copy and download always have everything. */
const PREVIEW_LINES = 1000;

/** "/json-to-csv" (mockup 10). */
@Component({
  selector: 'app-json-to-csv-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonEditor, ProblemsList, RouterLink, ToolGuide],
  templateUrl: './json-to-csv-page.html',
  styleUrl: './json-to-csv-page.css',
})
export class JsonToCsvPage {
  private readonly engine = inject(EngineClient);
  private readonly handoff = inject(JsonHandoff);
  private readonly document = inject(DOCUMENT);
  private readonly editor = viewChild(JsonEditor);

  protected readonly guide = JSON_TO_CSV_GUIDE;
  protected readonly accept = ACCEPT;

  protected readonly input = signal('');
  protected readonly fileName = signal<string | null>(null);
  protected readonly delimiter = signal<Delimiter>('comma');
  protected readonly objectArrays = signal<CsvObjectArrays>('rows');
  protected readonly valueArrays = signal<CsvValueArrays>('join');
  protected readonly bom = signal(false);

  protected readonly csv = signal('');
  protected readonly rows = signal(0);
  protected readonly columns = signal(0);
  protected readonly notes = signal<string[]>([]);
  protected readonly errors = signal<JsonSyntaxError[]>([]);
  protected readonly message = signal<string | null>(null);
  protected readonly working = signal(false);

  protected readonly editable = computed(() => utf8Length(this.input()) <= EDITABLE_LIMIT);
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));
  protected readonly ready = computed(() => !!this.csv() && this.errors().length === 0);
  protected readonly preview = computed(() => {
    const text = this.csv().replace(/^﻿/, '');
    let end = -1;
    for (let n = 0; n < PREVIEW_LINES; n++) {
      end = text.indexOf('\n', end + 1);
      if (end === -1) return { text, cut: false };
    }
    return { text: text.slice(0, end), cut: end < text.length - 1 };
  });
  protected readonly stats = computed(() => {
    if (!this.ready()) return '';
    const r = this.rows();
    const c = this.columns();
    return `${r.toLocaleString('en-US')} ${r === 1 ? 'row' : 'rows'} · ${c.toLocaleString('en-US')} ${c === 1 ? 'column' : 'columns'}`;
  });

  private gen = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      const doc = this.handoff.take();
      this.input.set(doc?.text ?? CSV_EXAMPLE);
      this.fileName.set(doc?.name ?? null);
    });
    effect(() => {
      this.input();
      this.delimiter();
      this.objectArrays();
      this.valueArrays();
      this.bom();
      untracked(() => {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void this.convert(), 200);
      });
    });
  }

  protected onInput(text: string): void {
    this.input.set(text);
    this.message.set(null);
  }

  protected applyFix(fix: QuickFix): void {
    this.input.set(applyTextEdits(this.input(), fix.edits));
  }

  protected locate(e: JsonSyntaxError): void {
    this.editor()?.goTo(e.line, e.column);
  }

  protected async repair(): Promise<void> {
    const r = await this.engine.request('repair', { text: this.input() });
    if (r.ok) this.input.set(r.text);
    else this.message.set(`Automatic repair couldn't fix this: ${r.message}`);
  }

  protected async copy(): Promise<void> {
    // The byte order mark is for files only; it would paste as an invisible character.
    const ok = await copyText(this.csv().replace(/^\uFEFF/, ''));
    this.message.set(ok ? 'CSV copied to the clipboard.' : 'Copy failed. Download the file instead.');
  }

  protected download(): void {
    const tsv = this.delimiter() === 'tab';
    saveFile(
      this.document,
      this.csv(),
      `${baseName(this.fileName())}.${tsv ? 'tsv' : 'csv'}`,
      tsv ? 'text/tab-separated-values;charset=utf-8' : 'text/csv;charset=utf-8',
    );
  }

  protected async onPick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.openFile(file);
  }

  protected onDragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    await this.openFile(file);
  }

  private async openFile(file: File): Promise<void> {
    const check = checkFile(file);
    if (!check.ok) {
      this.message.set(check.message);
      return;
    }
    this.fileName.set(file.name);
    this.input.set(await file.text());
    this.message.set(check.warning ?? null);
  }

  private async convert(): Promise<void> {
    const text = this.input();
    const gen = ++this.gen;
    if (!text.trim()) {
      this.csv.set('');
      this.errors.set([]);
      this.notes.set([]);
      return;
    }
    this.working.set(true);
    try {
      const r = await this.engine.request('json-to-csv', {
        text,
        options: {
          delimiter: DELIMITERS[this.delimiter()],
          objectArrays: this.objectArrays(),
          valueArrays: this.valueArrays(),
          bom: this.bom(),
        },
      });
      if (gen !== this.gen) return;
      if (r.ok) {
        this.csv.set(r.text);
        this.rows.set(r.rows);
        this.columns.set(r.columns.length);
        this.notes.set(r.notes);
        this.errors.set([]);
      } else {
        this.csv.set('');
        this.notes.set([]);
        this.errors.set(r.errors);
      }
    } catch (e) {
      if (gen === this.gen) this.message.set((e as Error).message);
    } finally {
      if (gen === this.gen) this.working.set(false);
    }
  }
}
