import { EXCEL_MAX_CELL_TEXT, EXCEL_MAX_COLUMNS, EXCEL_MAX_ROWS } from '../analyze/analyze';
import { tableRecords } from '../analyze/candidates';
import { getAt } from '../path';
import { isJsonObject, type JsonValue } from '../types';
import { parseIsoDate } from '../values/dates';
import type { ColumnType, ConvertOptions } from './options';
import type { ColumnKind, ColumnPlan, SheetPlan, WorkbookPlan } from './plan';

/** A real Excel date. `text` is the original string, used for CSV output. */
export interface DateCell {
  kind: 'date';
  serial: number;
  text: string;
}

export type Cell = string | number | boolean | null | DateCell;

export interface SheetColumn {
  id: string;
  header: string;
  type: ColumnType;
  kind: ColumnKind;
}

export interface SheetData {
  id: string;
  name: string;
  columns: SheetColumn[];
  rows: Cell[][];
  /** Rows the sheet would have without preview or Excel limits. */
  totalRows: number;
}

export type NoteCode =
  | 'type-mismatch'
  | 'excluded-columns'
  | 'excel-row-limit'
  | 'excel-column-limit'
  | 'text-truncated'
  | 'plan-warning';

export interface ConversionNote {
  severity: 'warning' | 'info';
  code: NoteCode;
  sheetId: string;
  sheetName: string;
  columnId?: string;
  message: string;
  /** 1-based data row numbers (first few only). */
  rows?: number[];
  count?: number;
}

export interface WorkbookData {
  sheets: SheetData[];
  notes: ConversionNote[];
}

export interface MaterializeOptions {
  /** Keep at most this many rows per sheet (for previews). Totals are still counted. */
  maxRowsPerSheet?: number;
  /** "xlsx" applies Excel's row, column and cell-length limits. */
  target?: 'xlsx' | 'csv';
}

interface Entry {
  record: JsonValue;
  parentKey: JsonValue | undefined;
}

interface Mismatch {
  count: number;
  rows: number[];
}

const MAX_LISTED_ROWS = 5;
const NO_COMBO: (JsonValue | undefined)[] = [];

