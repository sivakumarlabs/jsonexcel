import { ChangeDetectionStrategy, Component, ElementRef, computed, input, signal, viewChild } from '@angular/core';
import type { AlignedRow, AlignedSide, AlignedView } from '@jsonexcel/engine';

/** Unchanged lines kept around each difference; longer unchanged runs fold. */
const CONTEXT = 3;
/** Rows drawn at once; a note says when there are more. */
const MAX_DRAWN = 3000;

type Item = { type: 'row'; index: number; row: AlignedRow } | { type: 'fold'; start: number; end: number };

const KIND_TEXT: Record<AlignedRow['kind'], string> = { same: '', added: 'Added', removed: 'Removed', changed: 'Changed' };
const SYMBOL: Record<AlignedRow['kind'], string> = { same: '', added: '+', removed: '−', changed: '~' };

/**
 * Two documents side by side, line by line, as the engine aligned them:
 * removed lines red on the left, added lines green on the right, changed
 * lines amber on both with the changed part marked. Long unchanged runs
 * fold. Text is interpolated, never rendered as HTML.
 */
@Component({
  selector: 'app-compare-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './compare-view.html',
  styleUrl: './compare-view.css',
})
export class CompareView {
  readonly view = input.required<AlignedView>();
  readonly leftLabel = input('Original');
  readonly rightLabel = input('Changed');

  protected readonly kindText = KIND_TEXT;
  protected readonly symbol = SYMBOL;
  protected readonly showAll = signal(false);
  /** Folds the visitor opened, by their first row. */
  private readonly opened = signal<ReadonlySet<number>>(new Set());
  protected readonly focused = signal<number | null>(null);
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');

  protected readonly items = computed<Item[]>(() => {
    const rows = this.view().rows;
    if (this.showAll()) return rows.map((row, index) => ({ type: 'row', index, row }));
    // Rows within CONTEXT of a difference stay visible; the rest fold, unless the visitor opened them.
    const keep = new Uint8Array(rows.length);
    rows.forEach((r, i) => {
      if (r.kind === 'same') return;
      for (let j = Math.max(0, i - CONTEXT); j <= Math.min(rows.length - 1, i + CONTEXT); j++) keep[j] = 1;
    });
    const out: Item[] = [];
    const opened = this.opened();
    for (let i = 0; i < rows.length; ) {
      if (keep[i]) {
        out.push({ type: 'row', index: i, row: rows[i]! });
        i++;
        continue;
      }
      let end = i;
      while (end < rows.length && !keep[end]) end++;
      // A fold must hide enough to be worth a click.
      if (opened.has(i) || end - i < 4) for (let j = i; j < end; j++) out.push({ type: 'row', index: j, row: rows[j]! });
      else out.push({ type: 'fold', start: i, end });
      i = end;
    }
    return out;
  });
  protected readonly drawn = computed(() => this.items().slice(0, MAX_DRAWN));
  protected readonly hidden = computed(() => this.items().length - this.drawn().length);

  protected open(start: number): void {
    this.opened.update((s) => new Set(s).add(start));
  }

  protected toggleAll(on: boolean): void {
    this.showAll.set(on);
  }

  /** Shows row `index` (opening its fold) and scrolls it into the middle of the view. */
  reveal(index: number): void {
    const fold = this.items().find((it) => it.type === 'fold' && index >= it.start && index < it.end);
    if (fold && fold.type === 'fold') this.open(fold.start);
    this.focused.set(index);
    // After the rows render.
    setTimeout(() => {
      const body = this.body()?.nativeElement;
      const el = body?.querySelector<HTMLElement>(`[data-row="${index}"]`);
      if (!body || !el) return;
      body.scrollTop = el.offsetTop - body.clientHeight / 2 + el.offsetHeight / 2;
    });
  }

  /** The text before, inside and after a side's marked part. */
  protected parts(side: AlignedSide): [string, string, string] {
    if (!side.mark) return [side.text, '', ''];
    const [a, b] = side.mark;
    return [side.text.slice(0, a), side.text.slice(a, b), side.text.slice(b)];
  }

  protected count(n: number): string {
    return `${n.toLocaleString('en-US')} unchanged ${n === 1 ? 'line' : 'lines'}`;
  }
}
