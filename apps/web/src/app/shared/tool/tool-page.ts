import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Directive, PLATFORM_ID, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import type { QuickFix, SourceProblem } from '@jsonexcel/engine';
import { EngineClient } from '../../core/engine/engine-client';
import { baseName, formatBytes, utf8Length } from '../file-input';
import { JsonHandoff, type HandoffKind } from '../json-handoff';
import { applyTextEdits, copyText, countLines, saveFile } from '../text-tools';
import { InputPane, type LoadedFile } from './input-pane';

/**
 * What every single-purpose tool page shares: the input text (from a
 * handoff, a file or the page's sample), a debounced run in the engine
 * worker, copy and download, and "Next" links that carry the result on.
 *
 * Prerendered HTML is the plain page: input and engine calls only start in
 * the browser, after the first render.
 */
@Directive()
export abstract class ToolPage {
  protected readonly engine = inject(EngineClient);
  protected readonly handoff = inject(JsonHandoff);
  protected readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly input = signal('');
  readonly fileName = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly working = signal(false);

  /** The kind of document this page reads from a handoff. */
  protected abstract readonly inputKind: HandoffKind;
  /** Shown when nothing was handed over, so the page demonstrates itself. */
  protected abstract readonly sample: string;

  /** Reads every option signal the result depends on (the input is tracked already). */
  protected abstract watch(): void;
  /** Recomputes the output. After each await, stop unless `current()` is still true. */
  protected abstract update(text: string, current: () => boolean): Promise<void>;

  private gen = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      const doc = this.handoff.take(this.inputKind);
      this.input.set(doc?.text ?? this.sample);
      this.fileName.set(doc?.name ?? null);
    });
    effect(() => {
      this.input();
      this.watch();
      untracked(() => this.schedule());
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  onInput(text: string): void {
    this.input.set(text);
    this.message.set(null);
  }

  onFile(file: LoadedFile): void {
    this.fileName.set(file.name);
    this.input.set(file.text);
    this.message.set(file.warning);
  }

  onReject(message: string): void {
    this.message.set(message);
  }

  /** Runs `update` soon; later calls replace earlier ones. */
  protected schedule(delay = 200): void {
    if (!this.browser) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(), delay);
  }

  private async run(): Promise<void> {
    const gen = ++this.gen;
    const current = () => gen === this.gen;
    this.working.set(true);
    try {
      await this.update(this.input(), current);
    } catch (e) {
      if (current()) this.message.set((e as Error).message);
    } finally {
      if (current()) this.working.set(false);
    }
  }

  protected async copy(text: string, what: string): Promise<void> {
    const ok = await copyText(text);
    this.message.set(ok ? `${what} copied to the clipboard.` : 'Copy failed. Download the file instead.');
  }

  /** Saves output named after the input file: "orders.json" → "orders<suffix>". */
  protected save(data: string | Uint8Array, suffix: string, type: string, fallback = 'data'): void {
    saveFile(this.document, data, `${baseName(this.fileName() ?? fallback)}${suffix}`, type);
  }

  /** Opens another tool with `text` (the JSON to Excel converter for "/"). */
  protected next(path: string, text: string, kind: HandoffKind = 'json'): void {
    if (path === '/') {
      this.handoff.toConverter(text, this.fileName());
      void this.router.navigate(['/'], { queryParams: { app: 'edit' } });
      return;
    }
    this.handoff.give(text, this.fileName(), kind);
    void this.router.navigate([path]);
  }
}

/** "1,204 lines · 38.2 KB" */
export function textStats(text: string): string {
  if (!text) return '';
  const lines = countLines(text);
  return `${lines.toLocaleString('en-US')} ${lines === 1 ? 'line' : 'lines'} · ${formatBytes(utf8Length(text))}`;
}

/** "3 rows", "1 row" */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

/** Indent option shared by tools that write JSON or XML. */
export type IndentChoice = '2' | '4' | 'tab';
export function indentValue(choice: IndentChoice): number | '\t' {
  return choice === 'tab' ? '\t' : Number(choice);
}

/**
 * A tool that turns one input into one output text (CSV → JSON, XML → JSON,
 * flatten, schema…). Holds the result, the problems in the input, notes,
 * copy, download and the hand-on to other tools.
 */
@Directive()
export abstract class TransformPage extends ToolPage {
  readonly output = signal('');
  readonly errors = signal<readonly SourceProblem[]>([]);
  readonly notes = signal<readonly string[]>([]);
  readonly errorLines = computed(() => this.errors().map((e) => e.line));
  readonly ready = computed(() => !!this.output() && this.errors().length === 0);

  /** "JSON", "XML": used in "Copy JSON" messages. */
  protected abstract readonly outputName: string;
  /** File ending and type for Download, e.g. ".json", "application/json". */
  protected abstract readonly outputSuffix: string;
  protected abstract readonly outputType: string;

  private readonly inputPane = viewChild(InputPane);

  /** Shows a result: text and notes, or the problems in the input. */
  protected show(r: { ok: true; text: string; notes?: readonly string[] } | { ok: false; errors: readonly SourceProblem[] }): void {
    if (r.ok) {
      this.output.set(r.text);
      this.errors.set([]);
      this.notes.set(r.notes ?? []);
    } else {
      this.output.set('');
      this.notes.set([]);
      this.errors.set(r.errors);
    }
  }

  protected clear(): void {
    this.output.set('');
    this.errors.set([]);
    this.notes.set([]);
  }

  applyFix(fix: QuickFix): void {
    this.input.set(applyTextEdits(this.input(), fix.edits));
  }

  locate(e: SourceProblem): void {
    this.inputPane()?.goTo(e.line, e.column);
  }

  /** "Try automatic repair" (JSON inputs only). */
  async repair(): Promise<void> {
    const r = await this.engine.request('repair', { text: this.input() });
    if (r.ok) this.input.set(r.text);
    else this.message.set(`Automatic repair couldn't fix this: ${r.message}`);
  }

  copyOut(): void {
    void this.copy(this.output(), this.outputName);
  }

  download(): void {
    this.save(this.output(), this.outputSuffix, this.outputType);
  }

  /** Sends the output to another tool. */
  go(path: string, kind: HandoffKind = 'json'): void {
    this.next(path, this.output(), kind);
  }
}