/** Runs a plan over the data and produces typed cells for every included sheet. */
export function materialize(root: JsonValue, plan: WorkbookPlan, options: MaterializeOptions = {}): WorkbookData {
  const forExcel = options.target === 'xlsx';
  const maxRows = options.maxRowsPerSheet ?? Number.POSITIVE_INFINITY;
  const rowLimit = forExcel ? EXCEL_MAX_ROWS - 1 : Number.POSITIVE_INFINITY;
  const pending = new Map<string, Entry[]>();
  const childrenOf = new Map<string, SheetPlan[]>();
  for (const sheet of plan.sheets) {
    if (!sheet.parent) continue;
    const list = childrenOf.get(sheet.parent.sheetId) ?? [];
    list.push(sheet);
    childrenOf.set(sheet.parent.sheetId, list);
  }

  const sheets: SheetData[] = [];
  const notes: ConversionNote[] = [];

  for (const sheet of plan.sheets) {
    let entries: Entry[];
    if (sheet.origin.type === 'table') {
      entries = tableRecords(root, sheet.origin).map((record) => ({ record, parentKey: undefined }));
    } else {
      entries = pending.get(sheet.id) ?? [];
      pending.delete(sheet.id);
    }

    const note = (n: Omit<ConversionNote, 'sheetId' | 'sheetName'>) =>
      notes.push({ ...n, sheetId: sheet.id, sheetName: sheet.name });

    let columns = sheet.columns.filter((c) => c.include);
    if (forExcel && columns.length > EXCEL_MAX_COLUMNS) {
      note({
        severity: 'warning',
        code: 'excel-column-limit',
        count: columns.length,
        message: `"${sheet.name}" has ${columns.length.toLocaleString('en-US')} columns; Excel allows ${EXCEL_MAX_COLUMNS.toLocaleString('en-US')}, so the rest were left out.`,
      });
      columns = columns.slice(0, EXCEL_MAX_COLUMNS);
    }

    const children = childrenOf.get(sheet.id) ?? [];
    const keyColumn = children[0] && sheet.columns.find((c) => c.id === children[0]?.parent?.keyColumnId);
    for (const child of children) pending.set(child.id, []);

    const mismatches = new Map<string, Mismatch>();
    let truncatedCells = 0;
    const rows: Cell[][] = [];
    let totalRows = 0;
    let ordinal = 0;
    const state = { ok: true };
    const keep = sheet.include;

    for (const entry of entries) {
      ordinal++;
      const record = entry.record;

      if (keyColumn) {
        const key = keyColumn.kind === 'row-number' ? ordinal : getAt(record, keyColumn.path);
        for (const child of children) {
          const array = getAt(record, child.parent?.via ?? []);
          if (!Array.isArray(array)) continue;
          const list = pending.get(child.id) as Entry[];
          for (const element of array) list.push({ record: element, parentKey: key });
        }
      }

      for (const combo of combinations(record, sheet.explodes)) {
        totalRows++;
        if (!keep || rows.length >= maxRows || totalRows > rowLimit) continue;
        const row: Cell[] = new Array(columns.length);
        for (let c = 0; c < columns.length; c++) {
          const column = columns[c] as ColumnPlan;
          const raw = extract(column, record, combo, ordinal, entry.parentKey, plan.options);
          let cell = convertCell(raw, column.type, plan.options, state);
          if (!state.ok) {
            const m = mismatches.get(column.id) ?? { count: 0, rows: [] };
            m.count++;
            if (m.rows.length < MAX_LISTED_ROWS) m.rows.push(totalRows);
            mismatches.set(column.id, m);
          }
          if (forExcel && typeof cell === 'string' && cell.length > EXCEL_MAX_CELL_TEXT) {
            cell = cell.slice(0, EXCEL_MAX_CELL_TEXT);
            truncatedCells++;
          }
          row[c] = cell;
        }
        rows.push(row);
      }
    }

    if (!keep) continue;

    for (const column of columns) {
      const m = mismatches.get(column.id);
      if (!m) continue;
      note({
        severity: 'warning',
        code: 'type-mismatch',
        columnId: column.id,
        count: m.count,
        rows: m.rows,
        message: mismatchMessage(column, m),
      });
    }
    const excluded = sheet.columns.filter((c) => !c.include);
    if (excluded.length > 0) {
      note({
        severity: 'info',
        code: 'excluded-columns',
        count: excluded.length,
        message: `${excluded.length} ${excluded.length === 1 ? 'column was' : 'columns were'} excluded by your settings: ${excluded.map((c) => c.source).join(', ')}`,
      });
    }
    if (totalRows > rowLimit) {
      note({
        severity: 'warning',
        code: 'excel-row-limit',
        count: totalRows,
        message: `"${sheet.name}" has ${totalRows.toLocaleString('en-US')} rows; one Excel sheet holds ${rowLimit.toLocaleString('en-US')}, so the rest were left out. Download CSV to keep every row.`,
      });
    }
    if (truncatedCells > 0) {
      note({
        severity: 'warning',
        code: 'text-truncated',
        count: truncatedCells,
        message: `${truncatedCells} ${truncatedCells === 1 ? 'cell was' : 'cells were'} longer than Excel's limit of ${EXCEL_MAX_CELL_TEXT.toLocaleString('en-US')} characters and ${truncatedCells === 1 ? 'was' : 'were'} shortened.`,
      });
    }
    for (const warning of sheet.warnings) note({ severity: 'info', code: 'plan-warning', message: warning });

    sheets.push({
      id: sheet.id,
      name: sheet.name,
      columns: columns.map((c) => ({ id: c.id, header: c.header, type: c.type, kind: c.kind })),
      rows,
      totalRows,
    });
  }

  return { sheets, notes };
}

