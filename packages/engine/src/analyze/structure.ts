import { kindOf, type JsonKind, type JsonValue } from '../types';

export interface StructureSummary {
  rootKind: JsonKind;
  /** Deepest path length; `$.a.b` has depth 2. */
  maxDepth: number;
  objects: number;
  arrays: number;
  /** Total number of object properties (keys) in the document. */
  properties: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
  emptyObjects: number;
  emptyArrays: number;
}

/** Counts everything in the document. Iterative, so deep nesting can't overflow the stack. */
export function summarizeStructure(root: JsonValue): StructureSummary {
  const summary: StructureSummary = {
    rootKind: kindOf(root),
    maxDepth: 0,
    objects: 0,
    arrays: 0,
    properties: 0,
    strings: 0,
    numbers: 0,
    booleans: 0,
    nulls: 0,
    emptyObjects: 0,
    emptyArrays: 0,
  };
  const values: JsonValue[] = [root];
  const depths: number[] = [0];

  while (values.length > 0) {
    const value = values.pop() as JsonValue;
    const depth = depths.pop() as number;
    if (depth > summary.maxDepth) summary.maxDepth = depth;

    if (value === null) summary.nulls++;
    else if (Array.isArray(value)) {
      summary.arrays++;
      if (value.length === 0) summary.emptyArrays++;
      for (const element of value) {
        values.push(element);
        depths.push(depth + 1);
      }
    } else if (typeof value === 'object') {
      summary.objects++;
      const keys = Object.keys(value);
      summary.properties += keys.length;
      if (keys.length === 0) summary.emptyObjects++;
      for (const key of keys) {
        values.push(value[key] as JsonValue);
        depths.push(depth + 1);
      }
    } else if (typeof value === 'string') summary.strings++;
    else if (typeof value === 'number') summary.numbers++;
    else summary.booleans++;
  }
  return summary;
}
