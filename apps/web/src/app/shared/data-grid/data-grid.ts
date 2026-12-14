import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import type { ColumnKind, SheetData, WorkbookData } from '@jsonexcel/engine';
import { TYPE_LABELS, displayCell, isNumeric } from './cell-format';

let nextGridId = 0;

const KIND_LABELS: Partial<Record<ColumnKind, string>> = {
  join: 'joined',
  json: 'JSON text',
  'parent-key': 'link',
  'row-number': 'row id',
};

/**
 * Sheet tabs plus a read-only table of the first rows of each sheet.
 * Values are interpolated as text, never as HTML.
 */
@Component({
  selector: 'app-data-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './data-grid.html',
  styleUrl: './data-grid.css',
  host: { '[class.compact]': 'compact()' },
})
export class DataGrid {
  protected readonly uid = `grid${nextGridId++}`;
  readonly workbook = input.required<WorkbookData>();
  /** Selected sheet id; the first sheet when unset or missing. */
  readonly selected = model<string | null>(null);
  readonly showTypes = input(true);
  readonly showRowNumbers = input(true);
  readonly compact = input(false);
  /** Pill-style tabs (mobile mockup) instead of folder tabs. */
  readonly pills = input(false);
  readonly maxRows = input(100);
  readonly label = input('Preview');

  protected readonly sheet = computed<SheetData | undefined>(() => {
    const sheets = this.workbook().sheets;
    return sheets.find((s) => s.id === this.selected()) ?? sheets[0];
  });

  protected readonly rows = computed(() => this.sheet()?.rows.slice(0, this.maxRows()) ?? []);
  protected readonly typeLabel = (type: keyof typeof TYPE_LABELS, kind: ColumnKind) => KIND_LABELS[kind] ?? TYPE_LABELS[type];
  protected readonly display = displayCell;
  protected readonly numeric = isNumeric;

  protected select(id: string): void {
    this.selected.set(id);
  }

  /** Arrow keys move between tabs (WAI-ARIA tabs pattern). */
  protected onTabKey(event: KeyboardEvent, index: number): void {
    const sheets = this.workbook().sheets;
    const next =
      event.key === 'ArrowRight' ? (index + 1) % sheets.length
      : event.key === 'ArrowLeft' ? (index - 1 + sheets.length) % sheets.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? sheets.length - 1
      : -1;
    if (next < 0) return;
    event.preventDefault();
    this.select(sheets[next]!.id);
    const tabs = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs?.[next]?.focus();
  }
}
