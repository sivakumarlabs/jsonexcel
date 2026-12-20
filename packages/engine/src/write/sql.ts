import type { JsonSyntaxError } from '../parse/explain';
import { parseJson, parseWithNumberText, type NumberText } from '../parse/parse';
import { toJsonPath } from '../path';
import { materialize, type Cell, type SheetData } from '../plan/materialize';
import { singular } from '../plan/names';
import type { ConversionConfig } from '../plan/options';
import { buildPlan } from '../plan/plan';
import type { JsonArray, JsonObject, JsonValue } from '../types';

export type SqlDialect = 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver';

export interface JsonToSqlOptions {
  /** Default PostgreSQL. */
  dialect?: SqlDialect;
  /** Name of the main table. Default: from the data ("orders"), or "data". */
  tableName?: string;
  /** Lists of objects: linked tables (default), or JSON text in a column. */
  nested?: 'tables' | 'json';
  /** Write CREATE TABLE statements. Default true. */
  createTables?: boolean;
  /** Write DROP TABLE IF EXISTS first. Default false. */
  dropTables?: boolean;
  /** Rows per INSERT statement. Default 100; SQL Server allows at most 1000. */
  rowsPerInsert?: number;
}

export interface SqlTableSummary {
  name: string;
  rows: number;
}

export type JsonToSqlResult =
  | { ok: true; text: string; tables: SqlTableSummary[]; notes: string[] }
  | { ok: false; errors: JsonSyntaxError[] };

type ValueKind = 'integer' | 'float' | 'boolean' | 'date' | 'datetime' | 'text' | 'json';

interface Column {
  name: string;
  kind: ValueKind;
  /** Largest absolute integer, for INTEGER vs BIGINT. */
  maxInt: number;
  /** Longest text, for VARCHAR(255) vs longer types. */
  maxLength: number;
  /** Datetimes: whether any value carries a time zone (Z or an offset). */
  zoned: boolean;
  nulls: boolean;
}

