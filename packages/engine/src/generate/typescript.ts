import type { JsonSyntaxError } from '../parse/explain';
import { parseJson } from '../parse/parse';
import type { JsonObject, JsonValue } from '../types';

export interface JsonToTypeScriptOptions {
  /** Name of the top-level type. Default "Root". */
  rootName?: string;
  /** `interface Name { … }` (default) or `type Name = { … };`. */
  declaration?: 'interface' | 'type';
  /** Put `export` before every declaration. Default true. */
  exportTypes?: boolean;
  /** Mark every property `readonly`. Default false. */
  readonly?: boolean;
  /** Spaces per level. Default 2. */
  indent?: 2 | 4;
}

export type JsonToTypeScriptResult = { ok: true; text: string; notes: string[] } | { ok: false; errors: JsonSyntaxError[] };

/** Everything seen at one place in the document, merged over all array items. */
interface Shape {
  string: boolean;
  number: boolean;
  boolean: boolean;
  null: boolean;
  object?: ObjectShape;
  array?: { item?: Shape };
}

interface ObjectShape {
  /** How many objects were merged into this shape. */
  seen: number;
  fields: Map<string, { shape: Shape; count: number }>;
}

interface Declaration {
  name: string;
  body: string[];
  refs: string[];
}

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** Global types a generated name must not hide (`Date` from a "date" key, `Record`…). */
const BUILT_IN = new Set([
  'Array', 'ArrayBuffer', 'BigInt', 'Boolean', 'DataView', 'Date', 'Error', 'Function', 'Iterator', 'JSON', 'Map',
  'Math', 'Number', 'Object', 'Omit', 'Partial', 'Pick', 'Promise', 'Readonly', 'ReadonlyArray', 'Record', 'RegExp',
  'Required', 'Set', 'String', 'Symbol', 'URL', 'WeakMap', 'WeakSet',
]);

/**
 * Writes TypeScript types that describe a JSON document: one interface per kind
 * of object, named after its key ("customer" → Customer, "items" → Item).
 * Arrays of objects are merged, so a field missing from some items is optional
 * and a field with several kinds of value is a union (`string | null`).
 * Objects with the same fields share one declaration.
 */
export function jsonToTypeScript(text: string, options: JsonToTypeScriptOptions = {}): JsonToTypeScriptResult {
  const parsed = parseJson(text, { allowJsonLines: false });
  if (!parsed.ok) return parsed;
  const notes: string[] = [];
  const big = parsed.notes.find((n) => n.code === 'big-integers');
  if (big?.count) {
    notes.push(
      `${big.count} ${big.count === 1 ? 'integer is' : 'integers are'} too large for a JavaScript number: JSON.parse rounds ${big.count === 1 ? 'it' : 'them'}. Parse ${big.count === 1 ? 'it' : 'them'} as text, or use a reviver, if exact values matter.`,
    );
  }
  try {
    const shape = emptyShape();
    addValue(shape, parsed.value);
    const rootName = typeName(options.rootName ?? '', 'Root');
    const writer = new Writer(options, rootName);
    const rootType = writer.typeOf(shape, rootName, '', true);
    const text = writer.render(rootName, rootType);
    return { ok: true, text, notes };
  } catch (error) {
    if (error instanceof RangeError) {
      return {
        ok: false,
        errors: [
          {
            code: 'unexpected-character',
            title: 'Too deeply nested to convert',
            explanation: 'This document is nested more deeply than the browser can convert.',
            offset: 0,
            length: 0,
            line: 1,
            column: 1,
          },
        ],
      };
    }
    throw error;
  }
}

function emptyShape(): Shape {
  return { string: false, number: false, boolean: false, null: false };
}

function addValue(shape: Shape, value: JsonValue): void {
  if (value === null) shape.null = true;
  else if (typeof value === 'string') shape.string = true;
  else if (typeof value === 'number') shape.number = true;
  else if (typeof value === 'boolean') shape.boolean = true;
  else if (Array.isArray(value)) {
    shape.array ??= {};
    for (const item of value) {
      shape.array.item ??= emptyShape();
      addValue(shape.array.item, item);
    }
  } else {
    shape.object ??= { seen: 0, fields: new Map() };
    addObject(shape.object, value);
  }
}

function addObject(obj: ObjectShape, value: JsonObject): void {
  obj.seen++;
  for (const key of Object.keys(value)) {
    let field = obj.fields.get(key);
    if (!field) {
      field = { shape: emptyShape(), count: 0 };
      obj.fields.set(key, field);
    }
    field.count++;
    addValue(field.shape, value[key] as JsonValue);
  }
}

class Writer {
  private readonly unit: string;
  private readonly keyword: 'interface' | 'type';
  private readonly exported: boolean;
  private readonly readonlyProps: boolean;
  /** Declarations by name, in the order they were created. */
  private readonly declarations = new Map<string, Declaration>();
  /** Body text → name, so objects with the same fields share a declaration. */
  private readonly byBody = new Map<string, string>();
  /** Names nested objects can't take: built-in types, and the root's own name. */
  private readonly reserved: Set<string>;