function* combinations(record: JsonValue, explodes: string[][]): Generator<(JsonValue | undefined)[]> {
  if (explodes.length === 0) {
    yield NO_COMBO;
    return;
  }
  const lists = explodes.map((path) => {
    const value = getAt(record, path);
    return Array.isArray(value) && value.length > 0 ? (value as (JsonValue | undefined)[]) : [undefined];
  });
  const indexes = new Array<number>(lists.length).fill(0);
  while (true) {
    yield lists.map((list, i) => list[indexes[i] as number]);
    let i = lists.length - 1;
    while (i >= 0) {
      indexes[i] = (indexes[i] as number) + 1;
      if ((indexes[i] as number) < (lists[i] as unknown[]).length) break;
      indexes[i] = 0;
      i--;
    }
    if (i < 0) return;
  }
}

function extract(
  column: ColumnPlan,
  record: JsonValue,
  combo: (JsonValue | undefined)[],
  ordinal: number,
  parentKey: JsonValue | undefined,
  options: ConvertOptions,
): JsonValue | undefined {
  switch (column.kind) {
    case 'row-number':
      return ordinal;
    case 'parent-key':
      return parentKey;
    case 'self':
      return isJsonObject(record) ? undefined : record;
    default: {
      const base = column.explode === undefined ? record : combo[column.explode];
      const raw = getAt(base, column.path);
      if (column.kind === 'index') return Array.isArray(raw) ? raw[column.index ?? 0] : undefined;
      if (column.kind === 'join') return Array.isArray(raw) ? joinValues(raw, options.joinSeparator) : raw;
      return raw;
    }
  }
}

function joinValues(values: JsonValue[], separator: string): string {
  return values
    .map((v) => (v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)))
    .join(separator);
}

/**
 * Converts one JSON value to a cell of the column's type. When the value
 * doesn't fit the type it is kept as it is (nothing is lost) and
 * `state.ok` is set to false so the caller can report it.
 */
export function convertCell(
  raw: JsonValue | undefined,
  type: ColumnType,
  options: Pick<ConvertOptions, 'nullHandling' | 'nullText' | 'convertDates'>,
  state: { ok: boolean },
): Cell {
  state.ok = true;
  if (raw === undefined) return null;
  if (raw === null) return options.nullHandling === 'text' ? options.nullText : null;
  if (typeof raw === 'object') {
    state.ok = type === 'general' || type === 'text';
    return JSON.stringify(raw);
  }

  switch (type) {
    case 'general':
      return raw;
    case 'text':
      return typeof raw === 'string' ? raw : String(raw);
    case 'number':
    case 'integer':
    case 'decimal2':
      if (typeof raw === 'number') return raw;
      if (raw === '') return null;
      state.ok = false;
      return raw;
    case 'boolean':
      if (typeof raw === 'boolean') return raw;
      if (raw === '') return null;
      state.ok = false;
      return raw;
    case 'date':
    case 'datetime': {
      if (raw === '') return null;
      if (typeof raw === 'string') {
        const parsed = parseIsoDate(raw);
        if (parsed) return options.convertDates ? { kind: 'date', serial: parsed.serial, text: raw } : raw;
      }
      state.ok = false;
      return raw;
    }
  }
}

function listRows(rows: number[], total: number): string {
  const shown = rows.map((r) => r.toLocaleString('en-US'));
  if (total > rows.length) return `${shown.join(', ')} and ${(total - rows.length).toLocaleString('en-US')} more`;
  if (shown.length === 1) return shown[0] as string;
  return `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`;
}

function mismatchMessage(column: ColumnPlan, m: Mismatch): string {
  const expected =
    column.type === 'boolean'
      ? 'true/false values'
      : column.type === 'date' || column.type === 'datetime'
        ? 'dates'
        : column.type === 'general' || column.type === 'text'
          ? 'plain values'
          : 'numbers';
  const values = m.count === 1 ? 'value' : 'values';
  const verb = m.count === 1 ? "isn't" : "aren't";
  const rowWord = m.rows.length === 1 && m.count === 1 ? 'row' : 'rows';
  return `${m.count.toLocaleString('en-US')} ${values} in "${column.header}" ${verb} ${expected} (${rowWord} ${listRows(m.rows, m.count)}). ${m.count === 1 ? 'It was' : 'They were'} kept unchanged, so nothing is lost.`;
}
