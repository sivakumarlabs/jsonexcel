/**
 * The complete list of what analytics may count. The page builds events only
 * from these fixed values, and the server function (functions/api/event.ts)
 * checks every event against the same lists before storing it, so nothing
 * else (file names, field names, values, document text, error messages) can
 * be sent or kept. No Angular or DOM code here: the server function imports it.
 */

/** Every page that is counted; anything else is counted as '/404'. */
export const PAGES = [
  '/',
  '/json-to-csv',
  '/csv-to-json',
  '/excel-to-json',
  '/json-compare',
  '/flatten-json',
  '/json-schema-generator',
  '/json-schema-validator',
  '/jsonpath',
  '/json-filter',
  '/json-sample-data',
  '/xml-viewer',
  '/xml-formatter',
  '/xml-validator',
  '/xml-compare',
  '/xml-to-json',
  '/json-to-xml',
  '/json-to-yaml',
  '/json-to-typescript',
  '/json-to-sql',
  '/json-minify',
  '/json-repair',
  '/json-escape',
  '/json-unescape',
  '/jsonl-to-json',
  '/json-to-jsonl',
  '/jwt-decoder',
  '/xml-to-excel',
  '/xpath-tester',
  '/json-formatter',
  '/json-validator',
  '/json-viewer',
  '/tools',
  '/privacy',
  '/terms',
  '/guides',
  '/guides/unexpected-token-in-json',
  '/guides/unexpected-end-of-json-input',
  '/guides/open-json-file-in-excel',
  '/guides/nested-json-to-excel',
  '/guides/how-to-convert-json-to-csv',
  '/guides/how-to-convert-csv-to-json',
  '/guides/how-to-convert-excel-to-json',
  '/guides/how-to-convert-json-to-sql',
  '/guides/how-to-convert-json-to-yaml',
  '/guides/how-to-generate-typescript-from-json',
  '/guides/how-to-convert-json-to-xml',
  '/guides/how-to-convert-xml-to-json',
  '/guides/how-to-convert-xml-to-excel',
  '/guides/how-to-format-json',
  '/guides/how-to-validate-json',
  '/guides/how-to-view-a-large-json-file',
  '/guides/how-to-compare-two-json-files',
  '/guides/how-to-decode-a-jwt',
  '/guides/how-to-validate-json-against-a-schema',
  '/guides/how-to-flatten-json',
  '/guides/how-to-query-json-with-jsonpath',
  '/guides/how-to-filter-json',
  '/guides/how-to-generate-a-json-schema',
  '/guides/how-to-generate-sample-json-data',
  '/guides/how-to-format-xml',
  '/guides/how-to-validate-xml',
  '/guides/how-to-view-xml',
  '/guides/how-to-compare-two-xml-files',
  '/guides/how-to-test-xpath',
  '/404',
] as const;
export type PagePath = (typeof PAGES)[number];

/** Pages that are tools; the home page is the JSON to Excel converter. */
const NOT_TOOLS: readonly PagePath[] = ['/tools', '/privacy', '/terms', '/404'];
const isGuide = (p: string) => p === '/guides' || p.startsWith('/guides/');
export const TOOLS = PAGES.filter((p) => !NOT_TOOLS.includes(p) && !isGuide(p)).map((p) =>
  p === '/' ? 'json-to-excel' : p.slice(1),
);
export type Tool = string;

export const VIA = ['paste', 'type', 'file'] as const;
export const SIZES = ['<100KB', '100KB-1MB', '1-10MB', '10-50MB', '>50MB'] as const;
export const FORMATS = ['xlsx', 'csv', 'json', 'jsonl', 'xml', 'yaml', 'ts', 'sql', 'zip', 'txt', 'other'] as const;
/** Feedback on a result: 'yes', 'no' ("Not quite"), then optionally one fixed reason. Never free text. */
export const FEEDBACK = ['yes', 'no', 'sheets', 'nesting', 'values', 'missing', 'other'] as const;
export type FeedbackAnswer = (typeof FEEDBACK)[number];

/**
 * The general kind of a problem a tool showed, mapped from the engine's fixed problem
 * codes. Never the message, the position or anything from the document.
 */
export const PROBLEMS = [
  'json-punctuation',
  'json-quotes',
  'json-brackets',
  'json-not-standard',
  'json-values',
  'xml-tags',
  'xml-attributes',
  'xml-entities',
  'xml-other',
  'csv-quotes',
  'schema-required',
  'schema-type',
  'schema-other',
  'other',
] as const;
export type ProblemCategory = (typeof PROBLEMS)[number];

