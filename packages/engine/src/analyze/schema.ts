import { classifyString } from '../values/dates';
import { isJsonObject, kindOf, type JsonKind, type JsonPrimitive, type JsonValue } from '../types';

/**
 * Aggregated observations for one location in the data, across every record.
 * Built in a single pass and reused by analysis, column planning and preview.
 */
export interface SchemaNode {
  /** Times a value (including null) appeared here. */
  count: number;
  kinds: Record<JsonKind, number>;
  /** Object properties in first-seen order. */
  properties: Map<string, SchemaNode>;
  /** Combined schema of every element, when arrays appear here. */
  items?: SchemaNode;
  arrays: { empty: number; maxLength: number; totalLength: number };
  emptyObjects: number;
  strings: { empty: number; date: number; datetime: number; numeric: number };
  integers: number;
  /** Up to three distinct non-null primitive examples. */
  samples: JsonPrimitive[];
  /** Uniqueness of id-like keys, used to link child sheets to their parent rows. */
  unique?: UniqueTracker;
  /** Distinct property sets of objects seen here (record "shapes"). */
  shapes: Map<string, number>;
  shapesOverflow: number;
}

export interface UniqueTracker {
  seen: Set<string | number> | null;
  duplicate: boolean;
}

const MAX_SAMPLES = 3;
const MAX_SHAPES = 200;
const MAX_UNIQUE_TRACKED = 2_000_000;
const ID_LIKE = /^(?:id|_id|uuid|guid|key|code|sku|slug)$|(?:Id|ID|_id|-id|Key|_key)$/;

export function isIdLikeKey(key: string): boolean {
  return ID_LIKE.test(key);
}

export function createSchemaNode(): SchemaNode {
  return {
    count: 0,
    kinds: { string: 0, number: 0, boolean: 0, null: 0, object: 0, array: 0 },
    properties: new Map(),
    arrays: { empty: 0, maxLength: 0, totalLength: 0 },
    emptyObjects: 0,
    strings: { empty: 0, date: 0, datetime: 0, numeric: 0 },
    integers: 0,
    samples: [],
    shapes: new Map(),
    shapesOverflow: 0,
  };
}

/** Builds the schema of a list of records (the rows of a table). */
export function inferSchema(records: Iterable<JsonValue>): SchemaNode {
  const root = createSchemaNode();
  for (const record of records) observe(root, record);
  return root;
}

function observe(node: SchemaNode, value: JsonValue): void {
  node.count++;
  const kind = kindOf(value);
  node.kinds[kind]++;

  switch (kind) {
    case 'object': {
      const object = value as Record<string, JsonValue>;
      const keys = Object.keys(object);
      if (keys.length === 0) node.emptyObjects++;
      recordShape(node, keys);
      for (const key of keys) {
        let child = node.properties.get(key);
        if (!child) {
          child = createSchemaNode();
          if (isIdLikeKey(key)) child.unique = { seen: new Set(), duplicate: false };
          node.properties.set(key, child);
        }
        const childValue = object[key] as JsonValue;
        observe(child, childValue);
        if (child.unique) trackUnique(child.unique, childValue);
      }
      break;
    }
    case 'array': {
      const array = value as JsonValue[];
      if (array.length === 0) node.arrays.empty++;
      node.arrays.maxLength = Math.max(node.arrays.maxLength, array.length);
      node.arrays.totalLength += array.length;
      node.items ??= createSchemaNode();
      for (const element of array) observe(node.items, element);
      break;
    }
    case 'string': {
      const format = classifyString(value as string);
      if (format !== 'text') node.strings[format]++;
      addSample(node, value as string);
      break;
    }
    case 'number':
      if (Number.isInteger(value)) node.integers++;
      addSample(node, value as number);
      break;
    case 'boolean':
      addSample(node, value as boolean);
      break;
    default:
      break;
  }
}

function addSample(node: SchemaNode, value: JsonPrimitive): void {
  if (node.samples.length < MAX_SAMPLES && !node.samples.includes(value)) node.samples.push(value);
}

function recordShape(node: SchemaNode, keys: string[]): void {
  const signature = keys.length < 2 ? keys.join('\u0000') : [...keys].sort().join('\u0000');
  const existing = node.shapes.get(signature);
  if (existing !== undefined) node.shapes.set(signature, existing + 1);
  else if (node.shapes.size < MAX_SHAPES) node.shapes.set(signature, 1);
  else node.shapesOverflow++;
}

function trackUnique(tracker: UniqueTracker, value: JsonValue): void {
  if (tracker.duplicate || tracker.seen === null) return;
  if (typeof value !== 'string' && typeof value !== 'number') {
    tracker.duplicate = true;
    tracker.seen = null;
    return;
  }
  if (tracker.seen.has(value) || tracker.seen.size >= MAX_UNIQUE_TRACKED) {
    tracker.duplicate = true;
    tracker.seen = null;
    return;
  }
  tracker.seen.add(value);
}

/** True when every record has a non-null, distinct string or number here. */
export function isUniqueKey(node: SchemaNode, recordCount: number): boolean {
  return (
    node.unique !== undefined &&
    !node.unique.duplicate &&
    node.count === recordCount &&
    node.kinds.null === 0 &&
    node.kinds.string + node.kinds.number === node.count
  );
}

/** Frees memory held for uniqueness checks once planning is done. */
export function releaseUniqueTracking(node: SchemaNode): void {
  if (node.unique) node.unique.seen = null;
  for (const child of node.properties.values()) releaseUniqueTracking(child);
  if (node.items) releaseUniqueTracking(node.items);
}

export function nonNullCount(node: SchemaNode): number {
  return node.count - node.kinds.null;
}

export type ItemKind = 'objects' | 'primitives' | 'arrays' | 'mixed' | 'empty';

/** What the elements of the arrays at this location are made of. */
export function arrayItemKind(node: SchemaNode): ItemKind {
  const items = node.items;
  if (!items || nonNullCount(items) === 0) return 'empty';
  const nonNull = nonNullCount(items);
  if (items.kinds.object === nonNull) return 'objects';
  if (items.kinds.array === nonNull) return 'arrays';
  if (items.kinds.object === 0 && items.kinds.array === 0) return 'primitives';
  return 'mixed';
}

export function isObjectRecord(value: JsonValue | undefined): value is Record<string, JsonValue> {
  return isJsonObject(value);
}