interface Table {
  name: string;
  sheet: SheetData;
  columns: Column[];
  primaryKey?: number;
  foreignKey?: { column: number; table: Table; references: number };
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(Z|[+-]\d{2}(?::?\d{2})?)?$/i;
const INT32 = 2_147_483_647;
/** PostgreSQL's identifier limit (63 bytes); MySQL allows 64 and SQL Server 128. */
const MAX_NAME = 63;

/**
 * JSON text in, SQL out: CREATE TABLE and INSERT statements for PostgreSQL,
 * MySQL, SQLite or SQL Server. Lists of objects nested in the records become
 * linked tables (order_items with an order_id column), the same way the JSON
 * to Excel converter makes linked sheets. Column types come from the values.
 */
export function jsonToSql(text: string, options: JsonToSqlOptions = {}): JsonToSqlResult {
  const parsed = parseJson(text);
  if (!parsed.ok) return { ok: false, errors: parsed.errors };
  const dialect = options.dialect ?? 'postgresql';
  const notes: string[] = [];

  // Integers JavaScript can't hold exactly are kept as their digits, in text columns.
  let value = parsed.value;
  if (parsed.format === 'json' && parsed.notes.some((n) => n.code === 'big-integers')) {
    const precise = parseWithNumberText(text);
    const kept = keepBigIntegers(precise.value, precise.numberText);
    value = kept.value;
    if (kept.count) {
      notes.push(
        `${kept.count} ${kept.count === 1 ? 'integer is' : 'integers are'} too large to store exactly as a number, so ${kept.count === 1 ? 'it is' : 'they are'} written as text with every digit.`,
      );
    }
  }

  const nested = options.nested ?? 'tables';
  const config: ConversionConfig = {
    options: {
      nestedObjects: 'flatten',
      objectArrays: nested === 'tables' ? 'sheet' : 'json',
      primitiveArrays: 'json',
      includeOtherData: false,
    },
  };
  const plan = buildPlan(value, config);
  const workbook = materialize(value, plan, { target: 'csv' });
  if (plan.table.path.length > 0) {
    notes.push(`Converted the list at ${toJsonPath(plan.table.path)}. Other values outside it are left out.`);
  }
  for (const sheet of plan.sheets) for (const warning of sheet.warnings) notes.push(warning);
  for (const note of workbook.notes) notes.push(note.message);

  // Tables, parents before their children, with unique names.
  const tables: Table[] = [];
  const byId = new Map<string, Table>();
  const taken = new Set<string>();
  workbook.sheets.forEach((sheet, i) => {
    const sheetPlan = plan.sheets.find((s) => s.id === sheet.id);
    const parent = sheetPlan?.parent ? byId.get(sheetPlan.parent.sheetId) : undefined;
    let base: string;
    if (i === 0 && options.tableName?.trim()) base = sqlName(options.tableName, 'data');
    else if (parent) {
      const own = sqlName(sheet.name, 'items');
      const prefix = `${singular(parent.name)}_`;
      base = own.startsWith(prefix) ? own : `${prefix}${own}`;
    } else base = sqlName(sheet.name, 'data');
    const name = unique(base, taken);
    const table: Table = { name, sheet, columns: describeColumns(sheet) };
    tables.push(table);
    byId.set(sheet.id, table);
    if (parent && sheetPlan?.parent) {
      const references = parent.sheet.columns.findIndex((c) => c.id === sheetPlan.parent!.keyColumnId);
      const column = sheet.columns.findIndex((c) => c.kind === 'parent-key');
      if (references !== -1 && column !== -1) table.foreignKey = { column, table: parent, references };
    }
  });

  // Keys: the columns children refer to, and a unique "id" column.
  for (const table of tables) {
    const fk = table.foreignKey;
    if (fk && keyable(fk.table, fk.references, dialect)) fk.table.primaryKey = fk.references;
  }
  for (const table of tables) {
    if (table.primaryKey !== undefined) continue;
    const id = table.columns.findIndex((c) => c.name === 'id');
    if (id !== -1 && keyable(table, id, dialect)) table.primaryKey = id;
  }
  for (const table of tables) {
    const fk = table.foreignKey;
    if (!fk) continue;
    if (fk.table.primaryKey !== fk.references) {
      table.foreignKey = undefined;
      continue;
    }
    // MySQL only links columns of exactly the same type.
    const own = table.columns[fk.column] as Column;
    const target = fk.table.columns[fk.references] as Column;
    own.kind = target.kind;
    own.maxInt = target.maxInt;
    own.maxLength = target.maxLength;
  }

  if (tables.some((t) => t.columns.some((c) => c.kind === 'datetime' && c.zoned)) && dialect === 'mysql') {
    notes.push('MySQL DATETIME has no time zone, so times with Z or an offset are converted to UTC.');
  }
  let removedNul = false;

  const out: string[] = [];
  if (options.dropTables) {
    for (const table of [...tables].reverse()) out.push(`DROP TABLE IF EXISTS ${quote(table.name, dialect)};`);
    out.push('');
  }
  if (options.createTables ?? true) {
    for (const table of tables) {
      out.push(createTable(table, dialect));
      out.push('');
    }
  }
  const perInsert = Math.max(1, Math.min(options.rowsPerInsert ?? 100, dialect === 'sqlserver' ? 1000 : 100_000));
  for (const table of tables) {
    const rows = table.sheet.rows;
    if (rows.length === 0 || table.columns.length === 0) continue;
    const head = `INSERT INTO ${quote(table.name, dialect)} (${table.columns.map((c) => quote(c.name, dialect)).join(', ')}) VALUES`;
    for (let start = 0; start < rows.length; start += perInsert) {
      const batch = rows.slice(start, start + perInsert).map((row) => {
        const values = row.map((cell, i) => {
          const literal = sqlValue(cell, table.columns[i] as Column, dialect);
          if (literal.removedNul) removedNul = true;
          return literal.text;
        });
        return `(${values.join(', ')})`;
      });
      out.push(perInsert === 1 ? `${head} ${batch[0]};` : `${head}\n  ${batch.join(',\n  ')};`);
    }
    out.push('');
  }
  if (removedNul) notes.push('Text contained NUL characters (\\u0000), which SQL text can’t hold. They were removed.');

  return {
    ok: true,
    text: `${out.join('\n').trimEnd()}\n`,
    tables: tables.map((t) => ({ name: t.name, rows: t.sheet.totalRows })),
    notes,
  };
}

/** Replaces numbers JavaScript rounds by their exact digits (as strings). */
function keepBigIntegers(root: JsonValue, numbers: NumberText): { value: JsonValue; count: number } {
  const unsafe = (literal: string) => /^-?\d+$/.test(literal) && !Number.isSafeInteger(Number(literal));
  if (numbers.root !== undefined) return unsafe(numbers.root) ? { value: numbers.root, count: 1 } : { value: root, count: 0 };
  let count = 0;
  const stack: JsonValue[] = [root];
  while (stack.length) {
    const node = stack.pop() as JsonValue;
    if (node === null || typeof node !== 'object') continue;
    const literals = numbers.inside.get(node as JsonObject | JsonArray);
    if (Array.isArray(node)) {
      node.forEach((v, i) => {
        const literal = literals?.get(i);
        if (literal !== undefined && unsafe(literal)) {
          node[i] = literal;
          count++;
        } else stack.push(v);
      });
    } else {
      for (const key of Object.keys(node)) {
        const literal = literals?.get(key);
        if (literal !== undefined && unsafe(literal)) {
          (node as JsonObject)[key] = literal;
          count++;
        } else stack.push((node as JsonObject)[key] as JsonValue);
      }
    }
  }
  return { value: root, count };
}

/** The SQL kind of each column, from the values it holds. */
function describeColumns(sheet: SheetData): Column[] {
  const names = new Set<string>();
  return sheet.columns.map((col, i) => {
    const column: Column = { name: unique(sqlName(col.header, 'column'), names), kind: 'text', maxInt: 0, maxLength: 0, zoned: false, nulls: false };
    // A JSON column only when every value is an array or object: a field that is a list in some
    // records and a plain value in others holds both, and the plain values aren't JSON text.
    const structured = col.kind === 'json' && sheet.rows.every((row) => {
      const cell = row[i] as Cell;
      return cell === null || (typeof cell === 'string' && (cell.startsWith('[') || cell.startsWith('{')));
    });
    let kind: ValueKind | null = structured ? 'json' : col.kind === 'json' ? 'text' : null;
    for (const row of sheet.rows) {
      const cell = row[i] as Cell;
      if (cell === null) {
        column.nulls = true;
        continue;
      }
      const own = cellKind(cell);
      if (typeof cell === 'number' && Number.isInteger(cell)) column.maxInt = Math.max(column.maxInt, Math.abs(cell));
      const text = typeof cell === 'object' ? cell.text : String(cell);
      column.maxLength = Math.max(column.maxLength, text.length);
      if (typeof cell === 'object' && DATE_TIME.exec(cell.text)?.[8]) column.zoned = true;
      if (kind === 'json' || col.kind === 'json') continue;
      kind = kind === null ? own : merge(kind, own);
    }
    column.kind = kind ?? 'text';
    return column;
  });
}

function cellKind(cell: Exclude<Cell, null>): ValueKind {
  if (typeof cell === 'number') return Number.isInteger(cell) ? 'integer' : 'float';
  if (typeof cell === 'boolean') return 'boolean';
  if (typeof cell === 'string') return 'text';
  return DATE_ONLY.test(cell.text) ? 'date' : 'datetime';
}

function merge(a: ValueKind, b: ValueKind): ValueKind {
  if (a === b) return a;
  if ((a === 'integer' && b === 'float') || (a === 'float' && b === 'integer')) return 'float';
  return 'text';
}

/** Whether a column can be a primary key: no nulls, no repeats, and a type the dialect can index. */
function keyable(table: Table, index: number, dialect: SqlDialect): boolean {
  const column = table.columns[index] as Column;
  if (column.nulls || column.kind === 'json' || column.kind === 'float') return false;
  if (column.kind === 'text' && column.maxLength > 255 && dialect !== 'postgresql' && dialect !== 'sqlite') return false;
  const seen = new Set<string>();
  for (const row of table.sheet.rows) {
    const cell = row[index] as Cell;
    const key = cell !== null && typeof cell === 'object' ? cell.text : String(cell);
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

function createTable(table: Table, dialect: SqlDialect): string {
  const lines = table.columns.map((c, i) => {
    const notNull = i === table.primaryKey ? ' NOT NULL' : '';
    return `  ${quote(c.name, dialect)} ${sqlType(c, dialect)}${notNull}`;
  });
  if (table.primaryKey !== undefined) lines.push(`  PRIMARY KEY (${quote((table.columns[table.primaryKey] as Column).name, dialect)})`);
  const fk = table.foreignKey;
  if (fk) {
    lines.push(
      `  FOREIGN KEY (${quote((table.columns[fk.column] as Column).name, dialect)}) REFERENCES ${quote(fk.table.name, dialect)} (${quote((fk.table.columns[fk.references] as Column).name, dialect)})`,
    );
  }
  return `CREATE TABLE ${quote(table.name, dialect)} (\n${lines.join(',\n')}\n);`;
}

function sqlType(c: Column, dialect: SqlDialect): string {
  switch (c.kind) {
    case 'integer':
      if (dialect === 'sqlite') return 'INTEGER';
      if (c.maxInt > INT32) return 'BIGINT';
      return dialect === 'sqlserver' ? 'INT' : 'INTEGER';
    case 'float':
      return { postgresql: 'DOUBLE PRECISION', mysql: 'DOUBLE', sqlite: 'REAL', sqlserver: 'FLOAT' }[dialect];
    case 'boolean':
      return { postgresql: 'BOOLEAN', mysql: 'BOOLEAN', sqlite: 'INTEGER', sqlserver: 'BIT' }[dialect];
    case 'date':
      return dialect === 'sqlite' ? 'TEXT' : 'DATE';
    case 'datetime':
      if (dialect === 'postgresql') return c.zoned ? 'TIMESTAMPTZ' : 'TIMESTAMP';
      if (dialect === 'mysql') return 'DATETIME(6)';
      if (dialect === 'sqlserver') return c.zoned ? 'DATETIMEOFFSET' : 'DATETIME2';
      return 'TEXT';
    case 'json':
      return { postgresql: 'JSONB', mysql: 'JSON', sqlite: 'TEXT', sqlserver: 'NVARCHAR(MAX)' }[dialect];
    default:
      if (dialect === 'postgresql' || dialect === 'sqlite') return 'TEXT';
      if (dialect === 'sqlserver') return c.maxLength <= 255 ? 'NVARCHAR(255)' : c.maxLength <= 4000 ? 'NVARCHAR(4000)' : 'NVARCHAR(MAX)';
      return c.maxLength <= 255 ? 'VARCHAR(255)' : c.maxLength <= 16_000 ? 'TEXT' : 'LONGTEXT';
  }
}

function sqlValue(cell: Cell, column: Column, dialect: SqlDialect): { text: string; removedNul?: boolean } {
  if (cell === null) return { text: 'NULL' };
  switch (column.kind) {
    case 'integer':
    case 'float':
      return { text: String(cell) };
    case 'boolean':
      if (dialect === 'sqlite' || dialect === 'sqlserver') return { text: cell ? '1' : '0' };
      return { text: cell ? 'TRUE' : 'FALSE' };
    case 'date':
      return { text: `'${(cell as { text: string }).text}'` };
    case 'datetime':
      return { text: `'${dateTime((cell as { text: string }).text, column, dialect)}'` };
    default: {
      const raw = typeof cell === 'object' ? cell.text : typeof cell === 'string' ? cell : String(cell);
      return stringLiteral(raw, dialect);
    }
  }
}

/** A datetime literal each database reads the same way; MySQL gets UTC when the value has a zone. */
function dateTime(text: string, column: Column, dialect: SqlDialect): string {
  const m = DATE_TIME.exec(text);
  if (!m || dialect === 'sqlite') return text;
  const [, y, mo, d, h, mi, s = '00', fraction = '', zone] = m;
  const digits = fraction.slice(0, dialect === 'sqlserver' ? 7 : 6);
  const frac = digits ? `.${digits}` : '';
  if (!zone) return dialect === 'sqlserver' ? `${y}-${mo}-${d}T${h}:${mi}:${s}${frac}` : `${y}-${mo}-${d} ${h}:${mi}:${s}${frac}`;
  const offset = zone.toUpperCase() === 'Z' ? 0 : zoneMinutes(zone);
  if (dialect === 'mysql') {
    const utc = new Date(Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!, +s) - offset * 60_000);
    const pad = (n: number, w = 2) => String(n).padStart(w, '0');
    return `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())} ${pad(utc.getUTCHours())}:${pad(utc.getUTCMinutes())}:${pad(utc.getUTCSeconds())}${frac}`;
  }
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const tz = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  return dialect === 'sqlserver' ? `${y}-${mo}-${d}T${h}:${mi}:${s}${frac}${tz}` : `${y}-${mo}-${d} ${h}:${mi}:${s}${frac}${tz}`;
}

function zoneMinutes(zone: string): number {
  const m = /^([+-])(\d{2}):?(\d{2})?$/.exec(zone);
  if (!m) return 0;
  const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0);
  return m[1] === '-' ? -minutes : minutes;
}

/** A string literal: quotes doubled, MySQL backslashes escaped, N'…' on SQL Server, NUL removed. */
function stringLiteral(raw: string, dialect: SqlDialect): { text: string; removedNul: boolean } {
  const removedNul = raw.includes('\u0000');
  let s = removedNul ? raw.replace(/\u0000/g, '') : raw;
  if (dialect === 'mysql') s = s.replace(/\\/g, '\\\\');
  s = s.replace(/'/g, "''");
  return { text: dialect === 'sqlserver' ? `N'${s}'` : `'${s}'`, removedNul };
}

export function quote(name: string, dialect: SqlDialect): string {
  if (dialect === 'mysql') return `\`${name.replace(/`/g, '``')}\``;
  if (dialect === 'sqlserver') return `[${name.replace(/]/g, ']]')}]`;
  return `"${name.replace(/"/g, '""')}"`;
}

/** "createdAt" → "created_at", "customer.e-mail" → "customer_e_mail". */
export function sqlName(text: string, fallback: string): string {
  let name = text
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  if (!name) name = fallback;
  if (/^[0-9]/.test(name)) name = `${fallback}_${name}`;
  return name.slice(0, MAX_NAME);
}

function unique(base: string, taken: Set<string>): string {
  let name = base;
  for (let i = 2; taken.has(name); i++) name = `${base.slice(0, MAX_NAME - String(i).length - 1)}_${i}`;
  taken.add(name);
  return name;
}
