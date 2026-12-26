/**
 * Excel to nested JSON: rebuilds what the converter (and many other tools)
 * flatten into a workbook. Dotted headers become objects
 * (customer.address.city), indexed ones lists (tags[0]), and a sheet whose
 * rows point back to another sheet's rows (an "items" sheet with a
 * "data_id" or "order_id" column) goes back under those rows as a list.
 *
 * Link columns are matched the way the converter names them:
 * `<parent sheet, singular>_<key column>`, where the key is the parent's id
 * (`id` or `_id` give `<parent>_id`) or a generated `row_id`.
 */
import { isJsonObject, type JsonObject, type JsonValue } from '../types';
import { singular } from '../plan/names';
import { unflattenJson } from '../transform/flatten';

export interface NestInput {
  name: string;
  /** Rows: objects when the first row was the header, else lists. */
  value: JsonValue[];
}

export interface SheetLink {
  /** The sheet whose rows move. */
  child: string;
  /** The sheet whose rows receive them. */
  parent: string;
  /** The child's column that names the parent row (dropped from the result). */
  column: string;
  /** The parent's column it matches. */
  key: string;
}

export interface NestResult {
  /** Each sheet's rows with nesting rebuilt (child rows also appear under their parents). */
  sheets: Map<string, JsonValue[]>;
  /** Sheets that aren't put under another: what "All sheets" shows. */
  roots: string[];
  links: SheetLink[];
  notes: string[];
}

const keyOf = (v: JsonValue | undefined): string | null => (v === undefined || v === null || v === '' ? null : JSON.stringify(v));

function columnsOf(rows: readonly JsonValue[]): Set<string> {
  const cols = new Set<string>();
  for (const r of rows) if (isJsonObject(r)) for (const k of Object.keys(r)) cols.add(k);
  return cols;
}

/** Whether a sheet looks nestable: dotted or indexed headers, or a column that links to another sheet. */
export function findLinks(sheets: readonly NestInput[]): { links: SheetLink[]; dotted: boolean } {
  const cols = new Map(sheets.map((s) => [s.name, columnsOf(s.value)]));
  const links: SheetLink[] = [];
  let dotted = false;
  for (const child of sheets) {
    const own = cols.get(child.name)!;
    for (const c of own) if (/[.[]/.test(c)) dotted = true;
    found: for (const column of own) {
      for (const parent of sheets) {
        if (parent.name === child.name) continue;
        const prefix = `${singular(parent.name).toLowerCase()}_`;
        if (!column.toLowerCase().startsWith(prefix)) continue;
        const rest = column.slice(prefix.length);
        const theirs = cols.get(parent.name)!;
        const key = [rest, ...(rest === 'id' ? ['_id'] : [])].find((k) => theirs.has(k));
        if (!key) continue;
        // A sheet has one parent, and links can't go round in a circle.
        if (createsCycle(links, child.name, parent.name)) continue;
        links.push({ child: child.name, parent: parent.name, column, key });
        break found;
      }
    }
  }
  return { links, dotted };
}

function createsCycle(links: readonly SheetLink[], child: string, parent: string): boolean {
  for (let at: string | undefined = parent; at !== undefined; at = links.find((l) => l.child === at)?.parent) if (at === child) return true;
  return false;
}

/** Rebuilds nesting across the workbook. Sheets without header rows are left as they are. */
export function nestSheets(input: readonly NestInput[]): NestResult {
  const notes: string[] = [];
  const conflicts = new Set<string>();
  const sheets = new Map<string, JsonValue[]>();
  for (const s of input) {
    const r = unflattenJson(s.value);
    for (const c of r.conflicts) conflicts.add(c);
    sheets.set(s.name, r.value as JsonValue[]);
  }
  const { links: candidates, dotted } = findLinks(input);
  if (dotted) notes.push('Rebuilt nested objects from dotted column names, such as customer.name.');
  if (conflicts.size) notes.push(`Kept ${conflicts.size === 1 ? 'a column' : `${conflicts.size} columns`} as written, because ${conflicts.size === 1 ? 'it clashes' : 'they clash'} with another column: ${[...conflicts].slice(0, 5).join(', ')}.`);

  const links: SheetLink[] = [];
  for (const link of candidates) {
    const parentRows = sheets.get(link.parent)!.filter(isJsonObject);
    const childRows = sheets.get(link.child)!.filter(isJsonObject);
    const index = new Map<string, JsonObject>();
    let unique = true;
    for (const row of parentRows) {
      const k = keyOf(row[link.key]);
      if (k === null) continue;
      if (index.has(k)) unique = false;
      index.set(k, row);
    }
    if (!unique) {
      notes.push(`Kept ${link.child} as its own list: ${link.key} in ${link.parent} has repeated values, so its rows can't be told apart.`);
      continue;
    }
    if (parentRows.some((row) => link.child in row)) {
      notes.push(`Kept ${link.child} as its own list: ${link.parent} already has a column named ${link.child}.`);
      continue;
    }
    const orphans = childRows.filter((row) => !index.has(keyOf(row[link.column]) ?? '\0')).length;
    if (orphans) {
      notes.push(`Kept ${link.child} as its own list: ${orphans.toLocaleString('en-US')} of its rows don't match a row in ${link.parent}.`);
      continue;
    }
    for (const row of parentRows) row[link.child] = [];
    for (const row of childRows) {
      const parent = index.get(keyOf(row[link.column])!)!;
      delete row[link.column];
      (parent[link.child] as JsonValue[]).push(row);
    }
    links.push(link);
    notes.push(`Put the rows of ${link.child} back under each row of ${link.parent} (matched by ${link.column}).`);
  }

  // A row_id the converter added only to link sheets goes again: 1, 2, 3… in order.
  for (const parent of new Set(links.filter((l) => l.key === 'row_id').map((l) => l.parent))) {
    const rows = sheets.get(parent)!.filter(isJsonObject);
    if (rows.every((row, i) => row['row_id'] === i + 1)) for (const row of rows) delete row['row_id'];
  }

  const moved = new Set(links.map((l) => l.child));
  return { sheets, roots: input.map((s) => s.name).filter((n) => !moved.has(n)), links, notes };
}
