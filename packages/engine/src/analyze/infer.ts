import { nonNullCount, type SchemaNode } from './schema';

/** What the values at one location look like, decided by majority. */
export type ValueType =
  | 'empty'
  | 'text'
  | 'integer'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'object'
  | 'array'
  | 'mixed';

export function inferValueType(node: SchemaNode): ValueType {
  const nonNull = nonNullCount(node);
  if (nonNull === 0) return 'empty';
  const { kinds } = node;
  if (kinds.object === nonNull) return 'object';
  if (kinds.array === nonNull) return 'array';
  if (kinds.object > 0 || kinds.array > 0) return 'mixed';

  if (kinds.number * 2 > nonNull) return node.integers === kinds.number ? 'integer' : 'number';
  if (kinds.boolean * 2 > nonNull) return 'boolean';
  if (kinds.string * 2 > nonNull) {
    const nonEmpty = kinds.string - node.strings.empty;
    const dates = node.strings.date + node.strings.datetime;
    if (dates > 0 && dates * 2 > nonEmpty) return node.strings.datetime > 0 ? 'datetime' : 'date';
    return 'text';
  }
  return 'mixed';
}

/** Human-readable description of the kinds found, e.g. "118 numbers and 2 strings". */
export function describeKinds(node: SchemaNode): string {
  const parts: string[] = [];
  const add = (count: number, one: string, many: string) => {
    if (count > 0) parts.push(`${count.toLocaleString('en-US')} ${count === 1 ? one : many}`);
  };
  add(node.kinds.string, 'string', 'strings');
  add(node.kinds.number, 'number', 'numbers');
  add(node.kinds.boolean, 'boolean', 'booleans');
  add(node.kinds.object, 'object', 'objects');
  add(node.kinds.array, 'array', 'arrays');
  add(node.kinds.null, 'null', 'nulls');
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