  constructor(options: JsonToTypeScriptOptions, rootName: string) {
    this.reserved = new Set([...BUILT_IN, rootName]);
    this.unit = ' '.repeat(options.indent === 4 ? 4 : 2);
    this.keyword = options.declaration ?? 'interface';
    this.exported = options.exportTypes ?? true;
    this.readonlyProps = options.readonly ?? false;
  }

  /** The type of a shape, declaring the objects in it. `name` is used for an object at this place. */
  typeOf(shape: Shape, name: string, parent: string, root = false): string {
    const parts: string[] = [];
    if (shape.object) parts.push(this.objectType(shape.object, name, parent, root));
    if (shape.array) {
      const item = shape.array.item ? this.typeOf(shape.array.item, root ? `${name}Item` : singular(name), parent) : 'unknown';
      parts.push(`${item.includes(' | ') ? `(${item})` : item}[]`);
    }
    if (shape.string) parts.push('string');
    if (shape.number) parts.push('number');
    if (shape.boolean) parts.push('boolean');
    if (shape.null) parts.push('null');
    return parts.length ? parts.join(' | ') : 'unknown';
  }

  private objectType(obj: ObjectShape, name: string, parent: string, root: boolean): string {
    if (obj.fields.size === 0) return 'Record<string, unknown>';
    const body: string[] = [];
    const refs: string[] = [];
    for (const [key, field] of obj.fields) {
      const type = this.typeOf(field.shape, typeName(key, 'Item'), name);
      for (const ref of type.match(/[A-Za-z_$][\w$]*/g) ?? []) if (this.declarations.has(ref) && !refs.includes(ref)) refs.push(ref);
      const optional = field.count < obj.seen ? '?' : '';
      body.push(`${this.readonlyProps ? 'readonly ' : ''}${IDENTIFIER.test(key) ? key : JSON.stringify(key)}${optional}: ${type};`);
    }
    const signature = body.join('\n');
    const same = this.byBody.get(signature);
    if (same && !root) return same;
    const unique = root ? name : this.uniqueName(name, parent);
    this.declarations.set(unique, { name: unique, body, refs });
    if (!same) this.byBody.set(signature, unique);
    return unique;
  }

  /** `name`, or `ParentName` + `name`, or `name2`, `name3`… if those are taken. */
  private uniqueName(name: string, parent: string): string {
    const free = (n: string) => !this.declarations.has(n) && !this.reserved.has(n);
    if (free(name)) return name;
    const prefixed = `${parent}${name}`;
    if (parent && free(prefixed)) return prefixed;
    for (let i = 2; ; i++) if (free(`${name}${i}`)) return `${name}${i}`;
  }

  /** The root first, then each declaration after the first one that uses it. */
  render(rootName: string, rootType: string): string {
    const order: Declaration[] = [];
    const visited = new Set<string>();
    const visit = (name: string): void => {
      const stack = [name];
      while (stack.length) {
        const next = stack.pop() as string;
        if (visited.has(next)) continue;
        visited.add(next);
        const decl = this.declarations.get(next) as Declaration;
        order.push(decl);
        for (let i = decl.refs.length - 1; i >= 0; i--) stack.push(decl.refs[i] as string);
      }
    };
    const blocks: string[] = [];
    const lead = this.exported ? 'export ' : '';
    if (this.declarations.has(rootType)) visit(rootType);
    else {
      // The root isn't a single object: name its type, then declare what it uses.
      blocks.push(`${lead}type ${rootName} = ${rootType};`);
      for (const ref of rootType.match(/[A-Za-z_$][\w$]*/g) ?? []) if (this.declarations.has(ref)) visit(ref);
    }
    for (const decl of this.declarations.values()) if (!visited.has(decl.name)) visit(decl.name);
    for (const decl of order) blocks.push(this.write(decl, lead));
    return `${blocks.join('\n\n')}\n`;
  }

  private write(decl: Declaration, lead: string): string {
    const lines = decl.body.map((line) => `${this.unit}${line}`).join('\n');
    return this.keyword === 'interface'
      ? `${lead}interface ${decl.name} {\n${lines}\n}`
      : `${lead}type ${decl.name} = {\n${lines}\n};`;
  }
}

/** "first_name", "first-name", "firstName" → "FirstName"; a usable type name, or `fallback`. */
export function typeName(text: string, fallback: string): string {
  const words = text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  let name = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
  if (!name) return fallback;
  if (/^[0-9]/.test(name)) name = `${fallback}${name}`;
  return name;
}

const IRREGULAR: Record<string, string> = { Children: 'Child', People: 'Person', Men: 'Man', Women: 'Woman', Data: 'DataItem' };

/** The name for one item of a list: "Orders" → "Order", "Categories" → "Category", "Info" → "InfoItem". */
export function singular(name: string): string {
  const irregular = Object.keys(IRREGULAR).find((w) => name.endsWith(w));
  if (irregular) return name.slice(0, -irregular.length) + (IRREGULAR[irregular] as string);
  if (/[^aeiou]ies$/.test(name)) return `${name.slice(0, -3)}y`;
  if (/(sses|shes|ches|xes|zes|uses)$/.test(name)) return name.slice(0, -2);
  if (/(ss|us|is)$/.test(name) || !name.endsWith('s') || name.length < 3) return `${name}Item`;
  return name.slice(0, -1);
}
