import { parseIsoDate } from '../values/dates';
import type { JsonObject, JsonValue } from '../types';

export interface SchemaGenOptions {
  /** $schema dialect. Default "2020-12". */
  draft?: '2020-12' | '2019-09' | '07';
  /** Mark a property required when it is present in every object seen ("present", default) or never ("none"). */
  required?: 'present' | 'none';
  /** Forbid properties not seen in the samples. Default false. */
  additionalProperties?: boolean;
  /** Add "format" (date, date-time, email, uri, uuid, ipv4) when every sample string matches. Default true. */
  formats?: boolean;
  /** Add "enum" for strings with few distinct values repeated across many samples. Default false. */
  enums?: boolean;
  /** Add one example per primitive property. Default false. */
  examples?: boolean;
  /**
   * A root array is described as an array (default), or, when "items", its
   * items are treated as separate samples of one record.
   */
  rootArray?: 'array' | 'items';
  title?: string;
}

const DRAFT_URL: Record<NonNullable<SchemaGenOptions['draft']>, string> = {
  '2020-12': 'https://json-schema.org/draft/2020-12/schema',
  '2019-09': 'https://json-schema.org/draft/2019-09/schema',
  '07': 'http://json-schema.org/draft-07/schema#',
};

type TypeName = 'string' | 'integer' | 'number' | 'boolean' | 'null' | 'object' | 'array';

interface Shape {
  types: Set<TypeName>;
  /** Objects seen at this position, and how often each property appeared. */
  objects: number;
  props: Map<string, Shape>;
  propCount: Map<string, number>;
  items: Shape | null;
  minItems: number;
  maxItems: number;
  strings: number;
  formats: Set<string> | null;
  values: Map<string, number> | null;
  example: JsonValue | undefined;
}

const FORMATS: [string, (s: string) => boolean][] = [
  ['date-time', (s) => s.length > 10 && parseIsoDate(s)?.hasTime === true && /[T ]/.test(s)],
  ['date', (s) => s.length === 10 && parseIsoDate(s) !== null],
  ['email', (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)],
  ['uri', (s) => /^[a-z][a-z0-9+.-]*:\/\/[^\s]+$/i.test(s)],
  ['uuid', (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)],
  ['ipv4', (s) => /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(s)],
];
const ENUM_MAX = 10;

function shape(): Shape {
  return { types: new Set(), objects: 0, props: new Map(), propCount: new Map(), items: null, minItems: Infinity, maxItems: 0, strings: 0, formats: null, values: new Map(), example: undefined };
}

function add(s: Shape, v: JsonValue): void {
  if (v === null) s.types.add('null');
  else if (typeof v === 'boolean') s.types.add('boolean');
  else if (typeof v === 'number') s.types.add(Number.isInteger(v) ? 'integer' : 'number');
  else if (typeof v === 'string') {
    s.types.add('string');
    s.strings++;
    const fits = FORMATS.filter(([, test]) => test(v)).map(([f]) => f);
    s.formats = s.formats === null ? new Set(fits) : new Set([...s.formats].filter((f) => fits.includes(f)));
    if (s.values) {
      s.values.set(v, (s.values.get(v) ?? 0) + 1);
      if (s.values.size > ENUM_MAX) s.values = null;
    }
  } else if (Array.isArray(v)) {
    s.types.add('array');
    s.minItems = Math.min(s.minItems, v.length);
    s.maxItems = Math.max(s.maxItems, v.length);
    for (const item of v) add((s.items ??= shape()), item);
  } else {
    s.types.add('object');
    s.objects++;
    for (const [k, child] of Object.entries(v)) {
      let p = s.props.get(k);
      if (!p) s.props.set(k, (p = shape()));
      s.propCount.set(k, (s.propCount.get(k) ?? 0) + 1);
      add(p, child);
    }
  }
  if (s.example === undefined && v !== null && typeof v !== 'object') s.example = v;
}

function emit(s: Shape, o: Required<Pick<SchemaGenOptions, 'required' | 'additionalProperties' | 'formats' | 'enums' | 'examples'>>): JsonObject {
  const out: JsonObject = {};
  const types = [...s.types];
  // An integer column with some decimals is a number column.
  if (types.includes('integer') && types.includes('number')) types.splice(types.indexOf('integer'), 1);
  if (types.length === 1) out['type'] = types[0]!;
  else if (types.length > 1) out['type'] = types;
  if (s.types.has('string')) {
    if (o.formats && s.formats && s.formats.size > 0) out['format'] = [...s.formats][0]!;
    else if (o.enums && s.values && s.values.size > 0 && s.strings >= s.values.size * 2 && s.strings >= 4) out['enum'] = [...s.values.keys()].sort();
  }
  if (s.types.has('object')) {
    const props: JsonObject = {};
    for (const [k, p] of s.props) props[k] = emit(p, o);
    out['properties'] = props;
    if (o.required === 'present') {
      const req = [...s.propCount].filter(([, n]) => n === s.objects).map(([k]) => k);
      if (req.length) out['required'] = req;
    }
    if (o.additionalProperties) out['additionalProperties'] = false;
  }
  if (s.types.has('array')) {
    if (s.items) out['items'] = emit(s.items, o);
    if (s.minItems > 0 && s.minItems !== Infinity) out['minItems'] = s.minItems;
  }
  if (o.examples && s.example !== undefined) out['examples'] = [s.example];
  return out;
}

/** Infers a JSON Schema that every sample satisfies. */
export function generateJsonSchema(value: JsonValue, options: SchemaGenOptions = {}): JsonObject {
  const root = shape();
  if (options.rootArray === 'items' && Array.isArray(value)) for (const item of value) add(root, item);
  else add(root, value);
  const body = emit(root, {
    required: options.required ?? 'present',
    additionalProperties: options.additionalProperties ?? false,
    formats: options.formats ?? true,
    enums: options.enums ?? false,
    examples: options.examples ?? false,
  });
  return {
    $schema: DRAFT_URL[options.draft ?? '2020-12'],
    ...(options.title ? { title: options.title } : {}),
    ...body,
  };
}

