import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  pathKey,
  toJavaScriptPath,
  toJqPath,
  toJsonPath,
  toPythonPath,
  type JsonSyntaxError,
  type NodePath,
  type ParseNote,
  type QuickFix,
  type StructureSummary,
  type ViewNodeInfo,
  type ViewRow,
  type WorkbookData,
} from '@jsonexcel/engine';
import { EngineClient } from '../../core/engine/engine-client';
import { sampleById } from '../../features/converter/samples';
import { DataGrid } from '../../shared/data-grid/data-grid';
import { ACCEPT, EDITABLE_LIMIT, checkFile, formatBytes, utf8Length } from '../../shared/file-input';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { JsonHandoff } from '../../shared/json-handoff';
import { JsonTree, rowId } from '../../shared/json-tree/json-tree';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits, copyText } from '../../shared/text-tools';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { VIEWER_GUIDE } from './viewer-content';

type Tab = 'tree' | 'table' | 'raw';
type PathFormat = 'jsonpath' | 'js' | 'python' | 'jq';

const PATH_FORMATS: { id: PathFormat; label: string; write: (p: NodePath) => string }[] = [
  { id: 'jsonpath', label: 'JSONPath', write: toJsonPath },
  { id: 'js', label: 'JavaScript', write: (p) => toJavaScriptPath(p) },
  { id: 'python', label: 'Python', write: (p) => toPythonPath(p) },
  { id: 'jq', label: 'jq', write: toJqPath },
];
const TABS: Tab[] = ['tree', 'table', 'raw'];

/** "/json-viewer" (mockup 06): tree, search, path and value inspector. */
@Component({
  selector: 'app-viewer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataGrid, Icon, JsonEditor, JsonTree, ProblemsList, ToolGuide],
  templateUrl: './viewer-page.html',
  styleUrl: './viewer-page.css',
})
export class ViewerPage {
  private readonly engine = inject(EngineClient);
  private readonly handoff = inject(JsonHandoff);
  private readonly router = inject(Router);

  protected readonly guide = VIEWER_GUIDE;
  protected readonly accept = ACCEPT;
  protected readonly formats = PATH_FORMATS;
  protected readonly tabs = TABS;

