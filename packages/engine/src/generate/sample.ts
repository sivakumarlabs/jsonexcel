import { isJsonObject, type JsonObject, type JsonValue } from '../types';

export interface SampleOptions {
  /** Read the input as a JSON Schema, as an example record to imitate, or decide ("auto", default). */
  mode?: 'auto' | 'schema' | 'template';
  /** Records to make. Default 10, at most 10,000. */
  count?: number;
  /** Same seed, same data. Default 1. */
  seed?: number;
}

export type SampleResult = { ok: true; value: JsonValue[]; mode: 'schema' | 'template'; notes: string[] } | { ok: false; message: string };

export const SAMPLE_MAX = 10_000;

const FIRST = ['Ana', 'Ben', 'Chloé', 'Daniel', 'Elif', 'Farah', 'Gabriel', 'Hana', 'Ivan', 'Jia', 'Kofi', 'Lena', 'Mateo', 'Nadia', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sven', 'Tomás', 'Uma', 'Victor', 'Wen', 'Yara', 'Zane'];
const LAST = ['Okafor', 'Silva', 'Novak', 'Haddad', 'Kim', 'Müller', 'Rossi', 'Tanaka', 'Garcia', 'Iyer', 'Kowalski', 'Nguyen', 'Larsen', 'Mensah', 'Dubois', 'Costa', 'Ahmed', 'Petrov', 'Brennan', 'Sato'];
const CITIES = ['Lisbon', 'Nairobi', 'Toronto', 'Pune', 'Kraków', 'Osaka', 'Bogotá', 'Lyon', 'Austin', 'Melbourne', 'Accra', 'Seoul', 'Dublin', 'Porto', 'Chennai'];
const COUNTRIES = ['Portugal', 'Kenya', 'Canada', 'India', 'Poland', 'Japan', 'Colombia', 'France', 'United States', 'Australia', 'Ghana', 'South Korea', 'Ireland'];
const COMPANIES = ['Northwind', 'Bluefin Labs', 'Acme Freight', 'Cedar & Co', 'Lumen Health', 'Orbit Retail', 'Harbor Analytics', 'Kite Studio'];
const STATUSES = ['active', 'pending', 'shipped', 'cancelled', 'paid'];
const WORDS = ['quick', 'steady', 'bright', 'quiet', 'fresh', 'solid', 'clear', 'simple', 'modern', 'classic', 'compact', 'sturdy'];
const NOUNS = ['notebook', 'lamp', 'backpack', 'kettle', 'monitor', 'chair', 'bottle', 'jacket', 'speaker', 'blanket', 'planner', 'charger'];
const DOMAINS = ['example.com', 'example.org', 'example.net'];

/** mulberry32: small, fast, seedable. */
function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Gen {
  private readonly r: () => number;
  /** Counters per key, so ids go 1, 2, 3… */
  private readonly seq = new Map<string, number>();

  constructor(seed: number) {
    this.r = rng(seed);
  }

  int(min: number, max: number): number {
    return Math.floor(this.r() * (max - min + 1)) + min;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.r() * list.length)]!;
  }
  chance(p: number): boolean {
    return this.r() < p;
  }
  next(key: string, start = 1): number {
    const n = this.seq.get(key) ?? start;
    this.seq.set(key, n + 1);
    return n;
  }
  date(withTime: boolean): string {
    const start = Date.UTC(2024, 0, 1);
    const ms = start + Math.floor(this.r() * 730) * 86_400_000 + (withTime ? this.int(0, 86_399) * 1000 : 0);
    const iso = new Date(ms).toISOString();
    return withTime ? `${iso.slice(0, 19)}Z` : iso.slice(0, 10);
  }
  uuid(): string {
    const h = () => this.int(0, 15).toString(16);
    const s = (n: number) => Array.from({ length: n }, h).join('');
    return `${s(8)}-${s(4)}-4${s(3)}-${this.pick(['8', '9', 'a', 'b'])}${s(3)}-${s(12)}`;
  }

  /** A plausible string for a property name. */
  stringFor(key: string, format?: string): string {
    const k = key.toLowerCase();
    if (format === 'date' || /(^|_)date$|dob|birthday/.test(k)) return this.date(false);
    if (format === 'date-time' || /(at|time|timestamp)$/.test(k)) return this.date(true);
    if (format === 'email' || k.includes('email')) return `${this.pick(FIRST).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}.${this.pick(LAST).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@${this.pick(DOMAINS)}`;
    if (format === 'uuid' || k === 'uuid' || k === 'guid') return this.uuid();
    if (format === 'uri' || /url|link|website|href/.test(k)) return `https://${this.pick(DOMAINS)}/${this.pick(NOUNS)}/${this.int(1, 999)}`;
    if (format === 'ipv4' || k === 'ip') return `192.0.2.${this.int(1, 254)}`;
    if (/first.?name|given/.test(k)) return this.pick(FIRST);
    if (/last.?name|surname|family/.test(k)) return this.pick(LAST);
    if (/name$|customer|author|user|owner|contact/.test(k) && !/company|product|file|city|country/.test(k)) return `${this.pick(FIRST)} ${this.pick(LAST)}`;
    if (k.includes('city')) return this.pick(CITIES);
    if (k.includes('country')) return this.pick(COUNTRIES);
    if (/company|organi[sz]ation|vendor|supplier/.test(k)) return this.pick(COMPANIES);
    if (/phone|mobile|tel/.test(k)) return `+1-555-${String(this.int(100, 999))}-${String(this.int(1000, 9999))}`;
    if (/status|state/.test(k)) return this.pick(STATUSES);
    if (/sku|code/.test(k)) return `${this.pick(['A', 'B', 'K', 'M', 'T'])}${this.int(100, 999)}-${this.pick(['RED', 'BLU', 'GRN', 'BLK'])}`;
    if (/(^|_)id$|Id$/.test(key)) return `${key.replace(/_?id$/i, '').slice(0, 3).toUpperCase() || 'ID'}-${1000 + this.next(key)}`;
    if (/currency/.test(k)) return this.pick(['USD', 'EUR', 'INR', 'GBP', 'JPY']);
    if (/description|comment|note|text|message|summary/.test(k)) return `A ${this.pick(WORDS)} ${this.pick(NOUNS)} for everyday use.`;
    if (/title|product|item|label/.test(k)) return `${this.pick(WORDS)[0]!.toUpperCase()}${this.pick(WORDS).slice(1)} ${this.pick(NOUNS)}`;
    if (/zip|postal/.test(k)) return String(this.int(10000, 99999));
    if (/street|address/.test(k)) return `${this.int(1, 220)} ${this.pick(['Harbor', 'Cedar', 'Maple', 'Station', 'Market'])} ${this.pick(['St', 'Ave', 'Rd'])}`;
    if (/color|colour/.test(k)) return this.pick(['red', 'blue', 'green', 'black', 'white']);
    if (/tag|category|type|kind/.test(k)) return this.pick(['basic', 'premium', 'new', 'sale', 'gift']);
    return `${this.pick(WORDS)}-${this.pick(NOUNS)}`;
  }

  numberFor(key: string, integer: boolean, min?: number, max?: number): number {
    const k = key.toLowerCase();
    if (/(^|_)id$|Id$/.test(key) && integer && min === undefined) return this.next(key);
    let lo = min ?? (/(qty|quantity|count|stock)/.test(k) ? 1 : /age/.test(k) ? 18 : /year/.test(k) ? 2015 : /rating|score/.test(k) ? 1 : 0);
    let hi = max ?? (/(qty|quantity|count)/.test(k) ? 10 : /age/.test(k) ? 80 : /year/.test(k) ? 2026 : /rating|score/.test(k) ? 5 : /percent|pct/.test(k) ? 100 : /price|amount|total|cost|salary|balance/.test(k) ? 500 : 1000);
    if (hi < lo) [lo, hi] = [hi, lo];
    if (integer) return this.int(Math.ceil(lo), Math.floor(hi));
    return Math.round((lo + this.r() * (hi - lo)) * 100) / 100;
  }
}

