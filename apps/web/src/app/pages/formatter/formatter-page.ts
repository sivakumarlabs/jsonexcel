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
import { Router } from '@angular/router';
import type { JsonSyntaxError, QuickFix } from '@jsonexcel/engine';
import { EngineClient } from '../../core/engine/engine-client';
import { ACCEPT, baseName, checkFile, formatBytes, utf8Length } from '../../shared/file-input';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { JsonHandoff } from '../../shared/json-handoff';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits, copyText, countLines, saveFile } from '../../shared/text-tools';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { FORMATTER_GUIDE } from './formatter-content';

type Indent = '2' | '4' | 'tab';

/** "/json-formatter" (mockup 08). Formatting runs in the engine worker and keeps numbers exact. */
@Component({
  selector: 'app-formatter-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, JsonEditor, ProblemsList, ToolGuide],
  templateUrl: './formatter-page.html',
  styleUrl: './formatter-page.css',
})
export class FormatterPage {
  private readonly engine = inject(EngineClient);
  private readonly handoff = inject(JsonHandoff);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly inputEditor = viewChild<JsonEditor>('inputEditor');

  protected readonly guide = FORMATTER_GUIDE;
  protected readonly accept = ACCEPT;

  protected readonly input = signal('');
  protected readonly fileName = signal<string | null>(null);
  protected readonly mode = signal<'pretty' | 'minify'>('pretty');
  protected readonly indent = signal<Indent>('2');
  protected readonly sortKeys = signal(false);
  protected readonly auto = signal(true);
  protected readonly output = signal('');
  protected readonly errors = signal<JsonSyntaxError[]>([]);
  protected readonly note = signal<string | null>(null);
  protected readonly working = signal(false);

  protected readonly inputStats = computed(() => stats(this.input()));
  protected readonly outputStats = computed(() => stats(this.output()));
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));
  protected readonly valid = computed(() => !!this.output() && this.errors().length === 0);

  private gen = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      const doc = this.handoff.take();
      if (doc) {
        this.input.set(doc.text);
        this.fileName.set(doc.name);
      }
    });
    // Re-format whenever the input or options change (if "Format on paste" is on).
    effect(() => {
      this.input();
      this.mode();
      this.indent();
      this.sortKeys();
      if (!this.auto()) return;
      untracked(() => this.schedule());
    });
  }

  protected onInput(text: string): void {
    this.input.set(text);
    this.note.set(null);
  }

  protected setMode(mode: 'pretty' | 'minify'): void {
    this.mode.set(mode);
    if (!this.auto()) this.schedule(0);
  }

  protected formatNow(): void {
    this.schedule(0);
  }

  protected applyFix(fix: QuickFix): void {
    this.input.set(applyTextEdits(this.input(), fix.edits));
    if (!this.auto()) this.schedule(0);
  }

  protected async repair(): Promise<void> {
    try {
      const r = await this.engine.request('repair', { text: this.input() });
      if (r.ok) this.input.set(r.text);
      else this.note.set(`Automatic repair couldn't fix this: ${r.message}`);
    } catch (e) {
      this.note.set((e as Error).message);
    }
  }

  protected locate(e: JsonSyntaxError): void {
    this.inputEditor()?.goTo(e.line, e.column);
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

  protected async copy(): Promise<void> {
    this.note.set(
      (await copyText(this.output()))
        ? 'Copied to the clipboard.'
        : 'Your browser blocked clipboard access.',
    );
  }

  protected download(): void {
    const suffix = this.mode() === 'minify' ? '.min.json' : '.json';
    saveFile(
      this.document,
      this.output(),
      baseName(this.fileName() ?? 'formatted') + suffix,
      'application/json',
    );
  }

  protected next(path: string): void {
    const text = this.output() || this.input();
    if (path === '/') {
      this.handoff.toConverter(text, this.fileName());
      void this.router.navigate(['/'], { queryParams: { app: 'edit' } });
      return;
    }
    this.handoff.give(text, this.fileName());
    void this.router.navigate([path]);
  }

  private async openFile(file: File): Promise<void> {
    const check = checkFile(file);
    if (!check.ok) {
      this.note.set(check.message);
      return;
    }
    this.fileName.set(file.name);
    this.input.set(await file.text());
    this.note.set(check.warning ?? null);
  }

  private schedule(delay = 200): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), delay);
  }

  private async run(): Promise<void> {
    const text = this.input();
    const gen = ++this.gen;
    if (!text.trim()) {
      this.output.set('');
      this.errors.set([]);
      return;
    }
    this.working.set(true);
    try {
      const indent = this.indent() === 'tab' ? '\t' : Number(this.indent());
      const r =
        this.mode() === 'pretty'
          ? await this.engine.request('format', {
              text,
              options: { indent, sortKeys: this.sortKeys() },
            })
          : await this.engine.request('minify', { text, sortKeys: this.sortKeys() });
      if (gen !== this.gen) return;
      if (r.ok) {
        this.output.set(r.text);
        this.errors.set([]);
      } else {
        this.output.set('');
        this.errors.set(r.errors);
      }
    } catch (e) {
      if (gen === this.gen) this.note.set((e as Error).message);
    } finally {
      if (gen === this.gen) this.working.set(false);
    }
  }
}

function stats(text: string): string {
  if (!text) return '';
  const lines = countLines(text);
  return `${lines.toLocaleString('en-US')} ${lines === 1 ? 'line' : 'lines'} · ${formatBytes(utf8Length(text))}`;
}
