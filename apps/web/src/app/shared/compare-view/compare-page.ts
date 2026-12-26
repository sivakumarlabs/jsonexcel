import { DestroyRef, Directive, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import type { AlignedView, DiffKind, QuickFix } from '@jsonexcel/engine';
import { applyTextEdits } from '../text-tools';
import { InputPane, type LoadedFile } from '../tool/input-pane';
import { ToolPage, plural } from '../tool/tool-page';
import { CompareView } from './compare-view';

export const KIND_LABEL: Record<DiffKind, string> = { added: 'Added', removed: 'Removed', changed: 'Changed' };

/** What a compare op returns, for JSON and XML alike. */
export type CompareResult<C, E> =
  | { ok: true; counts: Record<DiffKind, number>; changes: C[]; truncated: boolean; matchedBy: Record<string, string>; view?: AlignedView }
  | { ok: false; side: 'left' | 'right'; errors: E[] };

interface Located {
  line: number;
  column: number;
}

/**
 * Shared by JSON Compare and XML Compare: two editors, a Compare button
 * (or Ctrl+Enter) that shows both documents side by side with the
 * differences highlighted, the list of differences, and full screen.
 *
 * Nothing is compared until the visitor asks; editing afterwards marks the
 * result out of date. Changing an option re-runs a comparison already shown.
 */
@Directive()
export abstract class ComparePage<C extends { kind: DiffKind; leftLine?: number; rightLine?: number }, E extends Located> extends ToolPage {
  protected readonly kindLabel = KIND_LABEL;
  private readonly leftPane = viewChild<InputPane>('leftPane');
  private readonly rightPane = viewChild<InputPane>('rightPane');
  private readonly compareView = viewChild(CompareView);
  private readonly frame = viewChild<ElementRef<HTMLElement>>('frame');

  /** The changed document; the page's sample sets its other half. */
  protected abstract readonly rightSample: string;
  /** The current options, as a value that changes whenever one does. */
  protected abstract options(): unknown;
  /** Runs the comparison in the engine. */
  protected abstract request(left: string, right: string): Promise<CompareResult<C, E>>;
  /** The view row a difference starts at, by the engine's anchor for it. */
  protected abstract anchor(c: C): string;

  readonly right = signal('');
  protected readonly rightName = signal<string | null>(null);
  /** Editors, or the side-by-side result. */
  protected readonly mode = signal<'edit' | 'result'>('edit');
  /** True when the documents changed after the comparison shown. */
  protected readonly stale = signal(false);
  protected readonly full = signal(false);

  protected readonly changes = signal<C[]>([]);
  protected readonly counts = signal<Record<DiffKind, number> | null>(null);
  protected readonly truncated = signal(false);
  protected readonly matched = signal<Record<string, string>>({});
  protected readonly view = signal<AlignedView | null>(null);
  protected readonly errors = signal<{ side: 'left' | 'right'; list: E[] } | null>(null);

  private readonly runs = signal(0);
  private lastRun = 0;
  private lastKey = '';
  private lastOptions = '';

  protected readonly total = computed(() => {
    const c = this.counts();
    return c ? c.added + c.removed + c.changed : 0;
  });
  protected readonly ready = computed(() => this.counts() !== null && !this.errors());
  protected readonly canCompare = computed(() => !!this.input().trim() && !!this.right().trim());
  protected readonly leftLines = computed(() => (this.errors()?.side === 'left' ? this.errors()!.list.map((e) => e.line) : []));
  protected readonly rightLines = computed(() => (this.errors()?.side === 'right' ? this.errors()!.list.map((e) => e.line) : []));
  protected readonly summary = computed(() => {
    const c = this.counts();
    if (this.working()) return 'Comparing…';
    if (!c || this.errors()) return '';
    const text = this.total() === 0 ? 'No differences' : `${plural(this.total(), 'difference')}: ${n(c.added)} added · ${n(c.removed)} removed · ${n(c.changed)} changed`;
    return this.stale() ? `${text} (out of date: compare again)` : text;
  });

  constructor() {
    super();
    afterNextRender(() => {
      // Only the left side can come from a handoff; the right starts with the example's other half.
      if (!this.right()) this.right.set(this.fileName() ? '' : this.rightSample);
    });
    const onChange = () => {
      const on = !!this.document.fullscreenElement;
      if (!on && this.full() && this.nativeFull) this.full.set(false);
    };
    this.document.addEventListener('fullscreenchange', onChange);
    inject(DestroyRef).onDestroy(() => this.document.removeEventListener('fullscreenchange', onChange));
  }

  private nativeFull = false;

  protected watch(): void {
    this.right();
    this.runs();
    this.options();
  }

  protected async update(left: string, current: () => boolean): Promise<void> {
    const right = this.right();
    const key = `${left}\u0000${right}`;
    const options = JSON.stringify(this.options());
    const asked = this.runs() !== this.lastRun;
    const rerun = options !== this.lastOptions && this.counts() !== null && key === this.lastKey;
    if (!asked && !rerun) {
      this.stale.set((this.counts() !== null || this.errors() !== null) && key !== this.lastKey);
      return;
    }
    this.lastRun = this.runs();
    this.lastOptions = options;
    if (!left.trim() || !right.trim()) return;
    const r = await this.request(left, right);
    if (!current()) return;
    this.lastKey = key;
    this.stale.set(false);
    if (r.ok) {
      this.errors.set(null);
      this.counts.set(r.counts);
      this.changes.set(r.changes);
      this.truncated.set(r.truncated);
      this.matched.set(r.matchedBy);
      this.view.set(r.view ?? null);
      if (asked) this.mode.set('result');
    } else {
      this.counts.set(null);
      this.changes.set([]);
      this.view.set(null);
      this.errors.set({ side: r.side, list: r.errors });
      this.mode.set('edit');
    }
  }

  /** The Compare button and Ctrl+Enter. */
  compare(): void {
    if (!this.canCompare()) return;
    this.runs.update((n) => n + 1);
  }

  /** Back to the editors; the differences list stays until the next comparison. */
  edit(): void {
    this.mode.set('edit');
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      this.compare();
    } else if (e.key === 'Escape' && this.full()) {
      // The browser leaves its own full screen on Esc by itself (and then says so); this covers the page window and the rest.
      void this.toggleFull();
    }
  }

  protected onRight(text: string): void {
    this.right.set(text);
    this.message.set(null);
  }

  protected onRightFile(f: LoadedFile): void {
    this.rightName.set(f.name);
    this.right.set(f.text);
    this.message.set(f.warning);
  }

  protected swap(): void {
    const l = this.input();
    const ln = this.fileName();
    this.input.set(this.right());
    this.fileName.set(this.rightName());
    this.right.set(l);
    this.rightName.set(ln);
    if (this.counts() !== null) this.compare();
  }

  /** A difference from the list: its rows in the side-by-side view, or its lines in the editors. */
  protected show(c: C): void {
    const at = this.view()?.anchors[this.anchor(c)];
    const view = this.compareView();
    if (this.mode() === 'result' && view && at !== undefined) {
      view.reveal(at);
      return;
    }
    if (c.leftLine) this.leftPane()?.goTo(c.leftLine, 1);
    if (c.rightLine) this.rightPane()?.goTo(c.rightLine, 1);
  }

  protected locate(e: E): void {
    (this.errors()?.side === 'left' ? this.leftPane() : this.rightPane())?.goTo(e.line, e.column);
  }

  protected applyFix(fix: QuickFix): void {
    if (this.errors()?.side === 'left') this.input.set(applyTextEdits(this.input(), fix.edits));
    else this.right.set(applyTextEdits(this.right(), fix.edits));
  }

  /** Full screen for the whole compare area: the browser's own where it allows, else the page window. */
  protected async toggleFull(): Promise<void> {
    if (this.full()) {
      this.full.set(false);
      if (this.nativeFull && this.document.fullscreenElement) await this.document.exitFullscreen().catch(() => undefined);
      this.nativeFull = false;
      return;
    }
    this.full.set(true);
    const el = this.frame()?.nativeElement;
    this.nativeFull = false;
    if (el?.requestFullscreen) {
      try {
        await el.requestFullscreen();
        this.nativeFull = true;
      } catch {
        // Not allowed here (an iframe, an old browser): the CSS window still fills the page.
      }
    }
  }

  protected matchedList(format: (path: string, key: string) => string): string[] {
    return Object.entries(this.matched()).map(([path, key]) => format(path, key));
  }
}

const n = (v: number) => v.toLocaleString('en-US');