// ---- from a JSON Schema ----

type Schema = JsonObject | boolean;

function resolveRef(ref: string, root: JsonObject): Schema | null {
  if (!ref.startsWith('#')) return null;
  let cur: JsonValue = root;
  for (const enc of ref.slice(1).split('/').filter(Boolean)) {
    const part = decodeURIComponent(enc).replace(/~1/g, '/').replace(/~0/g, '~');
    if (!isJsonObject(cur)) return null;
    cur = cur[part] as JsonValue;
  }
  return isJsonObject(cur) || typeof cur === 'boolean' ? (cur as Schema) : null;
}

function fromSchema(schema: Schema, root: JsonObject, g: Gen, key: string, depth: number, notes: Set<string>): JsonValue {
  if (schema === false) return null;
  if (schema === true || !isJsonObject(schema)) return g.stringFor(key);
  if (depth > 12) return null;
  const s = schema;
  if (typeof s['$ref'] === 'string') {
    const target = resolveRef(s['$ref'], root);
    if (!target) {
      notes.add(`References outside this schema (${s['$ref']}) are not fetched; a placeholder value was used.`);
      return null;
    }
    return fromSchema(target, root, g, key, depth + 1, notes);
  }
  if ('const' in s) return s['const']!;
  if (Array.isArray(s['enum']) && s['enum'].length) return g.pick(s['enum']);
  if (Array.isArray(s['examples']) && s['examples'].length && g.chance(0.5)) return g.pick(s['examples']);
  for (const k of ['oneOf', 'anyOf'] as const) {
    const list = s[k];
    if (Array.isArray(list) && list.length) return fromSchema(g.pick(list) as Schema, root, g, key, depth + 1, notes);
  }
  if (Array.isArray(s['allOf'])) {
    const merged: JsonObject = { ...s };
    delete merged['allOf'];
    for (const part of s['allOf']) {
      const p = isJsonObject(part) && typeof part['$ref'] === 'string' ? resolveRef(part['$ref'], root) : part;
      if (!isJsonObject(p)) continue;
      for (const [k, v] of Object.entries(p)) {
        if (k === 'properties' && isJsonObject(v)) merged['properties'] = { ...(isJsonObject(merged['properties']) ? merged['properties'] : {}), ...v };
        else if (k === 'required' && Array.isArray(v)) merged['required'] = [...(Array.isArray(merged['required']) ? merged['required'] : []), ...v];
        else if (!(k in merged)) merged[k] = v;
      }
    }
    return fromSchema(merged, root, g, key, depth + 1, notes);
  }
  let type = s['type'];
  if (Array.isArray(type)) {
    const nonNull = type.filter((t) => t !== 'null');
    type = nonNull.length && !g.chance(0.1) ? g.pick(nonNull) : 'null';
  }
  if (type === undefined) type = isJsonObject(s['properties']) ? 'object' : s['items'] ? 'array' : 'string';
  const num = (k: string) => (typeof s[k] === 'number' ? (s[k] as number) : undefined);
  switch (type) {
    case 'null':
      return null;
    case 'boolean':
      return g.chance(0.5);
    case 'integer':
    case 'number': {
      const min = num('minimum') ?? (num('exclusiveMinimum') !== undefined ? num('exclusiveMinimum')! + (type === 'integer' ? 1 : 0.01) : undefined);
      const max = num('maximum') ?? (num('exclusiveMaximum') !== undefined ? num('exclusiveMaximum')! - (type === 'integer' ? 1 : 0.01) : undefined);
      let n = g.numberFor(key, type === 'integer', min, max);
      const step = num('multipleOf');
      if (step) n = Math.round(n / step) * step;
      return n;
    }
    case 'string': {
      let str = g.stringFor(key, typeof s['format'] === 'string' ? s['format'] : undefined);
      const minLen = num('minLength');
      const maxLen = num('maxLength');
      if (minLen !== undefined && str.length < minLen) str = str.padEnd(minLen, 'x');
      if (maxLen !== undefined && str.length > maxLen) str = str.slice(0, maxLen);
      if (typeof s['pattern'] === 'string') notes.add('Patterns ("pattern") are not used to generate text; check those fields.');
      return str;
    }
    case 'array': {
      const lo = num('minItems') ?? 1;
      const hi = Math.max(lo, num('maxItems') ?? Math.max(lo, 3));
      const n = g.int(lo, Math.min(hi, lo + 4));
      const items = s['items'];
      const prefix = Array.isArray(s['prefixItems']) ? s['prefixItems'] : Array.isArray(items) ? items : [];
      const out: JsonValue[] = [];
      for (let i = 0; i < n; i++) {
        const itemSchema = (prefix[i] ?? (isJsonObject(items) || typeof items === 'boolean' ? items : true)) as Schema;
        out.push(fromSchema(itemSchema, root, g, singular(key), depth + 1, notes));
      }
      if (s['uniqueItems'] === true) return [...new Map(out.map((v) => [JSON.stringify(v), v])).values()];
      return out;
    }
    default: {
      const obj: JsonObject = {};
      const props = isJsonObject(s['properties']) ? s['properties'] : {};
      const required = new Set(Array.isArray(s['required']) ? s['required'].filter((r): r is string => typeof r === 'string') : []);
      for (const [k, p] of Object.entries(props)) {
        if (!required.has(k) && required.size > 0 && g.chance(0.2)) continue;
        obj[k] = fromSchema(p as Schema, root, g, k, depth + 1, notes);
      }
      for (const r of required) if (!(r in obj)) obj[r] = g.stringFor(r);
      return obj;
    }
  }
}

