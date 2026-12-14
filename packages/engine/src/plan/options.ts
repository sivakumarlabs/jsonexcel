/** How nested objects become columns. */
export type NestedObjectStrategy = 'flatten' | 'json';

/**
 * How an array is laid out:
 * - sheet:   its own worksheet, linked to the parent row by key
 * - rows:    one row per element, parent values repeated (arrays of objects)
 * - columns: one column per position, tags[0], tags[1]… (arrays of values)
 * - join:    all elements in one cell, separated by `joinSeparator`
 * - json:    the array as JSON text in one cell
 */
export type ArrayStrategy = 'sheet' | 'rows' | 'columns' | 'join' | 'json';
export type ObjectArrayStrategy = 'sheet' | 'rows' | 'join' | 'json';
export type PrimitiveArrayStrategy = 'sheet' | 'columns' | 'join' | 'json';

export type NullHandling = 'empty' | 'text';

/** Display and storage type of a column in the output. */
export type ColumnType = 'general' | 'text' | 'number' | 'integer' | 'decimal2' | 'boolean' | 'date' | 'datetime';

export interface ConvertOptions {
  /** Object keys to the array that becomes the main sheet; null picks automatically. */
  tablePath: string[] | null;
  /** Name of the main sheet; null uses the array's key (or "data"). */
  sheetName: string | null;
  nestedObjects: NestedObjectStrategy;
  /** Joins nested keys in headers: "customer.address.city". */
  separator: string;
  objectArrays: ObjectArrayStrategy;
  primitiveArrays: PrimitiveArrayStrategy;
  joinSeparator: string;
  /** Upper limit for the "columns" array strategy. */
  maxExpandedColumns: number;
  /** Nested objects deeper than this are kept as JSON text. */
  maxFlattenDepth: number;
  /** Put the rest of the document (e.g. a "meta" object next to the main array) on extra sheets. */
  includeOtherData: boolean;
  nullHandling: NullHandling;
  /** Text written for null when nullHandling is "text". */
  nullText: string;
  /** Turn ISO 8601 strings in date columns into real Excel dates. */
  convertDates: boolean;
}

export const DEFAULT_CONVERT_OPTIONS: Readonly<ConvertOptions> = Object.freeze({
  tablePath: null,
  sheetName: null,
  nestedObjects: 'flatten',
  separator: '.',
  objectArrays: 'sheet',
  primitiveArrays: 'join',
  joinSeparator: '; ',
  maxExpandedColumns: 50,
  maxFlattenDepth: 10,
  includeOtherData: true,
  nullHandling: 'empty',
  nullText: 'null',
  convertDates: true,
});

export interface ColumnOverride {
  header?: string;
  include?: boolean;
  type?: ColumnType;
}

export interface SheetOverride {
  name?: string;
  include?: boolean;
  /** Column ids in the order the user wants; unlisted columns follow in their natural order. */
  columnOrder?: string[];
  columns?: Record<string, ColumnOverride>;
}

/**
 * Everything a user can customize. Plain JSON, so it can be kept for the
 * session, saved as a preset in the browser, or reused for the next file.
 */
export interface ConversionConfig {
  options?: Partial<ConvertOptions>;
  /** Per-array strategy, keyed by ArrayFieldPlan.id. */
  arrayStrategies?: Record<string, ArrayStrategy>;
  /** Per-sheet customizations, keyed by SheetPlan.id. */
  sheets?: Record<string, SheetOverride>;
}

export function resolveOptions(options: Partial<ConvertOptions> | undefined): ConvertOptions {
  const resolved: ConvertOptions = { ...DEFAULT_CONVERT_OPTIONS, ...options };
  resolved.maxExpandedColumns = clampInt(resolved.maxExpandedColumns, 1, 1000);
  resolved.maxFlattenDepth = clampInt(resolved.maxFlattenDepth, 1, 64);
  return resolved;
}

function clampInt(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : min;
}