const CATEGORY_OF: Record<string, ProblemCategory> = {
  // JSON syntax (SyntaxProblemCode)
  'missing-comma': 'json-punctuation',
  'trailing-comma': 'json-punctuation',
  'missing-colon': 'json-punctuation',
  'unquoted-key': 'json-quotes',
  'unquoted-value': 'json-quotes',
  'unclosed-string': 'json-quotes',
  'invalid-string-character': 'json-quotes',
  'invalid-escape': 'json-quotes',
  'missing-close-brace': 'json-brackets',
  'missing-close-bracket': 'json-brackets',
  'unexpected-end': 'json-brackets',
  'extra-content': 'json-brackets',
  comment: 'json-not-standard',
  'single-quotes': 'json-not-standard',
  'python-literal': 'json-not-standard',
  'invalid-literal': 'json-not-standard',
  'invalid-number': 'json-values',
  'expected-value': 'json-values',
  'expected-property': 'json-values',
  'unexpected-character': 'json-values',
  // XML well-formedness (XmlProblemCode)
  'no-root': 'xml-tags',
  'multiple-roots': 'xml-tags',
  'text-outside-root': 'xml-tags',
  'unclosed-tag': 'xml-tags',
  'mismatched-tag': 'xml-tags',
  'unexpected-close-tag': 'xml-tags',
  'unclosed-start-tag': 'xml-tags',
  'duplicate-attribute': 'xml-attributes',
  'unquoted-attribute': 'xml-attributes',
  'missing-attribute-value': 'xml-attributes',
  'missing-attribute-space': 'xml-attributes',
  'lt-in-attribute': 'xml-attributes',
  'unescaped-ampersand': 'xml-entities',
  'unknown-entity': 'xml-entities',
  'invalid-character-reference': 'xml-entities',
  'misplaced-declaration': 'xml-other',
  'invalid-name': 'xml-other',
  'unclosed-comment': 'xml-other',
  'double-hyphen-in-comment': 'xml-other',
  'unclosed-cdata': 'xml-other',
  'unclosed-pi': 'xml-other',
  'unclosed-doctype': 'xml-other',
  'unbound-prefix': 'xml-other',
  'invalid-character': 'xml-other',
  // CSV
  'unclosed-quote': 'csv-quotes',
  // JSON Schema keywords
  required: 'schema-required',
  type: 'schema-type',
};

/** JSON Schema keywords that aren't 'required' or 'type' (the validator reports the failing keyword). */
const SCHEMA_KEYWORDS = new Set([
  'const',
  'enum',
  'format',
  'pattern',
  'minLength',
  'maxLength',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minItems',
  'maxItems',
  'uniqueItems',
  'contains',
  'minContains',
  'maxContains',
  'items',
  'prefixItems',
  'additionalItems',
  'unevaluatedItems',
  'properties',
  'patternProperties',
  'additionalProperties',
  'unevaluatedProperties',
  'propertyNames',
  'minProperties',
  'maxProperties',
  'dependentRequired',
  'dependentSchemas',
  'dependencies',
  'allOf',
  'anyOf',
  'oneOf',
  'not',
  'if',
  'then',
  'else',
  '$ref',
  '$dynamicRef',
  'false',
]);

/**
 * The category counted for a problem code, or null for codes that aren't counted
 * (empty input is not a problem). Unknown codes count as 'other'.
 */
export function problemCategory(code: string): ProblemCategory | null {
  if (code === 'empty') return null;
  return CATEGORY_OF[code] ?? (SCHEMA_KEYWORDS.has(code) ? 'schema-other' : 'other');
}

export type SizeBucket = (typeof SIZES)[number];
export type Format = (typeof FORMATS)[number];

/** One counted event. Short keys keep the request small. */
export type AnalyticsEvent =
  | { e: 'page'; p: PagePath; r: string }
  | { e: 'use'; t: Tool; via: (typeof VIA)[number]; s: SizeBucket }
  | { e: 'problem'; t: Tool; c?: ProblemCategory }
  | { e: 'download'; t: Tool; f: Format }
  | { e: 'copy'; t: Tool }
  | { e: 'handoff'; t: Tool; to: Tool }
  | { e: 'feedback'; t: Tool; a: FeedbackAnswer };

/** Limits of one request to /api/event. */
export const MAX_EVENTS = 20;
export const MAX_BODY_BYTES = 4096;