function singular(key: string): string {
  return key.endsWith('ies') ? `${key.slice(0, -3)}y` : key.endsWith('s') ? key.slice(0, -1) : key;
}

// ---- from an example ----

function fromTemplate(t: JsonValue, g: Gen, key: string): JsonValue {
  if (t === null) return null;
  if (typeof t === 'boolean') return g.chance(0.5);
  if (typeof t === 'number') {
    const integer = Number.isInteger(t);
    if (/(^|_)id$|Id$/.test(key) && integer) return g.next(key, t);
    const mag = Math.max(1, Math.abs(t));
    return g.numberFor(key, integer, t >= 0 ? 0 : -mag * 2, mag * 2);
  }
  if (typeof t === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return g.date(false);
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(t)) return g.date(true);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return g.stringFor('email');
    if (/^https?:\/\//.test(t)) return g.stringFor('url');
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(t)) return g.uuid();
    return g.stringFor(key);
  }
  if (Array.isArray(t)) {
    if (t.length === 0) return [];
    const n = g.int(1, Math.max(3, t.length));
    return Array.from({ length: n }, (_, i) => fromTemplate(t[i % t.length]!, g, singular(key)));
  }
  const out: JsonObject = {};
  for (const [k, v] of Object.entries(t)) out[k] = fromTemplate(v, g, k);
  return out;
}

