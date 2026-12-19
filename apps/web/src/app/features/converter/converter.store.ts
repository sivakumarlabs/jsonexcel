import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import type {
  AnalysisView,
  ArrayStrategy,
  ColumnOverride,
  ConversionConfig,
  ConversionNote,
  ConvertOptions,
  JsonSyntaxError,
  ParseNote,
  PreviewResult,
  QuickFix,
  SheetOverride,
  SheetPlan,
  XlsxOptions,
} from '@jsonexcel/engine';
import { track } from '../../core/analytics/events';
import { EngineClient } from '../../core/engine/engine-client';
import { baseName, checkFile, utf8Length } from '../../shared/file-input';
import { sampleById, type Sample } from './samples';

export type InputStatus = 'empty' | 'checking' | 'valid' | 'invalid';
export type ExportKind = 'xlsx' | 'csv';

export interface SourceInfo {
  /** File name, or null for pasted text. */
  name: string | null;
  bytes: number;
  sample: Sample['id'] | null;
}

export interface ExportResult {
  kind: ExportKind;
  fileName: string;
  bytes: number;
  url: string;
  sheets: { id: string; name: string; source: string; rows: number; columns: number; linkedBy: string | null; main: boolean }[];
  notes: ConversionNote[];
}

export interface OutputOptions {
  /** Bold and frozen header row (they go together in the UI). */
  header: boolean;
  autoFit: boolean;
}

interface Preset {
  options: Partial<ConvertOptions>;
  output: OutputOptions;
}

const PRESET_KEY = 'jx-preset';
const TYPING_DELAY = 300;
const PREVIEW_ROWS = 100;

/**
 * State of the JSON to Excel converter, shared by the hero card and the full
 * converter so data and settings carry over between them. The text lives in
 * this tab's memory only; the parsed document lives in the engine worker.
 */
@Injectable({ providedIn: 'root' })
export class ConverterStore {
  private readonly engine = inject(EngineClient);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly _text = signal('');
  private readonly _source = signal<SourceInfo>({ name: null, bytes: 0, sample: null });
  private readonly _status = signal<InputStatus>('empty');
  private readonly _errors = signal<JsonSyntaxError[]>([]);
  private readonly _notes = signal<ParseNote[]>([]);
  private readonly _format = signal<'json' | 'json-lines'>('json');
  private readonly _analysis = signal<AnalysisView | null>(null);
  private readonly _preview = signal<PreviewResult | null>(null);
  private readonly _config = signal<ConversionConfig>({});
  private readonly _output = signal<OutputOptions>({ header: true, autoFit: true });
  private readonly _result = signal<ExportResult | null>(null);
  private readonly _problem = signal<string | null>(null);
  private readonly _fileWarning = signal<string | null>(null);
  private readonly _exporting = signal<ExportKind | null>(null);

  readonly text = this._text.asReadonly();
  readonly source = this._source.asReadonly();
  readonly status = this._status.asReadonly();
  readonly errors = this._errors.asReadonly();
  readonly parseNotes = this._notes.asReadonly();
  readonly format = this._format.asReadonly();
  readonly analysis = this._analysis.asReadonly();
  readonly preview = this._preview.asReadonly();
  readonly config = this._config.asReadonly();
  readonly output = this._output.asReadonly();
  readonly result = this._result.asReadonly();
  /** A problem the user should see (file refused, engine failed). */
  readonly problem = this._problem.asReadonly();
  readonly fileWarning = this._fileWarning.asReadonly();
  readonly exporting = this._exporting.asReadonly();
  readonly busy = this.engine.busy;

  readonly hasData = computed(() => this._status() === 'valid');
  readonly options = computed(() => ({ ...this._config().options }));
  readonly plan = computed(() => this._preview()?.plan ?? null);
  readonly sheets = computed(() => (this._preview()?.plan.sheets ?? []).filter((s) => s.include));
  readonly mainSheet = computed(() => this._preview()?.plan.sheets[0] ?? null);
  readonly includedColumns = computed(() => this.mainSheet()?.columns.filter((c) => c.include).length ?? 0);
  readonly recordCount = computed(() => this._analysis()?.recordCount ?? 0);
  /** "Nested items → sheet "items", linked by order_id". */
  readonly linkNotes = computed(() =>
    this.sheets()
      .filter((s) => s.parent)
      .map((s) => {
        const key = s.columns.find((c) => c.kind === 'parent-key');
        const via = s.parent!.via.join('.');
        return { via, sheet: s.name, key: key?.header ?? s.parent!.keyLabel };
      }),
  );

