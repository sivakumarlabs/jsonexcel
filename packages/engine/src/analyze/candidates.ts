import { getAt, toJsonPath } from '../path';
import { isJsonObject, type JsonValue } from '../types';

/** A place in the document that can become the rows of the main sheet. */
export interface TableCandidate {
  /** Object keys from the root; empty for the root itself. */
  path: string[];
  /** `$.orders` */
  label: string;
  /** array: each element is a row. object: one row. value: a single cell. */
  kind: 'array' | 'object' | 'value';
  /** Number of rows this candidate produces. */
  length: number;
  /** How many array elements are objects. */
  objectItems: number;
}

const MAX_SEARCH_DEPTH = 6;

/**
 * Lists every array reachable from the root through object properties, best
 * first: most object records, then shallowest. The root is always included.
 */
export function findTableCandidates(root: JsonValue): TableCandidate[] {
  const found: { candidate: TableCandidate; order: number }[] = [];
  let order = 0;

  const visit = (value: JsonValue, path: string[]) => {
    if (Array.isArray(value)) {
      found.push({ candidate: describeArray(value, path), order: order++ });
      return;
    }
    if (!isJsonObject(value) || path.length >= MAX_SEARCH_DEPTH) return;
    for (const key of Object.keys(value)) visit(value[key] as JsonValue, [...path, key]);
  };
  visit(root, []);

  const arrays = found
    .sort(
      (a, b) =>
        b.candidate.objectItems - a.candidate.objectItems ||
        a.candidate.path.length - b.candidate.path.length ||
        b.candidate.length - a.candidate.length ||
        a.order - b.order,
    )
    .map((entry) => entry.candidate);

  if (!Array.isArray(root)) arrays.push(candidateAt(root, []));
  return arrays;
}

function describeArray(array: JsonValue[], path: string[]): TableCandidate {
  let objectItems = 0;
  for (const element of array) if (isJsonObject(element)) objectItems++;
  return { path, label: toJsonPath(path), kind: 'array', length: array.length, objectItems };
}

/** Describes the value at a concrete path, or throws if nothing is there. */
export function candidateAt(root: JsonValue, path: string[]): TableCandidate {
  const value = getAt(root, path);
  if (value === undefined) throw new Error(`Nothing found at ${toJsonPath(path)}`);
  if (Array.isArray(value)) return describeArray(value, path);
  return {
    path,
    label: toJsonPath(path),
    kind: isJsonObject(value) ? 'object' : 'value',
    length: 1,
    objectItems: isJsonObject(value) ? 1 : 0,
  };
}

/** The candidate a first-time user most likely wants as their main sheet. */
export function pickDefaultTable(candidates: TableCandidate[]): TableCandidate {
  const withObjects = candidates.find((c) => c.kind === 'array' && c.objectItems > 0);
  if (withObjects) return withObjects;
  const rootObject = candidates.find((c) => c.path.length === 0 && c.kind !== 'array');
  const arrays = candidates.filter((c) => c.kind === 'array' && c.length > 0);
  // A root object with no record arrays is itself the record, unless it only
  // wraps a single list of values ({"ids": [1, 2, 3]}).
  if (rootObject?.kind === 'object') {
    const wrapper = arrays.length === 1 && arrays[0]?.path.length === 1 && candidates.length === 2;
    return wrapper ? (arrays[0] as TableCandidate) : rootObject;
  }
  return arrays[0] ?? rootObject ?? (candidates[0] as TableCandidate);
}

/** The records (rows) a candidate produces. */
export function tableRecords(root: JsonValue, candidate: { path: string[] }): JsonValue[] {
  const value = getAt(root, candidate.path);
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}
