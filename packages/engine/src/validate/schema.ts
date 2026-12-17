import { Validator, type OutputUnit, type SchemaDraft } from '@cfworker/json-schema';
import { findNodeAtLocation, parseTree, type Node } from 'jsonc-parser';
import type { JsonSyntaxError, SourceProblem } from '../parse/explain';
import { LineIndex } from '../parse/line-index';
import { parseJson } from '../parse/parse';
import { toJsonPath } from '../path';
import { isJsonObject, type JsonValue } from '../types';

export type SchemaDraftChoice = 'auto' | SchemaDraft;

export interface SchemaProblem extends SourceProblem {
  /** JSONPath of the value that failed, e.g. "$.orders[2].total". */
  jsonPath: string;
  /** Where in the schema the rule is, e.g. "#/properties/total/minimum". */
  schemaPath: string;
}

export type SchemaValidateResult =
  | { ok: true; valid: boolean; errors: SchemaProblem[]; draft: SchemaDraft; truncated: boolean }
  | { ok: false; side: 'data' | 'schema'; errors: JsonSyntaxError[] }
  | { ok: false; side: 'schema'; message: string };

/** Errors that only say "something inside me failed"; the inner error is more useful. */
const WRAPPERS = new Set(['properties', 'items', 'prefixItems', 'additionalItems', 'allOf', '$ref', '$dynamicRef', '$recursiveRef', 'dependentSchemas', 'patternProperties', 'contains', 'unevaluatedItems', 'unevaluatedProperties', 'additionalProperties', 'propertyNames', 'if', 'then', 'else']);
const MAX_ERRORS = 500;

function draftOf(schema: JsonValue): SchemaDraft {
  const url = isJsonObject(schema) && typeof schema['$schema'] === 'string' ? schema['$schema'] : '';
  if (url.includes('draft-04')) return '4';
  if (url.includes('draft-06') || url.includes('draft-07')) return '7';
  if (url.includes('2019-09')) return '2019-09';
  return '2020-12';
}

/** "#/orders/2/total" → ["orders", 2, "total"] (numbers only where the data has an array). */
function pointerToPath(pointer: string, data: JsonValue): (string | number)[] {
  const raw = pointer.replace(/^#/, '');
  if (raw === '' || raw === '/') return [];
  const out: (string | number)[] = [];
  let cur: JsonValue | undefined = data;
  for (const enc of raw.slice(1).split('/')) {
    const part = decodeURIComponent(enc).replace(/~1/g, '/').replace(/~0/g, '~');
    if (Array.isArray(cur) && /^\d+$/.test(part)) {
      out.push(Number(part));
      cur = cur[Number(part)];
    } else {
      out.push(part);
      cur = isJsonObject(cur) ? cur[part] : undefined;
    }
  }
  return out;
}

/** Checks JSON data against a JSON Schema (drafts 4, 7, 2019-09 and 2020-12), with every problem located in the data. */
export function validateJsonSchema(dataText: string, schemaText: string, draft: SchemaDraftChoice = 'auto'): SchemaValidateResult {
  const schemaParsed = parseJson(schemaText, { allowJsonLines: false });
  if (!schemaParsed.ok) return { ok: false, side: 'schema', errors: schemaParsed.errors };
  const schema = schemaParsed.value;
  if (!isJsonObject(schema) && typeof schema !== 'boolean') {
    return { ok: false, side: 'schema', message: 'A JSON Schema must be an object (or true/false).' };
  }
  const data = parseJson(dataText, { allowJsonLines: false });
  if (!data.ok) return { ok: false, side: 'data', errors: data.errors };

  const useDraft = draft === 'auto' ? draftOf(schema) : draft;
  let units: OutputUnit[];
  try {
    const result = new Validator(schema as never, useDraft, false).validate(data.value);
    // The wrapper filter below compares errors pairwise, so very long lists are cut first.
    units = result.valid ? [] : result.errors.slice(0, 5000);
  } catch (e) {
    const detail = e instanceof Error && /\$ref|schema/i.test(e.message) ? ` (${e.message.slice(0, 200)})` : '';
    return { ok: false, side: 'schema', message: `The schema couldn't be used${detail}. References to other files or URLs are not fetched: put every definition in this schema.` };
  }

  // Keep the most specific errors: drop wrappers when a deeper error explains them.
  const leaf = units.filter((u) => !WRAPPERS.has(u.keyword) || !units.some((o) => o !== u && o.keywordLocation.startsWith(u.keywordLocation) && o.keywordLocation !== u.keywordLocation));
  const seen = new Set<string>();
  const unique = leaf.filter((u) => {
    const k = `${u.instanceLocation}|${u.keywordLocation}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const text = dataText.charCodeAt(0) === 0xfeff ? dataText.slice(1) : dataText;
  const shift = text === dataText ? 0 : 1;
  const tree = parseTree(text);
  const lines = new LineIndex(dataText);
  const errors: SchemaProblem[] = unique.slice(0, MAX_ERRORS).map((u) => {
    const path = pointerToPath(u.instanceLocation, data.value);
    let node: Node | undefined = tree ? findNodeAtLocation(tree, path) : undefined;
    // "required" is reported on the object; point at the object itself.
    const target = node?.parent?.type === 'property' ? node.parent : node;
    node = target;
    const offset = (node?.offset ?? 0) + shift;
    const { line, column } = lines.position(offset);
    const jsonPath = toJsonPath(path);
    return {
      code: u.keyword,
      title: tidy(u.error),
      explanation: `At ${jsonPath}, from the schema rule ${u.keywordLocation}.`,
      offset,
      length: Math.min(node?.length ?? 1, 200),
      line,
      column,
      jsonPath,
      schemaPath: u.keywordLocation,
    };
  });
  return { ok: true, valid: units.length === 0, errors, draft: useDraft, truncated: unique.length > MAX_ERRORS };
}

/** The validator's messages, made a little friendlier. */
function tidy(message: string): string {
  return message
    .replace(/^Instance does not have required property "([^"]+)"\.?$/, 'Missing required property "$1"')
    .replace(/^Instance type "([^"]+)" is invalid\. Expected "([^"]+)"\.?$/, 'Expected $2, found $1')
    .replace(/^Instance/, 'Value')
    .replace(/\.$/, '');
}