function looksLikeSchema(v: JsonValue): v is JsonObject {
  if (!isJsonObject(v)) return false;
  if (typeof v['$schema'] === 'string') return true;
  return (typeof v['type'] === 'string' && ['object', 'array', 'string', 'number', 'integer', 'boolean'].includes(v['type'])) && (isJsonObject(v['properties']) || v['items'] !== undefined || v['type'] !== 'object');
}

/** Makes sample records from a JSON Schema or by imitating an example. */
export function generateSamples(input: JsonValue, options: SampleOptions = {}): SampleResult {
  const count = Math.max(1, Math.min(Math.floor(options.count ?? 10), SAMPLE_MAX));
  const g = new Gen(options.seed ?? 1);
  const notes = new Set<string>();
  const asSchema = options.mode === 'schema' || (options.mode !== 'template' && looksLikeSchema(input));
  if (asSchema) {
    if (!isJsonObject(input) && typeof input !== 'boolean') return { ok: false, message: 'A JSON Schema must be an object.' };
    const root = isJsonObject(input) ? input : {};
    // A schema for an array of records: make `count` records of its item type.
    const recordSchema = isJsonObject(input) && input['type'] === 'array' && isJsonObject(input['items']) ? input['items'] : input;
    const value = Array.from({ length: count }, () => fromSchema(recordSchema as Schema, root, g, 'item', 0, notes));
    return { ok: true, value, mode: 'schema', notes: [...notes] };
  }
  // An array of examples: imitate its first item.
  const template = Array.isArray(input) && input.length > 0 ? input[0]! : input;
  const value = Array.from({ length: count }, () => fromTemplate(template, g, 'item'));
  return { ok: true, value, mode: 'template', notes: [...notes] };
}