  // Document
  protected readonly text = signal('');
  protected readonly fileName = signal<string | null>(null);
  protected readonly status = signal<'empty' | 'loading' | 'ready' | 'invalid'>('empty');
  protected readonly errors = signal<JsonSyntaxError[]>([]);
  protected readonly notes = signal<ParseNote[]>([]);
  protected readonly summary = signal<StructureSummary | null>(null);
  protected readonly bytes = computed(() => utf8Length(this.text()));
  protected readonly editable = computed(() => this.bytes() <= EDITABLE_LIMIT);
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));

  // Tree
  private readonly expandAll = signal(false);
  private readonly toggled = signal<ReadonlySet<string>>(new Set());
  private readonly shown = signal<Record<string, number>>({});
  protected readonly rows = signal<ViewRow[]>([]);
  protected readonly truncated = signal(false);
  protected readonly active = signal<string | null>(null);
  protected readonly selected = signal<NodePath | null>(null);
  protected readonly info = signal<ViewNodeInfo | null>(null);
  protected readonly format = signal<PathFormat>('jsonpath');
  protected readonly pathText = computed(() => {
    const path = this.selected();
    if (!path) return '';
    return PATH_FORMATS.find((f) => f.id === this.format())!.write(path);
  });

  // Search
  protected readonly query = signal('');
  protected readonly matches = signal<NodePath[]>([]);
  protected readonly matchTotal = signal(0);
  protected readonly matchCapped = signal(false);
  protected readonly matchIndex = signal(-1);
  protected readonly counter = computed(() => {
    if (!this.query().trim()) return '';
    const total = this.matchTotal();
    if (!total) return 'No matches';
    const n = this.matchIndex() + 1;
    return `${n > 0 ? n.toLocaleString('en-US') : '–'} of ${total.toLocaleString('en-US')}${this.matchCapped() ? '+' : ''}`;
  });

  // Tabs
  protected readonly tab = signal<Tab>('tree');
  protected readonly table = signal<{ workbook: WorkbookData; label: string } | null>(null);
  protected readonly message = signal<string | null>(null);

  private loadGen = 0;
  private rowsGen = 0;
  private nodeGen = 0;
  private searchGen = 0;
  private tableGen = 0;
  private loadTimer: ReturnType<typeof setTimeout> | undefined;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private messageTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      const doc = this.handoff.take();
      if (doc) this.open(doc.text, doc.name);
      else this.tab.set('raw');
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.loadTimer);
      clearTimeout(this.searchTimer);
      clearTimeout(this.messageTimer);
      // Forget the document in the worker as soon as the page is left.
      void this.engine.request('view-clear', {}).catch(() => undefined);
    });
  }

  // ---- Loading --------------------------------------------------------

  protected onRawInput(text: string): void {
    this.text.set(text);
    clearTimeout(this.loadTimer);
    this.loadTimer = setTimeout(() => void this.load(false), 300);
  }

  protected loadSample(): void {
    const sample = sampleById('orders');
    this.open(sample.build(), sample.fileName);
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

  protected applyFix(fix: QuickFix): void {
    this.text.set(applyTextEdits(this.text(), fix.edits));
    void this.load(false);
  }

  protected async repair(): Promise<void> {
    const r = await this.engine.request('repair', { text: this.text() });
    if (r.ok) {
      this.text.set(r.text);
      await this.load(false);
    } else {
      this.flash(`Automatic repair couldn't fix this: ${r.message}`);
    }
  }

  private async openFile(file: File): Promise<void> {
    const check = checkFile(file);
    if (!check.ok) {
      this.flash(check.message);
      return;
    }
    this.open(await file.text(), file.name);
    if (check.warning) this.flash(check.warning);
  }

  private open(text: string, name: string | null): void {
    clearTimeout(this.loadTimer);
    this.text.set(text);
    this.fileName.set(name);
    void this.load(true);
  }

  /** Parses the text in the worker; `fresh` resets the tree for a new document. */
  private async load(fresh: boolean): Promise<void> {
    const gen = ++this.loadGen;
    const text = this.text();
    if (!text.trim()) {
      this.status.set('empty');
      this.errors.set([]);
      this.rows.set([]);
      this.summary.set(null);
      return;
    }
    this.status.set('loading');
    try {
      const r = await this.engine.request('view-load', { text });
      if (gen !== this.loadGen) return;
      if (!r.ok) {
        this.status.set('invalid');
        this.errors.set(r.errors);
        this.rows.set([]);
        this.summary.set(null);
        this.info.set(null);
        return;
      }
      const wasEmpty = this.summary() === null;
      this.status.set('ready');
      this.errors.set([]);
      this.notes.set(r.notes);
      this.summary.set(r.summary);
      if (fresh || wasEmpty) {
        this.expandAll.set(false);
        this.toggled.set(new Set(r.expanded));
        this.shown.set({});
        this.selected.set(null);
        this.active.set(null);
        this.info.set(null);
        this.table.set(null);
        if (this.tab() === 'raw' && (fresh || wasEmpty)) this.tab.set('tree');
      }
      await this.refreshRows();
      if (this.selected()) await this.inspect(this.selected()!);
      if (this.query().trim()) await this.runSearch(false);
      if (this.tab() === 'table') await this.loadTable();
    } catch (e) {
      if (gen === this.loadGen) {
        this.status.set('empty');
        this.flash((e as Error).message);
      }
    }
  }

  // ---- Tree -----------------------------------------------------------

  private async refreshRows(): Promise<void> {
    if (this.status() !== 'ready') return;
    const gen = ++this.rowsGen;
    const r = await this.engine.request('view-rows', {
      state: {
        expandAll: this.expandAll(),
        toggled: [...this.toggled()],
        shown: this.shown(),
        reveal: this.selected(),
      },
    });
    if (gen !== this.rowsGen) return;
    this.rows.set(r.rows);
    this.truncated.set(r.truncated);
  }

  private isExpanded(key: string): boolean {
    return this.expandAll() !== this.toggled().has(key);
  }

  private setExpanded(keys: string[], open: boolean): void {
    const next = new Set(this.toggled());
    // In expand-all mode `toggled` lists collapsed nodes, otherwise expanded ones.
    const add = this.expandAll() ? !open : open;
    for (const k of keys) {
      if (add) next.add(k);
      else next.delete(k);
    }
    this.toggled.set(next);
  }

  protected toggle(path: NodePath): void {
    const key = pathKey(path);
    this.setExpanded([key], !this.isExpanded(key));
    void this.refreshRows();
  }

  protected more(e: { path: NodePath; next: number }): void {
    this.shown.update((s) => ({ ...s, [pathKey(e.path)]: e.next }));
    void this.refreshRows();
  }

  protected setAll(open: boolean): void {
    this.expandAll.set(open);
    this.toggled.set(open ? new Set() : new Set([pathKey([])]));
    this.shown.set({});
    void this.refreshRows();
  }

  protected onActive(id: string | null): void {
    this.active.set(id);
    if (!id || id.startsWith('more:')) return;
    const path = JSON.parse(id) as NodePath;
    this.selected.set(path);
    void this.inspect(path);
    if (this.tab() === 'table') void this.loadTable();
  }

  private async inspect(path: NodePath): Promise<void> {
    const gen = ++this.nodeGen;
    const info = await this.engine.request('view-node', { path });
    if (gen === this.nodeGen) this.info.set(info);
  }

  // ---- Copy -----------------------------------------------------------

  protected async copyValue(path: NodePath | null = this.selected()): Promise<void> {
    if (!path) return;
    const text = await this.engine.request('view-value', { path });
    if (text === null) return;
    this.flash((await copyText(text)) ? 'Value copied.' : 'Copy failed. Select the value and copy it instead.');
  }

  protected async copyPath(path: NodePath | null = this.selected()): Promise<void> {
    if (!path) return;
    const text = PATH_FORMATS.find((f) => f.id === this.format())!.write(path);
    this.flash((await copyText(text)) ? 'Path copied.' : 'Copy failed. Select the path and copy it instead.');
  }

  private flash(text: string): void {
    this.message.set(text);
    clearTimeout(this.messageTimer);
    this.messageTimer = setTimeout(() => this.message.set(null), 4000);
  }

  // ---- Search ---------------------------------------------------------

  protected onQuery(value: string): void {
    this.query.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.runSearch(true), 200);
  }

  protected onSearchKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.step(event.shiftKey ? -1 : 1);
    } else if (event.key === 'Escape' && this.query()) {
      event.preventDefault();
      this.onQuery('');
    }
  }

  protected step(delta: number): void {
    const n = this.matches().length;
    if (!n) return;
    const i = (this.matchIndex() + delta + n) % n;
    void this.goToMatch(i);
  }

  private async runSearch(jump: boolean): Promise<void> {
    const gen = ++this.searchGen;
    const query = this.query();
    if (!query.trim() || this.status() !== 'ready') {
      this.matches.set([]);
      this.matchTotal.set(0);
      this.matchIndex.set(-1);
      return;
    }
    const r = await this.engine.request('view-search', { query });
    if (gen !== this.searchGen) return;
    this.matches.set(r.matches);
    this.matchTotal.set(r.total);
    this.matchCapped.set(r.capped);
    this.matchIndex.set(-1);
    if (jump && r.matches.length) await this.goToMatch(0);
  }

  private async goToMatch(i: number): Promise<void> {
    const path = this.matches()[i];
    if (!path) return;
    this.matchIndex.set(i);
    if (this.tab() !== 'tree') this.tab.set('tree');
    const ancestors = path.map((_, j) => pathKey(path.slice(0, j)));
    this.setExpanded(ancestors, true);
    const id = pathKey(path);
    this.selected.set(path);
    this.active.set(id);
    await this.refreshRows();
    void this.inspect(path);
  }

  // ---- Tabs and table -------------------------------------------------

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
    if (tab === 'table') void this.loadTable();
  }

  protected onTabKey(event: KeyboardEvent, list: readonly string[], current: string, pick: (id: string) => void): void {
    const i = list.indexOf(current);
    const j =
      event.key === 'ArrowRight' ? (i + 1) % list.length
      : event.key === 'ArrowLeft' ? (i - 1 + list.length) % list.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? list.length - 1
      : -1;
    if (j === -1) return;
    event.preventDefault();
    pick(list[j]!);
    const tabs = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role=tab]');
    tabs?.[j]?.focus();
  }

  protected readonly pickTab = (id: string) => this.selectTab(id as Tab);
  protected readonly pickFormat = (id: string) => this.format.set(id as PathFormat);
  protected readonly formatIds = PATH_FORMATS.map((f) => f.id);

  private async loadTable(): Promise<void> {
    if (this.status() !== 'ready') return;
    const gen = ++this.tableGen;
    const r = await this.engine.request('view-table', { path: this.selected() });
    if (gen !== this.tableGen) return;
    const label = r.tablePath ? toJsonPath(r.tablePath) : '$';
    this.table.set({ workbook: r.workbook, label });
  }

  // ---- Next -----------------------------------------------------------

  protected toConverter(): void {
    this.handoff.toConverter(this.text(), this.fileName());
    void this.router.navigate(['/'], { queryParams: { app: 'edit' } });
  }

  protected readonly fileSize = computed(() => formatBytes(this.bytes()));
  protected readonly rowId = rowId;
}