/** Where a visitor came from: 'direct', 'internal', or the referring site's host name only. */
const HOST = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function sizeBucket(bytes: number): SizeBucket {
  const mb = 1024 * 1024;
  if (bytes < 100 * 1024) return '<100KB';
  if (bytes < mb) return '100KB-1MB';
  if (bytes < 10 * mb) return '1-10MB';
  if (bytes < 50 * mb) return '10-50MB';
  return '>50MB';
}

/** The format counted for a download, from its file name's extension only. */
export function formatOf(fileName: string): Format {
  const ext = /\.([a-z0-9]{1,5})$/i.exec(fileName)?.[1]?.toLowerCase() ?? '';
  return (FORMATS as readonly string[]).includes(ext) ? (ext as Format) : 'other';
}

/** The counted page for a URL path (query and hash already removed). */
export function pageOf(path: string): PagePath {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return (PAGES as readonly string[]).includes(clean) ? (clean as PagePath) : '/404';
}

/** The tool on a page, or null on pages that aren't tools. */
export function toolOf(page: PagePath): Tool | null {
  if (NOT_TOOLS.includes(page) || isGuide(page)) return null;
  return page === '/' ? 'json-to-excel' : page.slice(1);
}

/**
 * The referrer as counted: 'direct' when there is none, 'internal' for this
 * site, otherwise the referring host name (never the path or query).
 */
export function referrerOf(referrer: string, ownHost: string): string {
  if (!referrer) return 'direct';
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return 'direct';
  }
  if (host === ownHost.toLowerCase()) return 'internal';
  return HOST.test(host) && host.length <= 100 ? host.replace(/^www\./, '') : 'other';
}

const isTool = (v: unknown): v is Tool => typeof v === 'string' && TOOLS.includes(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

/**
 * Returns the event if it is exactly one of the allowed shapes, with no
 * extra keys; otherwise null.
 */
export function checkEvent(value: unknown): AnalyticsEvent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const keys = Object.keys(v).sort().join(',');
  switch (v['e']) {
    case 'page':
      return keys === 'e,p,r' &&
        oneOf(PAGES, v['p']) &&
        typeof v['r'] === 'string' &&
        (v['r'] === 'direct' || v['r'] === 'internal' || v['r'] === 'other' ||
          (HOST.test(v['r']) && v['r'].length <= 100))
        ? { e: 'page', p: v['p'], r: v['r'] }
        : null;
    case 'use':
      return keys === 'e,s,t,via' && isTool(v['t']) && oneOf(VIA, v['via']) && oneOf(SIZES, v['s'])
        ? { e: 'use', t: v['t'], via: v['via'], s: v['s'] }
        : null;
    case 'problem':
      // 'e,t' is the shape before categories (pages still open from an older version).
      if (keys === 'e,t' && isTool(v['t'])) return { e: 'problem', t: v['t'] };
      return keys === 'c,e,t' && isTool(v['t']) && oneOf(PROBLEMS, v['c'])
        ? { e: 'problem', t: v['t'], c: v['c'] }
        : null;
    case 'copy':
      return keys === 'e,t' && isTool(v['t']) ? { e: 'copy', t: v['t'] } : null;
    case 'download':
      return keys === 'e,f,t' && isTool(v['t']) && oneOf(FORMATS, v['f'])
        ? { e: 'download', t: v['t'], f: v['f'] }
        : null;
    case 'handoff':
      return keys === 'e,t,to' && isTool(v['t']) && isTool(v['to'])
        ? { e: 'handoff', t: v['t'], to: v['to'] }
        : null;
    case 'feedback':
      return keys === 'a,e,t' && isTool(v['t']) && oneOf(FEEDBACK, v['a'])
        ? { e: 'feedback', t: v['t'], a: v['a'] }
        : null;
    default:
      return null;
  }
}

/**
 * Hook points (editor, file input, downloads, copy, handoff) report here
 * without depending on the analytics service; the service sets the sink in
 * the browser when analytics are allowed. Until then, nothing happens.
 */
export type Signal =
  | { kind: 'use'; via: (typeof VIA)[number]; bytes: number }
  | { kind: 'problem'; codes: readonly string[] }
  | { kind: 'download'; fileName: string }
  | { kind: 'copy' }
  | { kind: 'handoff' }
  | { kind: 'feedback'; answer: FeedbackAnswer };

let sink: ((signal: Signal) => void) | null = null;

export function setAnalyticsSink(fn: ((signal: Signal) => void) | null): void {
  sink = fn;
}

/** Reports a user action. Safe to call anywhere; does nothing when analytics are off. */
export function track(signal: Signal): void {
  try {
    sink?.(signal);
  } catch {
    // Analytics must never break a tool.
  }
}
