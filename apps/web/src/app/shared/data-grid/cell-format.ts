import type { Cell, ColumnType } from '@jsonexcel/engine';

/** How a cell looks in the preview, close to how Excel will show it. */
export function displayCell(cell: Cell, type: ColumnType): string {
  if (cell === null) return '';
  if (typeof cell === 'object') return type === 'date' ? cell.text.slice(0, 10) : formatDateTime(cell.text);
  if (typeof cell === 'boolean') return cell ? 'TRUE' : 'FALSE';
  if (typeof cell === 'number') {
    if (type === 'decimal2') return cell.toFixed(2);
    return Number.isInteger(cell) ? String(cell) : String(Math.round(cell * 1e10) / 1e10);
  }
  return cell.length > 200 ? `${cell.slice(0, 200)}…` : cell;
}

export function isNumeric(cell: Cell): boolean {
  return typeof cell === 'number';
}

/** "2026-11-02T09:14:00Z" → "2026-11-02 09:14". */
function formatDateTime(text: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(text);
  return m ? `${m[1]} ${m[2]}` : text;
}

export const TYPE_LABELS: Record<ColumnType, string> = {
  general: 'general',
  text: 'text',
  number: 'number',
  integer: 'integer',
  decimal2: 'number',
  boolean: 'boolean',
  date: 'date',
  datetime: 'date',
};
