import { ChangeDetectionStrategy, Component, afterNextRender, computed, signal, viewChild } from '@angular/core';
import type { DiffChange, DiffKind, JsonSyntaxError, QuickFix } from '@jsonexcel/engine';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits } from '../../shared/text-tools';
import { InputPane, type LoadedFile } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolPage, plural } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { DIFF_LEFT, DIFF_RIGHT, JSON_COMPARE_GUIDE } from './json-compare-content';

const KIND_LABEL: Record<DiffKind, string> = { added: 'Added', removed: 'Removed', changed: 'Changed' };

/** "/json-compare": two editors side by side and the list of changes (mockup 10 layout). */
@Component({
  selector: 'app-json-compare-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './json-compare-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './json-compare-page.css'],
})
export class JsonComparePage extends ToolPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = DIFF_LEFT;
  protected readonly guide = JSON_COMPARE_GUIDE;
  protected readonly kindLabel = KIND_LABEL;
  private readonly leftPane = viewChild<InputPane>('leftPane');
  private readonly rightPane = viewChild<InputPane>('rightPane');

  protected readonly right = signal('');
  protected readonly rightName = signal<string | null>(null);
  protected readonly arrays = signal<'auto' | 'index'>('auto');
  protected readonly ignoreCase = signal(false);

  protected readonly changes = signal<DiffChange[]>([]);
  protected readonly counts = signal<Record<DiffKind, number> | null>(null);
  protected readonly truncated = signal(false);
  protected readonly matchedBy = signal<string[]>([]);
  protected readonly errors = signal<{ side: 'left' | 'right'; list: JsonSyntaxError[] } | null>(null);

  protected readonly total = computed(() => {
    const c = this.counts();
    return c ? c.added + c.removed + c.changed : 0;
  });
  protected readonly ready = computed(() => this.counts() !== null && !this.errors());
  protected readonly leftLines = computed(() => (this.errors()?.side === 'left' ? this.errors()!.list.map((e) => e.line) : []));
  protected readonly rightLines = computed(() => (this.errors()?.side === 'right' ? this.errors()!.list.map((e) => e.line) : []));
  protected readonly summary = computed(() => {
    const c = this.counts();
    if (!c || this.errors()) return '';
    if (this.total() === 0) return 'No differences';
    const n = (v: number) => v.toLocaleString('en-US');
    return `${plural(this.total(), 'difference')}: ${n(c.added)} added · ${n(c.removed)} removed · ${n(c.changed)} changed`;
  });

  constructor() {
    super();
    afterNextRender(() => {
      // Only the left side can come from a handoff; the right starts with the example's other half.
      if (!this.right()) this.right.set(this.fileName() ? '' : DIFF_RIGHT);
    });
  }

  protected watch(): void {
    this.right();
    this.arrays();
    this.ignoreCase();
  }

  protected async update(left: string, current: () => boolean): Promise<void> {
    const right = this.right();
    if (!left.trim() || !right.trim()) {
      this.counts.set(null);
      this.changes.set([]);
      this.errors.set(null);
      return;
    }
    const r = await this.engine.request('json-diff', { left, right, options: { arrays: this.arrays(), ignoreCase: this.ignoreCase() } });
    if (!current()) return;
    if (r.ok) {
      this.errors.set(null);
      this.counts.set(r.counts);
      this.changes.set(r.changes);
      this.truncated.set(r.truncated);
      this.matchedBy.set(Object.entries(r.matchedBy).map(([path, key]) => `${path} by “${key}”`));
    } else {
      this.counts.set(null);
      this.changes.set([]);
      this.errors.set({ side: r.side, list: r.errors });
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
  }

  protected show(c: DiffChange): void {
    if (c.leftLine) this.leftPane()?.goTo(c.leftLine, 1);
    if (c.rightLine) this.rightPane()?.goTo(c.rightLine, 1);
  }

  protected locate(e: JsonSyntaxError): void {
    (this.errors()?.side === 'left' ? this.leftPane() : this.rightPane())?.goTo(e.line, e.column);
  }

  protected applyFix(fix: QuickFix): void {
    if (this.errors()?.side === 'left') this.input.set(applyTextEdits(this.input(), fix.edits));
    else this.right.set(applyTextEdits(this.right(), fix.edits));
  }

  protected async repair(): Promise<void> {
    const left = this.errors()?.side === 'left';
    const r = await this.engine.request('repair', { text: left ? this.input() : this.right() });
    if (!r.ok) this.message.set(`Automatic repair couldn't fix this: ${r.message}`);
    else if (left) this.input.set(r.text);
    else this.right.set(r.text);
  }

  private report(): string {
    return JSON.stringify(
      {
        equal: this.total() === 0,
        counts: this.counts(),
        changes: this.changes().map(({ kind, jsonPath, before, after }) => ({
          kind,
          path: jsonPath,
          ...(before !== undefined ? { before: previewValue(before) } : {}),
          ...(after !== undefined ? { after: previewValue(after) } : {}),
        })),
      },
      null,
      2,
    );
  }

  protected copyReport(): void {
    void this.copy(this.report(), 'Report');
  }

  protected download(): void {
    this.save(this.report(), '-compare.json', 'application/json', 'json');
  }
}

/** A change's value from its preview text; long values were shortened with "…" and stay text. */
function previewValue(preview: string): unknown {
  return preview.endsWith('…') ? preview : JSON.parse(preview);
}
