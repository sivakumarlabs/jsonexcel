import { ChangeDetectionStrategy, Component, afterNextRender, computed, signal, viewChild } from '@angular/core';
import type { DiffKind, QuickFix, XmlDiffChange, XmlSyntaxError } from '@jsonexcel/engine';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits } from '../../shared/text-tools';
import { InputPane, type LoadedFile } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolPage, plural } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XML_COMPARE_GUIDE, XML_COMPARE_LEFT, XML_COMPARE_RIGHT } from './xml-compare-content';

const KIND_LABEL: Record<DiffKind, string> = { added: 'Added', removed: 'Removed', changed: 'Changed' };

/** "/xml-compare": JSON Compare's layout for XML, with changes listed by XPath. */
@Component({
  selector: 'app-xml-compare-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './xml-compare-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', '../json-compare/json-compare-page.css'],
})
export class XmlComparePage extends ToolPage {
  protected readonly inputKind = 'xml' as const;
  protected readonly sample = XML_COMPARE_LEFT;
  protected readonly guide = XML_COMPARE_GUIDE;
  protected readonly kindLabel = KIND_LABEL;
  private readonly leftPane = viewChild<InputPane>('leftPane');
  private readonly rightPane = viewChild<InputPane>('rightPane');

  protected readonly right = signal('');
  protected readonly rightName = signal<string | null>(null);
  protected readonly elements = signal<'auto' | 'index'>('auto');
  protected readonly ignoreWhitespace = signal(true);
  protected readonly ignoreComments = signal(true);
  protected readonly ignoreCase = signal(false);

  protected readonly changes = signal<XmlDiffChange[]>([]);
  protected readonly counts = signal<Record<DiffKind, number> | null>(null);
  protected readonly truncated = signal(false);
  protected readonly matchedBy = signal<string[]>([]);
  protected readonly errors = signal<{ side: 'left' | 'right'; list: XmlSyntaxError[] } | null>(null);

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
      if (!this.right()) this.right.set(this.fileName() ? '' : XML_COMPARE_RIGHT);
    });
  }

  protected watch(): void {
    this.right();
    this.elements();
    this.ignoreWhitespace();
    this.ignoreComments();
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
    const r = await this.engine.request('xml-diff', {
      left,
      right,
      options: { elements: this.elements(), ignoreWhitespace: this.ignoreWhitespace(), ignoreComments: this.ignoreComments(), ignoreCase: this.ignoreCase() },
    });
    if (!current()) return;
    if (r.ok) {
      this.errors.set(null);
      this.counts.set(r.counts);
      this.changes.set(r.changes);
      this.truncated.set(r.truncated);
      this.matchedBy.set(Object.entries(r.matchedBy).map(([path, key]) => `${path} by @${key}`));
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

  protected show(c: XmlDiffChange): void {
    if (c.leftLine) this.leftPane()?.goTo(c.leftLine, 1);
    if (c.rightLine) this.rightPane()?.goTo(c.rightLine, 1);
  }

  protected locate(e: XmlSyntaxError): void {
    (this.errors()?.side === 'left' ? this.leftPane() : this.rightPane())?.goTo(e.line, e.column);
  }

  protected applyFix(fix: QuickFix): void {
    if (this.errors()?.side === 'left') this.input.set(applyTextEdits(this.input(), fix.edits));
    else this.right.set(applyTextEdits(this.right(), fix.edits));
  }

  private report(): string {
    return JSON.stringify(
      {
        equal: this.total() === 0,
        counts: this.counts(),
        changes: this.changes().map(({ kind, target, xpath, before, after }) => ({
          kind,
          target,
          xpath,
          ...(before !== undefined ? { before } : {}),
          ...(after !== undefined ? { after } : {}),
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
    this.save(this.report(), '-compare.json', 'application/json', 'xml');
  }
}
