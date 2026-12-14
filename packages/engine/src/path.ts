import { isJsonObject, type JsonValue } from './types';

/**
 * One step in a path: an object key, an array index, or `null` meaning
 * "every item of this array" (rendered as `[*]`).
 */
export type PathSegment = string | number | null;
export type Path = readonly PathSegment[];

const JS_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const JQ_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** `$.orders[0].customer['first name']` */
export function toJsonPath(path: Path): string {
  let out = '$';
  for (const segment of path) {
    if (segment === null) out += '[*]';
    else if (typeof segment === 'number') out += `[${segment}]`;
    else if (JS_IDENTIFIER.test(segment)) out += `.${segment}`;
    else out += `['${segment.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`;
  }
  return out;
}

/** `data.orders[0].customer["first name"]` (wildcards render as `[i]`). */
export function toJavaScriptPath(path: Path, root = 'data'): string {
  let out = root;
  for (const segment of path) {
    if (segment === null) out += '[i]';
    else if (typeof segment === 'number') out += `[${segment}]`;
    else if (JS_IDENTIFIER.test(segment)) out += `.${segment}`;
    else out += `[${JSON.stringify(segment)}]`;
  }
  return out;
}

/** `data["orders"][0]["customer"]` (wildcards render as `[i]`). */
export function toPythonPath(path: Path, root = 'data'): string {
  let out = root;
  for (const segment of path) {
    if (segment === null) out += '[i]';
    else if (typeof segment === 'number') out += `[${segment}]`;
    else out += `[${JSON.stringify(segment)}]`;
  }
  return out;
}

/** `.orders[0].customer."first name"` (wildcards render as `[]`). */
export function toJqPath(path: Path): string {
  let out = '';
  for (const segment of path) {
    if (segment === null) out += '[]';
    else if (typeof segment === 'number') out += `[${segment}]`;
    else if (JQ_IDENTIFIER.test(segment)) out += `.${segment}`;
    else out += `.${JSON.stringify(segment)}`;
  }
  return out === '' ? '.' : out;
}

/**
 * Read the value at a concrete path. Only own properties are followed, so a
 * key such as "constructor" or "__proto__" never reaches the prototype chain.
 */
export function getAt(root: JsonValue | undefined, path: Path): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const segment of path) {
    if (current === undefined || segment === null) return undefined;
    if (typeof segment === 'number') {
      if (!Array.isArray(current)) return undefined;
      current = current[segment];
    } else {
      if (!isJsonObject(current) || !Object.hasOwn(current, segment)) return undefined;
      current = current[segment];
    }
  }
  return current;
}

export function samePath(a: Path, b: Path): boolean {
  return a.length === b.length && a.every((segment, i) => segment === b[i]);
}
