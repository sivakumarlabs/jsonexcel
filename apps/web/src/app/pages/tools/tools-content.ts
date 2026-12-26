export type ToolCategory = 'convert' | 'check' | 'transform' | 'generate' | 'xml';
export type ToolStatus = 'available' | 'soon' | 'planned';

export interface ToolEntry {
  name: string;
  summary: string;
  category: ToolCategory;
  status: ToolStatus;
  /** Only available tools have a page. */
  path?: string;
  /** Extra words people search for. */
  keywords?: string;
}

export const CATEGORIES: { id: ToolCategory; label: string }[] = [
  { id: 'convert', label: 'Convert' },
  { id: 'check', label: 'View and check' },
  { id: 'transform', label: 'Transform' },
  { id: 'generate', label: 'Generate' },
  { id: 'xml', label: 'XML' },
];

export const STATUS_LABEL: Record<ToolStatus, string> = {
  available: 'Available',
  soon: 'Coming soon',
  planned: 'Planned',
};

/** The directory (mockup 09). Every tool on the roadmap is available; XML tools have their own group. */
export const TOOLS: ToolEntry[] = [
  { name: 'JSON to Excel', summary: 'Nested JSON to multi-sheet .xlsx', category: 'convert', status: 'available', path: '/', keywords: 'xlsx spreadsheet sheets' },
  { name: 'JSON to CSV', summary: 'Flat CSV or TSV from any array', category: 'convert', status: 'available', path: '/json-to-csv', keywords: 'tsv delimiter' },
  { name: 'CSV to JSON', summary: 'Typed JSON from CSV with header detection', category: 'convert', status: 'available', path: '/csv-to-json', keywords: 'tsv delimiter' },
  { name: 'Excel to JSON', summary: 'Each sheet to an array of objects', category: 'convert', status: 'available', path: '/excel-to-json', keywords: 'xlsx spreadsheet' },
  { name: 'JSON to SQL', summary: 'CREATE TABLE and INSERT, nested lists as linked tables', category: 'convert', status: 'available', path: '/json-to-sql', keywords: 'postgresql mysql sqlite sql server insert database' },
  { name: 'JSON to YAML', summary: 'Clean YAML that reads back as the same data', category: 'convert', status: 'available', path: '/json-to-yaml', keywords: 'yml kubernetes config' },
  { name: 'JSONL to JSON', summary: 'JSON Lines into one JSON array', category: 'convert', status: 'available', path: '/jsonl-to-json', keywords: 'jsonl ndjson json lines' },
  { name: 'JSON to JSONL', summary: 'A JSON array as one item per line', category: 'convert', status: 'available', path: '/json-to-jsonl', keywords: 'jsonl ndjson json lines' },
  { name: 'JSON Viewer', summary: 'Searchable, collapsible tree with paths', category: 'check', status: 'available', path: '/json-viewer', keywords: 'explorer tree jsonpath jq' },
  { name: 'JSON Validator', summary: 'Errors with line, column and fixes', category: 'check', status: 'available', path: '/json-validator', keywords: 'lint syntax check' },
  { name: 'JSON Repair', summary: 'Fix broken JSON automatically', category: 'check', status: 'available', path: '/json-repair', keywords: 'fix broken invalid json quotes commas' },
  { name: 'JSON Minify', summary: 'Smaller JSON without whitespace', category: 'check', status: 'available', path: '/json-minify', keywords: 'minifier compress compact' },
  { name: 'JSON Formatter', summary: 'Pretty print, minify, sort keys', category: 'check', status: 'available', path: '/json-formatter', keywords: 'beautify prettify minify' },
  { name: 'JWT Decoder', summary: 'Decode a token and verify its signature', category: 'check', status: 'available', path: '/jwt-decoder', keywords: 'json web token jws bearer verify' },
  { name: 'Schema Validator', summary: 'Validate data against a JSON Schema', category: 'check', status: 'available', path: '/json-schema-validator', keywords: 'json schema draft 2020-12' },
  { name: 'JSON Compare', summary: 'Compare two documents side by side', category: 'transform', status: 'available', path: '/json-compare', keywords: 'diff difference' },
  { name: 'Flatten JSON', summary: 'Nested objects to dot-notation keys and back', category: 'transform', status: 'available', path: '/flatten-json', keywords: 'unflatten dot notation' },
  { name: 'JSON Escape', summary: 'Text into a JSON string', category: 'transform', status: 'available', path: '/json-escape', keywords: 'escape string quotes backslash stringify' },
  { name: 'JSON Unescape', summary: 'An escaped string back to text', category: 'transform', status: 'available', path: '/json-unescape', keywords: 'unescape string parse stringified' },
  { name: 'JSONPath Query', summary: 'Filter and extract with JSONPath', category: 'transform', status: 'available', path: '/jsonpath', keywords: 'query tester rfc 9535' },
  { name: 'JSON Filter', summary: 'Keep rows that match conditions', category: 'transform', status: 'available', path: '/json-filter', keywords: 'search where' },
  { name: 'JSON to TypeScript', summary: 'Interfaces and types from a JSON sample', category: 'generate', status: 'available', path: '/json-to-typescript', keywords: 'ts interface type quicktype' },
  { name: 'Schema Generator', summary: 'Infer a JSON Schema from samples', category: 'generate', status: 'available', path: '/json-schema-generator', keywords: 'json schema infer' },
  { name: 'Sample Data', summary: 'Mock JSON from a schema or template', category: 'generate', status: 'available', path: '/json-sample-data', keywords: 'mock fake test data' },
  { name: 'XML Viewer', summary: 'Searchable tree with XPath for every node', category: 'xml', status: 'available', path: '/xml-viewer', keywords: 'explorer tree' },
  { name: 'XML Formatter', summary: 'Pretty print or minify XML', category: 'xml', status: 'available', path: '/xml-formatter', keywords: 'beautify prettify minify' },
  { name: 'XML Validator', summary: 'Well-formedness errors with line and fixes', category: 'xml', status: 'available', path: '/xml-validator', keywords: 'lint syntax check' },
  { name: 'XML Compare', summary: 'See what changed between two XML documents', category: 'xml', status: 'available', path: '/xml-compare', keywords: 'diff difference' },
  { name: 'XML to JSON', summary: 'Attributes, arrays and typed values', category: 'xml', status: 'available', path: '/xml-to-json', keywords: 'convert' },
  { name: 'JSON to XML', summary: 'Well-formed XML from any JSON', category: 'xml', status: 'available', path: '/json-to-xml', keywords: 'convert' },
  { name: 'XML to Excel', summary: 'Repeating elements to rows, as .xlsx or CSV', category: 'xml', status: 'available', path: '/xml-to-excel', keywords: 'xlsx csv spreadsheet' },
  { name: 'XPath Tester', summary: 'Run XPath expressions against XML', category: 'xml', status: 'available', path: '/xpath-tester', keywords: 'query xpath 1.0' },
];
