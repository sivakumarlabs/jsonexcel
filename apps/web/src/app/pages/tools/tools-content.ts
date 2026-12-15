export type ToolCategory = 'convert' | 'check' | 'transform' | 'generate';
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
];

export const STATUS_LABEL: Record<ToolStatus, string> = {
  available: 'Available',
  soon: 'Coming soon',
  planned: 'Planned',
};

/** The directory (mockup 09). Statuses follow the roadmap: v1 available, v1.1 coming soon, v2 planned. */
export const TOOLS: ToolEntry[] = [
  { name: 'JSON to Excel', summary: 'Nested JSON to multi-sheet .xlsx', category: 'convert', status: 'available', path: '/', keywords: 'xlsx spreadsheet sheets' },
  { name: 'JSON to CSV', summary: 'Flat CSV or TSV from any array', category: 'convert', status: 'available', path: '/json-to-csv', keywords: 'tsv delimiter' },
  { name: 'CSV to JSON', summary: 'Typed JSON from CSV with header detection', category: 'convert', status: 'soon' },
  { name: 'Excel to JSON', summary: 'Each sheet to an array of objects', category: 'convert', status: 'soon', keywords: 'xlsx spreadsheet' },
  { name: 'JSON Viewer', summary: 'Searchable, collapsible tree with paths', category: 'check', status: 'available', path: '/json-viewer', keywords: 'explorer tree jsonpath jq' },
  { name: 'JSON Validator', summary: 'Errors with line, column and fixes', category: 'check', status: 'available', path: '/json-validator', keywords: 'lint syntax check' },
  { name: 'JSON Formatter', summary: 'Pretty print, minify, sort keys', category: 'check', status: 'available', path: '/json-formatter', keywords: 'beautify prettify minify' },
  { name: 'Schema Validator', summary: 'Validate data against a JSON Schema', category: 'check', status: 'planned' },
  { name: 'JSON Diff', summary: 'Compare two documents side by side', category: 'transform', status: 'soon', keywords: 'compare' },
  { name: 'Flatten JSON', summary: 'Nested objects to dot-notation keys', category: 'transform', status: 'soon' },
  { name: 'JSONPath Query', summary: 'Filter and extract with JSONPath', category: 'transform', status: 'planned' },
  { name: 'JSON Filter', summary: 'Keep rows that match conditions', category: 'transform', status: 'planned' },
  { name: 'Schema Generator', summary: 'Infer a JSON Schema from samples', category: 'generate', status: 'soon' },
  { name: 'Sample Data', summary: 'Mock JSON from a schema or template', category: 'generate', status: 'planned', keywords: 'mock fake' },
];