  private textGen = 0;
  private previewGen = 0;
  private typingTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const preset = this.readPreset();
    if (preset) {
      this._config.set({ options: preset.options });
      this._output.set(preset.output);
    }
  }

  // ---- Input -------------------------------------------------------------

  /** Typing or pasting: validated after a short pause. */
  setText(text: string, source: Partial<SourceInfo> = {}, immediate = false): void {
    this._text.set(text);
    // Edits keep an opened file's name; an edited sample is the user's data now, so its name goes.
    this._source.update((s) => ({
      name: source.name ?? (immediate || s.sample ? null : s.name),
      bytes: 0,
      sample: source.sample ?? null,
    }));
    this.setResult(null);
    this._problem.set(null);
    if (!immediate) this._fileWarning.set(null);
    clearTimeout(this.typingTimer);
    const gen = ++this.textGen;
    if (!text.trim()) {
      this.reset('empty');
      if (this.isBrowser) void this.engine.clear().catch(() => undefined);
      return;
    }
    this._status.set('checking');
    // Prerendering shows the text only; the engine runs once the page is in a browser.
    if (!this.isBrowser) return;
    const run = () => void this.load(gen);
    if (immediate) run();
    else this.typingTimer = setTimeout(run, TYPING_DELAY);
  }

  async openFile(file: File): Promise<boolean> {
    const check = checkFile(file);
    if (!check.ok) {
      this._problem.set(check.message);
      return false;
    }
    this._fileWarning.set(check.ok && check.warning ? check.warning : null);
    let text: string;
    try {
      text = await file.text();
    } catch {
      this._problem.set(`Couldn't read “${file.name}”. Check that the file isn't open elsewhere, then try again.`);
      return false;
    }
    this.setText(text, { name: file.name }, true);
    return true;
  }

  loadSample(id: Sample['id']): void {
    const sample = sampleById(id);
    this.setText(sample.build(), { name: sample.fileName, sample: id }, true);
  }

  clear(): void {
    this.setText('', { name: null }, true);
    this._fileWarning.set(null);
  }

  async formatText(mode: 'pretty' | 'minify', indent: number | '\t' = 2): Promise<void> {
    const text = this._text();
    if (!text.trim()) return;
    try {
      const result =
        mode === 'pretty'
          ? await this.engine.request('format', { text, options: { indent } })
          : await this.engine.request('minify', { text });
      if (result.ok) this.setText(result.text, { name: this._source().name, sample: this._source().sample }, true);
    } catch (error) {
      this.fail(error);
    }
  }

  /** Applies one suggested fix from the problems list. */
  applyFix(fix: QuickFix): void {
    let text = this._text();
    for (const edit of [...fix.edits].sort((a, b) => b.offset - a.offset)) {
      text = text.slice(0, edit.offset) + edit.text + text.slice(edit.offset + edit.length);
    }
    this.setText(text, { name: this._source().name }, true);
  }

  /** Best-effort automatic repair (quotes, commas, comments, Python literals…). */
  async repair(): Promise<boolean> {
    try {
      const result = await this.engine.request('repair', { text: this._text() });
      if (!result.ok) {
        this._problem.set(`Automatic repair couldn't fix this: ${result.message}`);
        return false;
      }
      this.setText(result.text, { name: this._source().name }, true);
      return true;
    } catch (error) {
      this.fail(error);
      return false;
    }
  }

  // ---- Settings ----------------------------------------------------------

  setOption<K extends keyof ConvertOptions>(key: K, value: ConvertOptions[K]): void {
    this.updateConfig((c) => ({ ...c, options: { ...c.options, [key]: value } }));
  }

  /** Picks which array becomes the main sheet (null = automatic). */
  async setTable(path: string[] | null): Promise<void> {
    this._config.update((c) => ({ ...c, options: { ...c.options, tablePath: path } }));
    try {
      this._analysis.set(await this.engine.request('analyze', { tablePath: path }));
    } catch (error) {
      this.fail(error);
    }
    this.refreshPreview();
  }

  setArrayStrategy(id: string, strategy: ArrayStrategy): void {
    this.updateConfig((c) => ({ ...c, arrayStrategies: { ...c.arrayStrategies, [id]: strategy } }));
  }

  setSheet(sheetId: string, override: SheetOverride): void {
    this.updateConfig((c) => ({
      ...c,
      sheets: { ...c.sheets, [sheetId]: { ...c.sheets?.[sheetId], ...override } },
    }));
  }

  setColumn(sheetId: string, columnId: string, override: ColumnOverride): void {
    this.updateConfig((c) => {
      const sheet = c.sheets?.[sheetId] ?? {};
      const columns = { ...sheet.columns, [columnId]: { ...sheet.columns?.[columnId], ...override } };
      return { ...c, sheets: { ...c.sheets, [sheetId]: { ...sheet, columns } } };
    });
  }

  setAllColumns(sheet: SheetPlan, include: boolean): void {
    this.updateConfig((c) => {
      const current = c.sheets?.[sheet.id] ?? {};
      const columns = { ...current.columns };
      for (const col of sheet.columns) columns[col.id] = { ...columns[col.id], include };
      return { ...c, sheets: { ...c.sheets, [sheet.id]: { ...current, columns } } };
    });
  }

  /** Moves a column to a new position (indexes in the sheet's current order). */
  moveColumn(sheet: SheetPlan, from: number, to: number): void {
    const ids = sheet.columns.map((c) => c.id);
    if (from < 0 || from >= ids.length || to < 0 || to >= ids.length || from === to) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    this.setSheet(sheet.id, { columnOrder: ids });
  }

  setOutput(output: Partial<OutputOptions>): void {
    this._output.update((o) => ({ ...o, ...output }));
  }

  resetConfig(): void {
    this._config.set({});
    this._output.set({ header: true, autoFit: true });
    void this.setTable(null);
  }

  /** Saves general options (not file-specific columns) in this browser only. */
  savePreset(): boolean {
    const { tablePath: _t, sheetName: _s, ...options } = this._config().options ?? {};
    const preset: Preset = { options, output: this._output() };
    try {
      this.document.defaultView?.localStorage.setItem(PRESET_KEY, JSON.stringify(preset));
      return true;
    } catch {
      return false;
    }
  }

  // ---- Export ------------------------------------------------------------

  /** Converts the whole document and starts the download. */
  async download(kind: ExportKind): Promise<ExportResult | null> {
    if (this._status() !== 'valid' || this._exporting()) return null;
    this._exporting.set(kind);
    this._problem.set(null);
    try {
      const config = this._config();
      const base = baseName(this._source().name);
      let blob: Blob;
      let fileName: string;
      let notes: ConversionNote[];
      let sizes: { name: string; rows: number }[];
      if (kind === 'xlsx') {
        const out = this._output();
        const r = await this.engine.request('export-xlsx', {
          config,
          xlsx: { boldHeader: out.header, freezeHeader: out.header, autoFitColumns: out.autoFit } satisfies XlsxOptions,
        });
        blob = new Blob([r.bytes as Uint8Array<ArrayBuffer>], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        fileName = `${base}.xlsx`;
        ({ notes, sheets: sizes } = r);
      } else {
        const r = await this.engine.request('export-csv', { config, csv: { bom: true } });
        if (r.file.kind === 'csv') {
          blob = new Blob([r.file.text], { type: 'text/csv;charset=utf-8' });
          fileName = `${base}.csv`;
        } else {
          blob = new Blob([r.file.bytes as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
          fileName = `${base}-csv.zip`;
        }
        ({ notes, sheets: sizes } = r);
      }
      const result = this.describeResult(kind, fileName, blob, notes, sizes);
      this.saveFile(result);
      this.setResult(result);
      return result;
    } catch (error) {
      this.fail(error);
      return null;
    } finally {
      this._exporting.set(null);
    }
  }

  /** The main sheet as tab-separated text, for pasting into Sheets or Excel. */
  async tableAsText(): Promise<string | null> {
    const plan = this.plan();
    if (!plan || this._status() !== 'valid') return null;
    const main = plan.sheets[0]!;
    const sheets: Record<string, SheetOverride> = { ...this._config().sheets };
    for (const s of plan.sheets) if (s.id !== main.id) sheets[s.id] = { ...sheets[s.id], include: false };
    try {
      const r = await this.engine.request('export-csv', {
        config: { ...this._config(), sheets },
        csv: { delimiter: '\t', lineEnding: '\n', protectFormulas: true },
      });
      return r.file.kind === 'csv' ? r.file.text : null;
    } catch (error) {
      this.fail(error);
      return null;
    }
  }

  /** Triggers the browser download again for the last result. */
  saveFile(result: ExportResult): void {
    const a = this.document.createElement('a');
    a.href = result.url;
    a.download = result.fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    this.document.body.appendChild(a);
    a.click();
    a.remove();
    track({ kind: 'download', fileName: result.fileName });
  }

  // ---- Internals ---------------------------------------------------------

  private async load(gen: number): Promise<void> {
    const text = this._text();
    this._source.update((s) => ({ ...s, bytes: utf8Length(text) }));
    // A new document: the previous one's table choice may not exist in it.
    this._config.update((c) => ({ ...c, options: { ...c.options, tablePath: null } }));
    try {
      const loaded = await this.engine.request('load', { text });
      if (gen !== this.textGen) return;
      if (!loaded.ok) {
        this.reset('invalid');
        this._errors.set(loaded.errors);
        return;
      }
      this._errors.set([]);
      this._notes.set(loaded.notes);
      this._format.set(loaded.format);
      this._analysis.set(loaded.analysis);
      await this.runPreview(gen);
      if (gen === this.textGen) this._status.set('valid');
    } catch (error) {
      if (gen !== this.textGen) return;
      this.reset('empty');
      this.fail(error);
    }
  }

  private updateConfig(change: (c: ConversionConfig) => ConversionConfig): void {
    this._config.update(change);
    this.setResult(null);
    this.refreshPreview();
  }

  private refreshPreview(): void {
    if (this._status() !== 'valid') return;
    void this.runPreview(this.textGen);
  }

  private async runPreview(gen: number): Promise<void> {
    const previewGen = ++this.previewGen;
    try {
      const preview = await this.engine.request('preview', { config: this._config(), maxRows: PREVIEW_ROWS });
      if (gen === this.textGen && previewGen === this.previewGen) this._preview.set(preview);
    } catch (error) {
      if (gen === this.textGen) this.fail(error);
    }
  }

  private describeResult(
    kind: ExportKind,
    fileName: string,
    blob: Blob,
    notes: ConversionNote[],
    sizes: { name: string; rows: number }[],
  ): ExportResult {
    const included = this.sheets();
    const sheets = included.map((s, i) => {
      const key = s.columns.find((c) => c.kind === 'parent-key');
      return {
        id: s.id,
        name: s.name,
        source: s.id,
        rows: sizes[i]?.rows ?? s.recordCount,
        columns: s.columns.filter((c) => c.include).length,
        linkedBy: s.parent ? `${key?.header ?? 'key'} → ${s.parent.keyLabel}` : null,
        main: i === 0,
      };
    });
    return { kind, fileName, bytes: blob.size, url: URL.createObjectURL(blob), sheets, notes };
  }

  private setResult(result: ExportResult | null): void {
    const previous = this._result();
    if (previous && previous.url !== result?.url) URL.revokeObjectURL(previous.url);
    this._result.set(result);
  }

  private reset(status: InputStatus): void {
    this._status.set(status);
    this._errors.set([]);
    this._notes.set([]);
    this._analysis.set(null);
    this._preview.set(null);
    this.setResult(null);
  }

  private fail(error: unknown): void {
    const message = error instanceof Error ? error.message : 'Something went wrong while converting.';
    this._problem.set(message);
  }

  private readPreset(): Preset | null {
    try {
      const raw = this.document.defaultView?.localStorage.getItem(PRESET_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Preset;
      return parsed && typeof parsed === 'object' && parsed.options && parsed.output ? parsed : null;
    } catch {
      return null;
    }
  }
}
