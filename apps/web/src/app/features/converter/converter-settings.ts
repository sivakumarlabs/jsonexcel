import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  ArrayStrategy,
  ColumnPlan,
  ColumnType,
  NestedObjectStrategy,
  NullHandling,
  ObjectArrayStrategy,
  PrimitiveArrayStrategy,
  SheetPlan,
} from '@jsonexcel/engine';
import { Icon } from '../../shared/icon';
import { ConverterNav } from './converter-nav';
import { ConverterStore } from './converter.store';

export const COLUMN_TYPES: { value: ColumnType; label: string }[] = [
  { value: 'general', label: 'Automatic' },
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'integer', label: 'Whole number' },
  { value: 'decimal2', label: 'Number (0.00)' },
  { value: 'boolean', label: 'TRUE / FALSE' },
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date and time' },
];

export const ARRAY_LABELS: Record<ArrayStrategy, string> = {
  sheet: 'Separate sheet',
  rows: 'One row per item',
  columns: 'One column per item',
  join: 'Join into one cell',
  json: 'JSON text in one cell',
};

const FIXED_KIND_LABELS: Partial<Record<ColumnPlan['kind'], string>> = {
  join: 'Joined text',
  json: 'JSON text',
  'parent-key': 'Link to parent',
  'row-number': 'Row id',
};

/** Column mapping and conversion options (mockup 04). Changes apply live. */
@Component({
  selector: 'app-converter-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  templateUrl: './converter-settings.html',
  styleUrl: './converter-settings.css',
})
export class ConverterSettings {
  protected readonly store = inject(ConverterStore);
  private readonly nav = inject(ConverterNav);
  private readonly document = inject(DOCUMENT);

  protected readonly types = COLUMN_TYPES;
  protected readonly arrayLabels = ARRAY_LABELS;
  protected readonly filter = signal('');
  protected readonly selectedSheetId = signal<string | null>(null);
  protected readonly presetNote = signal<string | null>(null);
  protected readonly announce = signal('');
  private dragFrom: number | null = null;

  protected readonly allSheets = computed(() => this.store.plan()?.sheets ?? []);
  protected readonly sheet = computed<SheetPlan | null>(() => {
    const sheets = this.allSheets();
    return sheets.find((s) => s.id === this.selectedSheetId()) ?? sheets[0] ?? null;
  });

  protected readonly columns = computed(() => {
    const sheet = this.sheet();
    if (!sheet) return [];
    const q = this.filter().trim().toLowerCase();
    return sheet.columns
      .map((col, index) => ({ col, index }))
      .filter(({ col }) => !q || col.source.toLowerCase().includes(q) || col.header.toLowerCase().includes(q));
  });

  protected readonly included = computed(() => this.sheet()?.columns.filter((c) => c.include).length ?? 0);
  protected readonly allIncluded = computed(() => {
    const s = this.sheet();
    return !!s && s.columns.every((c) => c.include);
  });
  protected readonly someIncluded = computed(() => this.included() > 0 && !this.allIncluded());

  protected readonly arrays = computed(() =>
    this.allSheets().flatMap((s) => s.arrays.map((a) => ({ ...a, sheetName: s.name }))),
  );

  protected readonly opts = computed(() => {
    const o = this.store.options();
    return {
      nested: (o.nestedObjects ?? 'flatten') as NestedObjectStrategy,
      separator: o.separator ?? '.',
      objectArrays: (o.objectArrays ?? 'sheet') as ObjectArrayStrategy,
      primitiveArrays: (o.primitiveArrays ?? 'join') as PrimitiveArrayStrategy,
      joinSeparator: o.joinSeparator ?? '; ',
      convertDates: o.convertDates ?? true,
      nullHandling: (o.nullHandling ?? 'empty') as NullHandling,
      includeOtherData: o.includeOtherData ?? true,
    };
  });

  protected readonly tableValue = computed(() => JSON.stringify(this.store.analysis()?.table.path ?? []));
  protected readonly fileName = computed(() => this.store.source().name ?? 'Pasted JSON');

  protected fixedType(col: ColumnPlan): string | null {
    return FIXED_KIND_LABELS[col.kind] ?? null;
  }

  protected json(path: string[]): string {
    return JSON.stringify(path);
  }

  // ---- Columns -----------------------------------------------------------

  protected toggleAll(sheet: SheetPlan): void {
    this.store.setAllColumns(sheet, !this.allIncluded());
  }

  protected setInclude(sheet: SheetPlan, col: ColumnPlan, include: boolean): void {
    this.store.setColumn(sheet.id, col.id, { include });
  }

  protected setHeader(sheet: SheetPlan, col: ColumnPlan, value: string): void {
    const header = value.trim();
    this.store.setColumn(sheet.id, col.id, { header: header && header !== col.defaultHeader ? header : undefined });
  }

  protected setType(sheet: SheetPlan, col: ColumnPlan, type: string): void {
    this.store.setColumn(sheet.id, col.id, { type: type as ColumnType });
  }

  /** Alt + ↑/↓ moves a column (keyboard alternative to dragging). */
  protected onHandleKey(event: KeyboardEvent, sheet: SheetPlan, index: number): void {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    this.move(sheet, index, index + (event.key === 'ArrowUp' ? -1 : 1));
  }

  protected move(sheet: SheetPlan, from: number, to: number): void {
    if (to < 0 || to >= sheet.columns.length) return;
    const col = sheet.columns[from]!;
    this.store.moveColumn(sheet, from, to);
    this.announce.set(`${col.header} moved to position ${to + 1} of ${sheet.columns.length}.`);
    // Keep focus on the moved column's handle once the list re-renders.
    setTimeout(() => this.document.getElementById(this.handleId(col))?.focus(), 50);
  }

  protected handleId(col: ColumnPlan): string {
    return `move-${col.id.replace(/[^A-Za-z0-9_-]/g, '_')}`;
  }

  protected onDragStart(event: DragEvent, index: number): void {
    this.dragFrom = index;
    event.dataTransfer?.setData('text/plain', String(index));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  protected onDragOver(event: DragEvent): void {
    if (this.dragFrom !== null) event.preventDefault();
  }

  protected onDrop(event: DragEvent, sheet: SheetPlan, index: number): void {
    event.preventDefault();
    if (this.dragFrom !== null) this.move(sheet, this.dragFrom, index);
    this.dragFrom = null;
  }

  // ---- Sheets and options ------------------------------------------------

  protected setSheetName(sheet: SheetPlan, value: string): void {
    const name = value.trim();
    this.store.setSheet(sheet.id, { name: name && name !== sheet.defaultName ? name : undefined });
  }

  protected setSheetInclude(sheet: SheetPlan, include: boolean): void {
    this.store.setSheet(sheet.id, { include });
  }

  protected setTable(value: string): void {
    this.selectedSheetId.set(null);
    const path = JSON.parse(value) as string[];
    void this.store.setTable(path);
  }

  protected setArray(id: string, value: string): void {
    this.store.setArrayStrategy(id, value as ArrayStrategy);
  }

  protected reset(): void {
    this.selectedSheetId.set(null);
    this.store.resetConfig();
    this.presetNote.set('Settings reset to the defaults.');
  }

  protected savePreset(): void {
    this.presetNote.set(
      this.store.savePreset()
        ? 'Saved. These options will be used next time you open JsonExcel in this browser.'
        : "Couldn't save: this browser is blocking local storage.",
    );
  }

  protected apply(): void {
    void this.nav.go('edit');
  }
}
