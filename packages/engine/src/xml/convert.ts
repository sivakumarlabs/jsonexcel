import type { JsonSyntaxError } from '../parse/explain';
import { parseJson } from '../parse/parse';
import { isJsonObject, type JsonObject, type JsonValue } from '../types';
import { serializeXml } from './format';
import { parseXml, type XmlDocument, type XmlElement, type XmlNode, type XmlParseNote, type XmlSyntaxError } from './parse';

export interface XmlToJsonOptions {
  /** Prefix for attribute keys. Default "@". */
  attributePrefix?: string;
  /** Key for an element's text when it also has attributes or children. Default "#text". */
  textKey?: string;
  /**
   * When an element name repeats under a parent anywhere in the document,
   * make it an array everywhere ("auto", default), so every record has the
   * same shape; or make every element an array ("always").
   */
  arrays?: 'auto' | 'always';
  /** Turn text like 42, 3.5, true and false into numbers and booleans. Leading zeros are kept as text. Default true. */
  inferTypes?: boolean;
  /** Drop namespace prefixes from names ("soap:Body" → "Body"). Default false. */
  stripPrefixes?: boolean;
  /** Leave out xmlns and xmlns:* attributes. Default true. */
  dropNamespaceDeclarations?: boolean;
  /** Wrap the result in an object named after the root element. Default true. */
  includeRoot?: boolean;
}

export type XmlToJsonResult =
  | { ok: true; value: JsonValue; notes: XmlParseNote[] }
  | { ok: false; errors: XmlSyntaxError[] };

const CANONICAL_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/** Converts XML text to a JSON value. */
export function xmlToJson(text: string, options: XmlToJsonOptions = {}): XmlToJsonResult {
  const parsed = parseXml(text);
  if (!parsed.ok) return parsed;
  return { ok: true, value: xmlDocumentToJson(parsed.document, options), notes: parsed.notes };
}

export function xmlDocumentToJson(doc: XmlDocument, options: XmlToJsonOptions = {}): JsonValue {
  const o = {
    attributePrefix: options.attributePrefix ?? '@',
    textKey: options.textKey ?? '#text',
    arrays: options.arrays ?? 'auto',
    inferTypes: options.inferTypes ?? true,
    stripPrefixes: options.stripPrefixes ?? false,
    dropNs: options.dropNamespaceDeclarations ?? true,
  };
  const name = (n: string) => (o.stripPrefixes ? n.slice(n.indexOf(':') + 1) : n);
  const repeated = o.arrays === 'auto' ? findRepeated(doc.root, name) : null;

  const scalar = (s: string): JsonValue => {
    if (!o.inferTypes) return s;
    if (s === 'true') return true;
    if (s === 'false') return false;
    // Keep the text when a number couldn't hold every digit (long IDs, card numbers).
    if (CANONICAL_NUMBER.test(s) && s.replace(/^-|\.|[eE].*$/g, '').length <= 15) {
      const n = Number(s);
      if (Number.isFinite(n)) return n;
    }
    return s;
  };

  // Converted bottom-up with an explicit stack, so deep documents can't overflow.
  const results = new Map<XmlElement, JsonValue>();
  const order: XmlElement[] = [];
  const stack: XmlElement[] = [doc.root];
  while (stack.length) {
    const el = stack.pop()!;
    order.push(el);
    for (const c of el.children) if (c.type === 'element') stack.push(c);
  }
  for (let i = order.length - 1; i >= 0; i--) {
    const el = order[i]!;
    const obj: JsonObject = {};
    let hasKeys = false;
    for (const a of el.attributes) {
      if (o.dropNs && (a.name === 'xmlns' || a.name.startsWith('xmlns:'))) continue;
      obj[o.attributePrefix + name(a.name)] = scalar(a.value);
      hasKeys = true;
    }
    let textValue = '';
    const childGroups = new Map<string, JsonValue[]>();
    for (const c of el.children) {
      if (c.type === 'text' || c.type === 'cdata') textValue += c.value;
      else if (c.type === 'element') {
        const key = name(c.name);
        const list = childGroups.get(key);
        const value = results.get(c)!;
        if (list) list.push(value);
        else childGroups.set(key, [value]);
      }
    }
    for (const [key, values] of childGroups) {
      const asArray = o.arrays === 'always' || values.length > 1 || repeated!.has(`${name(el.name)}>${key}`);
      // A text key colliding with a child name is rare; the child wins and the text gets the text key.
      obj[key] = asArray ? values : values[0]!;
      hasKeys = true;
    }
    const trimmed = textValue.trim();
    let result: JsonValue;
    if (!hasKeys) result = trimmed === '' ? '' : scalar(trimmed);
    else {
      if (trimmed !== '') obj[o.textKey] = scalar(trimmed);
      result = obj;
    }
    results.set(el, result);
  }
  const root = results.get(doc.root)!;
  if (options.includeRoot === false) return root;
  const rootName = name(doc.root.name);
  return { [rootName]: o.arrays === 'always' ? [root] : root };
}

/** Parent>child name pairs where the child appears more than once under one parent somewhere. */
function findRepeated(root: XmlElement, name: (n: string) => string): Set<string> {
  const out = new Set<string>();
  const stack: XmlElement[] = [root];
  while (stack.length) {
    const el = stack.pop()!;
    const counts = new Map<string, number>();
    for (const c of el.children) {
      if (c.type !== 'element') continue;
      const key = name(c.name);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      stack.push(c);
    }
    for (const [key, n] of counts) if (n > 1) out.add(`${name(el.name)}>${key}`);
  }
  return out;
}

