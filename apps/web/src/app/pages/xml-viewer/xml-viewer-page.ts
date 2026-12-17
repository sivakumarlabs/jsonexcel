import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  pathKey,
  type QuickFix,
  type XmlNodeInfo,
  type XmlNodePath,
  type XmlParseNote,
  type XmlSummary,
  type XmlSyntaxError,
  type XmlViewRow,
} from '@jsonexcel/engine';
import { EngineClient } from '../../core/engine/engine-client';
import { ACCEPT_XML, EDITABLE_LIMIT, checkFile, formatBytes, utf8Length } from '../../shared/file-input';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { JsonHandoff } from '../../shared/json-handoff';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits, copyText } from '../../shared/text-tools';
import { XML_ORDERS } from '../../shared/tool/xml-samples';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XmlTree } from '../../shared/xml-tree/xml-tree';
import { XML_VIEWER_GUIDE } from './xml-viewer-content';

type Tab = 'tree' | 'raw';
const TABS: Tab[] = ['tree', 'raw'];

/** "/xml-viewer": the JSON Viewer's layout (mockup 06) for XML. */
@Component({
  selector: 'app-xml-viewer-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, JsonEditor, ProblemsList, ToolGuide, XmlTree],
  templateUrl: './xml-viewer-page.html',
  styleUrl: '../viewer/viewer-page.css',
})
export class XmlViewerPage {
  private readonly engine = inject(EngineClient);
  private readonly handoff = inject(JsonHandoff);
  private readonly router = inject(Router);

  protected readonly guide = XML_VIEWER_GUIDE;
  protected readonly accept = ACCEPT_XML;
  protected readonly tabs = TABS;

  protected readonly text = signal('');
  protected readonly fileName = signal<string | null>(null);
  protected readonly status = signal<'empty' | 'loading' | 'ready' | 'invalid'>('empty');
  protected readonly errors = signal<XmlSyntaxError[]>([]);
  protected readonly notes = signal<XmlParseNote[]>([]);
  protected readonly summary = signal<XmlSummary | null>(null);
  protected readonly bytes = computed(() => utf8Length(this.text()));
  protected readonly editable = computed(() => this.bytes() <= EDITABLE_LIMIT);
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));
  protected readonly fileSize = computed(() => formatBytes(this.bytes()));

  private readonly expandAll = signal(false);
  private readonly toggled = signal<ReadonlySet<string>>(new Set());
  private readonly shown = signal<Record<string, number>>({});
  protected readonly rows = signal<XmlViewRow[]>([]);
  protected readonly truncated = signal(false);
  protected readonly active = signal<string | null>(null);
  protected readonly selected = signal<XmlNodePath | null>(null);
  protected readonly info = signal<XmlNodeInfo | null>(null);

  protected readonly query = signal('');
  protected readonly matches = signal<XmlNodePath[]>([]);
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

  protected readonly tab = signal<Tab>('tree');
  protected readonly message = signal<string | null>(null);

  private loadGen = 0;
  private rowsGen = 0;
  private nodeGen = 0;
  private searchGen = 0;
  private loadTimer: ReturnType<typeof setTimeout> | undefined;
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private messageTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      const doc = this.handoff.take('xml');
      if (doc) this.open(doc.text, doc.name);
      else this.open(XML_ORDERS, 'orders.xml');
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.loadTimer);
      clearTimeout(this.searchTimer);
      clearTimeout(this.messageTimer);
      // Forget the document in the worker as soon as the page is left.
      void this.engine.request('xml-view-clear', {}).catch(() => undefined);
    });
  }

  // ---- Loading --------------------------------------------------------

  protected onRawInput(text: string): void {
    this.text.set(text);
    clearTimeout(this.loadTimer);
    this.loadTimer = setTimeout(() => void this.load(false), 300);
  }

  protected loadSample(): void {
    this.open(XML_ORDERS, 'orders.xml');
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

  private async openFile(file: File): Promise<void> {
    const check = checkFile(file, 'xml');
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

  private async load(fresh: boolean): Promise<void> {
    const gen = ++this.loadGen;
    const text = this.text();
    if (!text.trim()) {
      this.status.set('empty');
      this.errors.set([]);
      this.rows.set([]);
      this.summary.set(null);
      this.info.set(null);
      return;
    }
    this.status.set('loading');
    try {
      const r = await this.engine.request('xml-view-load', { text });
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
        if (this.tab() === 'raw') this.tab.set('tree');
      }
      await this.refreshRows();
      if (this.selected()) await this.inspect(this.selected()!);
      if (this.query().trim()) await this.runSearch(false);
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
    const r = await this.engine.request('xml-view-rows', {
      state: { expandAll: this.expandAll(), toggled: [...this.toggled()], shown: this.shown(), reveal: this.selected() },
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
    const add = this.expandAll() ? !open : open;
    for (const k of keys) {
      if (add) next.add(k);
      else next.delete(k);
    }
    this.toggled.set(next);
  }

  protected toggle(path: XmlNodePath): void {
    const key = pathKey(path);
    this.setExpanded([key], !this.isExpanded(key));
    void this.refreshRows();
  }

  protected more(e: { path: XmlNodePath; next: number }): void {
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
    const path = JSON.parse(id) as XmlNodePath;
    this.selected.set(path);
    void this.inspect(path);
  }

  private async inspect(path: XmlNodePath): Promise<void> {
    const gen = ++this.nodeGen;
    const info = await this.engine.request('xml-view-node', { path });
    if (gen === this.nodeGen) this.info.set(info);
  }

  // ---- Copy -----------------------------------------------------------

  protected async copyValue(path: XmlNodePath | null = this.selected()): Promise<void> {
    if (!path) return;
    const [text, node] = await Promise.all([this.engine.request('xml-view-value', { path }), this.engine.request('xml-view-node', { path })]);
    if (text === null) return;
    const what = node?.type === 'element' && node.childElements > 0 ? 'XML' : 'Text';
    this.flash((await copyText(text)) ? `${what} copied.` : 'Copy failed. Select the text and copy it instead.');
  }

  protected async copyPath(path: XmlNodePath | null = this.selected()): Promise<void> {
    if (!path) return;
    const node = await this.engine.request('xml-view-node', { path });
    if (!node) return;
    this.flash((await copyText(node.xpath)) ? 'XPath copied.' : 'Copy failed. Select the XPath and copy it instead.');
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
    void this.goToMatch((this.matchIndex() + delta + n) % n);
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
    const r = await this.engine.request('xml-view-search', { query });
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
    this.setExpanded(path.map((_, j) => pathKey(path.slice(0, j))), true);
    this.selected.set(path);
    this.active.set(pathKey(path));
    await this.refreshRows();
    void this.inspect(path);
  }

  // ---- Tabs -----------------------------------------------------------

  protected onTabKey(event: KeyboardEvent): void {
    const i = TABS.indexOf(this.tab());
    const j =
      event.key === 'ArrowRight' ? (i + 1) % TABS.length
      : event.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? TABS.length - 1
      : -1;
    if (j === -1) return;
    event.preventDefault();
    this.tab.set(TABS[j]!);
    (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role=tab]')[j]?.focus();
  }

  // ---- Next -----------------------------------------------------------

  protected next(path: string): void {
    this.handoff.give(this.text(), this.fileName(), 'xml');
    void this.router.navigate([path]);
  }
}
