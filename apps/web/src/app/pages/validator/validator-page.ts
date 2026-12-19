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
import type { JsonSyntaxError, QuickFix, StructureSummary } from '@jsonexcel/engine';
import { track } from '../../core/analytics/events';
import { EngineClient } from '../../core/engine/engine-client';
import { ACCEPT, checkFile, formatBytes, utf8Length } from '../../shared/file-input';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { JsonHandoff } from '../../shared/json-handoff';
import { applyTextEdits, countLines, lineAt } from '../../shared/text-tools';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { VALIDATOR_GUIDE } from './validator-content';

type Result =
  | { state: 'empty' }
  | { state: 'checking' }
  | { state: 'valid'; summary: StructureSummary; jsonLines: boolean }
  | { state: 'invalid'; errors: JsonSyntaxError[] };

/** "/json-validator" (mockup 07): syntax errors with line, column, explanation and fix. */
@Component({
  selector: 'app-validator-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, JsonEditor, ToolGuide],
  templateUrl: './validator-page.html',
  styleUrl: './validator-page.css',
})
export class ValidatorPage {
  private readonly engine = inject(EngineClient);
  private readonly handoff = inject(JsonHandoff);
  private readonly router = inject(Router);
  private readonly editor = viewChild(JsonEditor);

  protected readonly guide = VALIDATOR_GUIDE;
  protected readonly accept = ACCEPT;
  protected readonly text = signal('');
  protected readonly fileName = signal<string | null>(null);
  protected readonly result = signal<Result>({ state: 'empty' });
  protected readonly note = signal<string | null>(null);

  protected readonly errors = computed(() => {
    const r = this.result();
    return r.state === 'invalid' ? r.errors : [];
  });
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));
  protected readonly footer = computed(() => {
    const t = this.text();
    if (!t) return 'Checked locally as you type';
    const lines = countLines(t);
    return `${lines.toLocaleString('en-US')} ${lines === 1 ? 'line' : 'lines'} · ${formatBytes(utf8Length(t))} · checked locally as you type`;
  });

  protected readonly summaryText = computed(() => {
    const r = this.result();
    if (r.state !== 'valid') return '';
    const s = r.summary;
    if (s.objects + s.arrays === 0) return `A single ${s.rootKind} value.`;
    const parts = [count(s.objects, 'object'), count(s.arrays, 'array'), count(s.properties, 'key')];
    const depth = s.maxDepth > 0 ? `, nested ${count(s.maxDepth, 'level')} deep` : '';
    return `${parts.join(', ')}${depth}.`;
  });

  /** "- old line / + new line" preview for each fix. */
  protected readonly diffs = computed(() => {
    const text = this.text();
    return this.errors().map((e) => {
      if (!e.fix?.edits.length) return null;
      const at = Math.min(...e.fix.edits.map((x) => x.offset));
      const before = lineAt(text, at).trim();
      const after = lineAt(applyTextEdits(text, e.fix.edits), at).trim();
      return before !== after && before.length <= 160 ? { before, after } : null;
    });
  });

  private gen = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Counted: only the general kind of each problem, from its fixed code (see core/analytics).
    effect(() => {
      const errors = this.errors();
      if (errors.length) track({ kind: 'problem', codes: errors.map((e) => e.code) });
    });
    afterNextRender(() => {
      const doc = this.handoff.take();
      if (doc) {
        this.text.set(doc.text);
        this.fileName.set(doc.name);
      }
    });
    effect(() => {
      this.text();
      untracked(() => {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void this.check(), 250);
      });
    });
  }

  protected onInput(text: string): void {
    this.text.set(text);
    this.note.set(null);
  }

  protected applyFix(fix: QuickFix): void {
    this.text.set(applyTextEdits(this.text(), fix.edits));
  }

  protected goTo(e: JsonSyntaxError): void {
    this.editor()?.goTo(e.line, e.column);
  }

  protected async fixAll(): Promise<void> {
    try {
      const r = await this.engine.request('repair', { text: this.text() });
      if (r.ok) {
        this.text.set(r.text);
        this.note.set('Repaired automatically. Check the result: a repair is a best guess.');
      } else {
        this.note.set(`Automatic repair couldn't fix this: ${r.message}`);
      }
    } catch (e) {
      this.note.set((e as Error).message);
    }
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

  protected next(path: string): void {
    if (path === '/') {
      this.handoff.toConverter(this.text(), this.fileName());
      void this.router.navigate(['/'], { queryParams: { app: 'edit' } });
      return;
    }
    this.handoff.give(this.text(), this.fileName());
    void this.router.navigate([path]);
  }

  private async openFile(file: File): Promise<void> {
    const check = checkFile(file);
    if (!check.ok) {
      this.note.set(check.message);
      return;
    }
    this.fileName.set(file.name);
    this.text.set(await file.text());
    this.note.set(check.warning ?? null);
  }

  private async check(): Promise<void> {
    const text = this.text();
    const gen = ++this.gen;
    if (!text.trim()) {
      this.result.set({ state: 'empty' });
      return;
    }
    this.result.set({ state: 'checking' });
    try {
      const r = await this.engine.request('validate', { text });
      if (gen !== this.gen) return;
      this.result.set(
        r.ok
          ? { state: 'valid', summary: r.summary, jsonLines: r.format === 'json-lines' }
          : { state: 'invalid', errors: r.errors },
      );
    } catch (e) {
      if (gen === this.gen) {
        this.result.set({ state: 'empty' });
        this.note.set((e as Error).message);
      }
    }
  }
}

function count(n: number, noun: string): string {
  return `${n.toLocaleString('en-US')} ${noun}${n === 1 ? '' : 's'}`;
}