// ---- JSON → XML -------------------------------------------------------------

export interface JsonToXmlOptions {
  /** Root element name, used when the JSON isn't an object with exactly one key. Default "root". */
  rootName?: string;
  /** Element name for items of a top-level array, or of arrays nested directly in arrays. Default "item". */
  itemName?: string;
  /** Keys with this prefix become attributes. Default "@". */
  attributePrefix?: string;
  /** This key becomes the element's text. Default "#text". */
  textKey?: string;
  /** Spaces per level, or "\t". Default 2. */
  indent?: number | '\t';
  minify?: boolean;
  /** Start with <?xml version="1.0" encoding="UTF-8"?>. Default true. */
  declaration?: boolean;
}

export type JsonToXmlResult =
  | { ok: true; text: string; notes: string[] }
  | { ok: false; errors: JsonSyntaxError[] };

/** A valid XML name made from any JSON key. */
export function toXmlName(key: string): string {
  let s = key.replace(/[^A-Za-z0-9_.\-:·À-�]/g, '_');
  if (s.startsWith(':')) s = s.slice(1);
  if (!/^[A-Za-z_À-�]/.test(s)) s = `_${s}`;
  // "xml…" names are reserved.
  if (/^xml/i.test(s)) s = `_${s}`;
  return s;
}

/** Converts JSON text to XML text. */
export function jsonToXml(text: string, options: JsonToXmlOptions = {}): JsonToXmlResult {
  const parsed = parseJson(text, { allowJsonLines: true });
  if (!parsed.ok) return parsed;
  return jsonValueToXml(parsed.value, options);
}

export function jsonValueToXml(value: JsonValue, options: JsonToXmlOptions = {}): JsonToXmlResult {
  const attrPrefix = options.attributePrefix ?? '@';
  const textKey = options.textKey ?? '#text';
  const itemName = toXmlName(options.itemName ?? 'item');
  const renamed = new Set<string>();
  const notes: string[] = [];

  const name = (key: string): string => {
    const n = toXmlName(key);
    if (n !== key) renamed.add(key);
    return n;
  };
  const text = (v: JsonValue): string => (v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

  const build = (elName: string, v: JsonValue): XmlElement[] => {
    if (Array.isArray(v)) {
      // Each item repeats the element; an array inside an array becomes <item> children.
      return v.flatMap((item): XmlElement[] =>
        Array.isArray(item)
          ? [{ type: 'element', name: elName, attributes: [], children: item.flatMap((x) => build(itemName, x)), offset: 0 }]
          : build(elName, item),
      );
    }
    const el: XmlElement = { type: 'element', name: elName, attributes: [], children: [], offset: 0 };
    if (isJsonObject(v)) {
      for (const [k, child] of Object.entries(v)) {
        if (k === textKey) el.children.push({ type: 'text', value: text(child) });
        else if (attrPrefix && k.startsWith(attrPrefix) && k.length > attrPrefix.length && (child === null || typeof child !== 'object')) {
          const attr = name(k.slice(attrPrefix.length));
          if (!el.attributes.some((a) => a.name === attr)) el.attributes.push({ name: attr, value: text(child) });
        } else {
          el.children.push(...build(name(k), child));
        }
      }
    } else if (v !== null && v !== '') {
      el.children.push({ type: 'text', value: text(v) });
    }
    return [el];
  };

  let root: XmlElement;
  const single = isJsonObject(value) ? Object.keys(value) : [];
  if (isJsonObject(value) && single.length === 1 && !single[0]!.startsWith(attrPrefix) && single[0] !== textKey && !Array.isArray(value[single[0]!])) {
    root = build(name(single[0]!), value[single[0]!]!)[0]!;
  } else {
    const rootName = toXmlName(options.rootName ?? 'root');
    if (Array.isArray(value)) {
      root = { type: 'element', name: rootName, attributes: [], children: value.flatMap((item) => build(itemName, item)), offset: 0 };
    } else {
      root = build(rootName, value)[0]!;
    }
  }
  if (renamed.size) {
    const list = [...renamed].slice(0, 5).map((k) => `"${k}"`).join(', ');
    notes.push(`${renamed.size} ${renamed.size === 1 ? 'key was' : 'keys were'} renamed to valid XML element names (${list}${renamed.size > 5 ? ', …' : ''}).`);
  }
  const doc: XmlDocument = {
    declaration: options.declaration === false ? null : { version: '1.0', encoding: 'UTF-8' },
    doctype: null,
    children: [root],
    root,
  };
  try {
    return { ok: true, text: serializeXml(doc, { indent: options.indent, minify: options.minify }), notes };
  } catch (e) {
    if (e instanceof RangeError) {
      return { ok: false, errors: [{ code: 'unexpected-character', title: 'Too deeply nested to convert', explanation: 'This document is nested more deeply than the browser can convert.', offset: 0, length: 0, line: 1, column: 1 }] };
    }
    throw e;
  }
}

/** Elements in document order, for walking without recursion. */
export function* xmlElements(node: XmlNode): Generator<XmlElement> {
  const stack: XmlNode[] = [node];
  while (stack.length) {
    const n = stack.pop()!;
    if (n.type !== 'element') continue;
    yield n;
    for (let i = n.children.length - 1; i >= 0; i--) stack.push(n.children[i]!);
  }
}
