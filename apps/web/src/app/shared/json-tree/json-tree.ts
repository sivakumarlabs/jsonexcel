import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { pathKey, type NodePath, type ViewRow } from '@jsonexcel/engine';

/** Stable id of a row: its path, or "more:" + its container's path. */
export function rowId(row: ViewRow): string {
  return row.kind === 'more' ? `more:${pathKey(row.path)}` : pathKey(row.path);
}

interface Part {
  text: string;
  hit: boolean;
}

/**
 * The JSON tree (mockup 06). Rows come from the engine, already flattened, so
 * only what is visible ever reaches the page. Keyboard: WAI-ARIA tree pattern
 * (arrows, Home/End, Enter), plus C to copy the value and P to copy the path.
 */
@Component({
  selector: 'app-json-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './json-tree.html',
  styleUrl: './json-tree.css',
})
export class JsonTree {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly rows = input.required<readonly ViewRow[]>();
  /** Search text to highlight in keys and values. */
  readonly query = input('');
  readonly label = input('JSON tree');
  /** The focused row's id (see rowId). */
  readonly active = model<string | null>(null);

  readonly toggle = output<NodePath>();
  readonly more = output<{ path: NodePath; next: number }>();
  readonly copyValue = output<NodePath>();
  readonly copyPath = output<NodePath>();

  protected readonly id = rowId;
  /** The row that takes Tab focus: the active one, else the first. */
  protected readonly tabStop = computed(() => {
    const rows = this.rows();
    const active = this.active();
    return active && rows.some((r) => rowId(r) === active) ? active : rows[0] ? rowId(rows[0]) : null;
  });

  private scrolledTo: string | null = null;

  constructor() {
    // Keep the active row in view and, while the tree has focus, focused.
    afterRenderEffect(() => {
      const id = this.tabStop();
      this.rows();
      if (!id) return;
      const el = [...this.host.nativeElement.querySelectorAll<HTMLElement>('[data-row]')].find((e) => e.dataset['row'] === id);
      if (!el) return;
      const root = this.host.nativeElement;
      if (root.contains(document.activeElement) && document.activeElement !== el) el.focus({ preventScroll: true });
      if (this.scrolledTo !== id && this.active() === id) {
        this.scrolledTo = id;
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  protected parts(text: string): Part[] {
    const q = this.query().trim().toLowerCase();
    if (!q) return [{ text, hit: false }];
    const out: Part[] = [];
    const lower = text.toLowerCase();
    let from = 0;
    for (let i = lower.indexOf(q); i !== -1; i = lower.indexOf(q, from)) {
      if (i > from) out.push({ text: text.slice(from, i), hit: false });
      out.push({ text: text.slice(i, i + q.length), hit: true });
      from = i + q.length;
    }
    if (from < text.length) out.push({ text: text.slice(from), hit: false });
    return out;
  }

  protected keyText(row: ViewRow & { kind: 'node' }): string {
    return row.key === null ? 'root' : String(row.key);
  }

  protected onRowClick(row: ViewRow): void {
    this.active.set(rowId(row));
    if (row.kind === 'more') this.more.emit({ path: row.path, next: row.next });
  }

  protected onCaret(event: Event, row: ViewRow): void {
    event.stopPropagation();
    this.active.set(rowId(row));
    if (row.kind === 'node' && row.size) this.toggle.emit(row.path);
  }

  protected onCopy(event: Event, row: ViewRow): void {
    event.stopPropagation();
    if (row.kind === 'node') this.copyValue.emit(row.path);
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rows = this.rows();
    if (!rows.length) return;
    let i = rows.findIndex((r) => rowId(r) === this.tabStop());
    if (i === -1) i = 0;
    const row = rows[i]!;
    const go = (j: number) => {
      const target = rows[Math.max(0, Math.min(rows.length - 1, j))]!;
      this.active.set(rowId(target));
    };
    const container = row.kind === 'node' && !!row.size;

    switch (event.key) {
      case 'ArrowDown':
        go(i + 1);
        break;
      case 'ArrowUp':
        go(i - 1);
        break;
      case 'Home':
        go(0);
        break;
      case 'End':
        go(rows.length - 1);
        break;
      case 'ArrowRight':
        if (container && !row.expanded) this.toggle.emit(row.path);
        else if (container) go(i + 1);
        break;
      case 'ArrowLeft':
        if (container && row.expanded) this.toggle.emit(row.path);
        else {
          const parentPath = row.kind === 'more' ? row.path : row.path.slice(0, -1);
          if (row.kind === 'node' && row.path.length === 0) break;
          this.active.set(pathKey(parentPath));
        }
        break;
      case 'Enter':
      case ' ':
        if (row.kind === 'more') this.more.emit({ path: row.path, next: row.next });
        else if (container) this.toggle.emit(row.path);
        break;
      case 'c':
      case 'C':
        if (row.kind === 'node') this.copyValue.emit(row.path);
        break;
      case 'p':
      case 'P':
        if (row.kind === 'node') this.copyPath.emit(row.path);
        break;
      default:
        return;
    }
    event.preventDefault();
  }
}
