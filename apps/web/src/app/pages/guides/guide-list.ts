/**
 * Every guide's address and search text. Kept small: the routes import it,
 * so it ships in the initial bundle; the articles themselves load with the page.
 */
export type GuideKind = 'error' | 'excel' | 'convert' | 'check' | 'transform' | 'xml';

export interface GuideEntry {
  slug: string;
  /** Short name for links and the index. */
  name: string;
  /** One sentence for the index and the description fallback. */
  summary: string;
  /** Search result title (≤70 characters) and description (70–160). */
  title: string;
  description: string;
  /** ISO date first published and last changed (Article structured data). */
  published: string;
  modified: string;
  /** Its topic in the side menu: see GUIDE_GROUPS. */
  kind: GuideKind;
}

/** The side menu's topics, in order. */
export const GUIDE_GROUPS: readonly { kind: GuideKind; label: string }[] = [
  { kind: 'error', label: 'JSON error messages' },
  { kind: 'excel', label: 'JSON and Excel' },
  { kind: 'convert', label: 'How to convert' },
  { kind: 'check', label: 'How to view and check' },
  { kind: 'transform', label: 'How to transform and generate' },
  { kind: 'xml', label: 'How to work with XML' },
];

export const GUIDES: readonly GuideEntry[] = [
  {
    slug: 'unexpected-token-in-json',
    name: 'Unexpected token in JSON',
    summary: 'What “Unexpected token … in JSON at position …” means, its common causes and how to fix each one.',
    title: 'Unexpected Token in JSON: What It Means and How to Fix It | JsonExcel',
    description:
      'Fix "Unexpected token in JSON at position" errors: trailing commas, single quotes, comments, or an HTML page where JSON was expected. Examples for each cause.',
    published: '2026-12-26',
    modified: '2026-12-26',
    kind: 'error',
  },
  {
    slug: 'unexpected-end-of-json-input',
    name: 'Unexpected end of JSON input',
    summary: 'Why JSON.parse and response.json() say the input ended early, and how to fix empty responses and cut-off files.',
    title: 'Unexpected End of JSON Input: Causes and Fixes | JsonExcel',
    description:
      'Fix "Unexpected end of JSON input": empty API responses, empty strings, cut-off files and missing brackets, with each browser’s message and code to fix it.',
    published: '2026-12-26',
    modified: '2026-12-26',
    kind: 'error',
  },
  {
    slug: 'open-json-file-in-excel',
    name: 'Open a JSON file in Excel',
    summary: 'Step by step with Excel’s Power Query, its limits with nested data, and a faster way to get an .xlsx file.',
    title: 'How to Open a JSON File in Excel (Step by Step) | JsonExcel',
    description:
      'Open a JSON file in Excel with Power Query (Data, Get Data, From JSON), expand nested columns, or convert JSON to .xlsx in your browser in one step.',
    published: '2026-12-26',
    modified: '2026-12-26',
    kind: 'excel',
  },
  {
    slug: 'nested-json-to-excel',
    name: 'Nested JSON to Excel',
    summary: 'The ways to fit nested objects and lists into sheets, what each is good for, and how to choose them.',
    title: 'How to Convert Nested JSON to Excel | JsonExcel',
    description:
      'Convert nested JSON to Excel: flatten objects into columns, put lists on linked sheets, repeat rows per item or keep JSON text. Which to use, with examples.',
    published: '2026-12-26',
    modified: '2026-12-26',
    kind: 'excel',
  },
  ...howTo('convert', [
  ['how-to-convert-json-to-csv', 'Convert JSON to CSV', 'Turn a JSON array into a CSV file: columns from keys, nested values and lists, delimiters, and Excel’s quirks.',
    'How to Convert JSON to CSV (Nested Data and Delimiters) | JsonExcel',
    'Convert JSON to CSV step by step: how nested objects and lists become columns, choosing a delimiter, and opening the CSV in Excel without broken accents.'],
  ['how-to-convert-csv-to-json', 'Convert CSV to JSON', 'Read a CSV or TSV file into JSON with a header row, typed numbers and booleans, and leading zeros kept.',
    'How to Convert CSV to JSON (Headers, Types, Delimiters) | JsonExcel',
    'Convert CSV to JSON: header detection, numbers and booleans, semicolon and tab files, quoted line breaks, and keeping leading zeros such as postcodes.'],
  ['how-to-convert-excel-to-json', 'Convert Excel to JSON', 'Turn each sheet of an .xlsx workbook into a list of objects, with dates, several sheets and no header row.',
    'How to Convert Excel to JSON (.xlsx Sheets to Objects) | JsonExcel',
    'Convert an Excel workbook to JSON: one object per row, several sheets at once, date cells as ISO text or serial numbers, and sheets without a header row.'],
  ['how-to-convert-json-to-sql', 'Convert JSON to SQL', 'Generate CREATE TABLE and INSERT statements for PostgreSQL, MySQL, SQLite or SQL Server, nested lists included.',
    'How to Convert JSON to SQL (CREATE TABLE and INSERT) | JsonExcel',
    'Convert JSON to SQL for PostgreSQL, MySQL, SQLite or SQL Server: column types, nested lists as linked tables, and inserting into an existing table.'],
  ['how-to-convert-json-to-yaml', 'Convert JSON to YAML', 'Write clean YAML for config files, with the values YAML would misread kept in quotes.',
    'How to Convert JSON to YAML for Config Files | JsonExcel',
    'Convert JSON to YAML: indentation and list styles for Kubernetes or Docker Compose, why some values are quoted, and how long numbers keep every digit.'],
  ['how-to-generate-typescript-from-json', 'Generate TypeScript from JSON', 'Get interfaces or types from a JSON sample, with optional fields, unions and shared types.',
    'How to Generate TypeScript Interfaces from JSON | JsonExcel',
    'Generate TypeScript interfaces or types from JSON: optional fields from lists, null and union types, naming the root, and why dates are typed as string.'],
  ['how-to-convert-json-to-xml', 'Convert JSON to XML', 'Turn JSON into well-formed XML: the root element, attributes from keys and how lists are written.',
    'How to Convert JSON to XML (Root, Attributes, Lists) | JsonExcel',
    'Convert JSON to XML step by step: how the root element is chosen, keys that become attributes, lists as repeated elements, and numbers kept exactly.'],
  ['how-to-convert-xml-to-json', 'Convert XML to JSON', 'Turn XML into JSON with attributes, repeated elements as arrays, text values and namespaces.',
    'How to Convert XML to JSON (Attributes, Arrays, Text) | JsonExcel',
    'Convert XML to JSON: attributes as @ keys, repeated elements as arrays, #text for mixed values, typed numbers, and what happens to namespaces and comments.'],
  ['how-to-convert-xml-to-excel', 'Convert XML to Excel', 'Turn repeating XML elements into rows of an .xlsx sheet or a CSV file, with numbers and dates as real cells.',
    'How to Convert XML to Excel or CSV | JsonExcel',
    'Convert XML to Excel: which repeating element becomes the rows, attributes as columns, nested lists on their own sheets, and numbers and dates as real cells.'],
]),
  ...howTo('check', [
  ['how-to-format-json', 'Format JSON', 'Pretty print or minify JSON, choose the indentation and sort keys, without changing any value.',
    'How to Format JSON (Pretty Print, Minify, Sort Keys) | JsonExcel',
    'Format JSON online: pretty print with 2 spaces, 4 spaces or tabs, minify for sending, sort keys A–Z, and why no number or escape is ever changed.'],
  ['how-to-validate-json', 'Validate JSON', 'Find every syntax error with its line and column, understand it, and fix common mistakes in one click.',
    'How to Validate JSON and Fix Syntax Errors | JsonExcel',
    'Validate JSON and fix it: each error with line and column, what it means, one-click fixes for quotes, commas and comments, and when a repair is only a guess.'],
  ['how-to-view-a-large-json-file', 'View a large JSON file', 'Explore big JSON as a collapsible tree: search, copy paths, keyboard shortcuts and size limits.',
    'How to View a Large JSON File in Your Browser | JsonExcel',
    'View a large JSON file as a collapsible tree: search keys and values, copy a value’s path, use the keyboard, and know which file sizes your browser can hold.'],
  ['how-to-compare-two-json-files', 'Compare two JSON files', 'See what changed between two JSON documents, side by side, ignoring key order and formatting.',
    'How to Compare Two JSON Files and See What Changed | JsonExcel',
    'Compare two JSON files: added, removed and changed values side by side, lists matched by id, key order and whitespace ignored, and a report you can download.'],
  ['how-to-decode-a-jwt', 'Decode a JWT', 'Read a JSON Web Token’s header and claims, check when it expires, and verify its signature.',
    'How to Decode a JWT and Verify Its Signature | JsonExcel',
    'Decode a JWT: read the header and payload, see issued and expiry times, and verify the signature with a secret, a PEM public key or a JWK set, in your browser.'],
  ['how-to-validate-json-against-a-schema', 'Validate JSON against a schema', 'Check data against a JSON Schema: required keys, types, formats, and which draft to use.',
    'How to Validate JSON Against a JSON Schema | JsonExcel',
    'Validate JSON against a JSON Schema: each error with its path and schema rule, drafts 4 to 2020-12, formats such as email and date, and local $ref links.'],
]),
  ...howTo('transform', [
  ['how-to-flatten-json', 'Flatten JSON', 'Turn nested JSON into flat dot-notation keys, and turn flat keys back into nested JSON.',
    'How to Flatten JSON to Dot Notation (and Back) | JsonExcel',
    'Flatten nested JSON into dot-notation keys like customer.address.city, choose a separator, and unflatten keys back into objects and arrays.'],
  ['how-to-query-json-with-jsonpath', 'Query JSON with JSONPath', 'Extract values with JSONPath expressions: names, wildcards, descendants, slices and filters.',
    'How to Query JSON with JSONPath (With Examples) | JsonExcel',
    'Query JSON with JSONPath: select values with $.store.book[*].title, search with .., filter with ?@.price < 10, and copy the matching values or paths.'],
  ['how-to-filter-json', 'Filter JSON', 'Keep only the records that match your conditions, and only the fields you need.',
    'How to Filter a JSON Array by Conditions | JsonExcel',
    'Filter a JSON array: keep records where fields equal, contain or exceed a value, combine conditions with all or any, and keep only the fields you need.'],
  ['how-to-generate-a-json-schema', 'Generate a JSON Schema', 'Infer a JSON Schema from sample data: types, required keys, formats and enums.',
    'How to Generate a JSON Schema from JSON Data | JsonExcel',
    'Generate a JSON Schema from sample JSON: types, required keys from every sample, date and email formats, enums for repeated values, and the draft to choose.'],
  ['how-to-generate-sample-json-data', 'Generate sample JSON data', 'Make realistic test records from a JSON Schema or an example record, repeatable with a seed.',
    'How to Generate Sample JSON Data for Testing | JsonExcel',
    'Generate sample JSON test data from a JSON Schema or an example record: realistic emails and dates, enums and ranges, and the same records again with a seed.'],
]),
  ...howTo('xml', [
  ['how-to-format-xml', 'Format XML', 'Pretty print or minify XML, keep or drop comments and the declaration, with text left as it was.',
    'How to Format XML (Pretty Print or Minify) | JsonExcel',
    'Format XML online: pretty print with your indentation, minify for sending, keep or remove comments and the declaration, and leave text and CDATA untouched.'],
  ['how-to-validate-xml', 'Validate XML', 'Check XML is well-formed: mismatched tags, unescaped ampersands, undeclared prefixes, and how to fix them.',
    'How to Validate XML and Fix Well-Formedness Errors | JsonExcel',
    'Validate XML: find mismatched tags, unescaped & characters and undeclared namespace prefixes with line and column, and fix them; what well-formed means.'],
  ['how-to-view-xml', 'View XML as a tree', 'Explore XML as a collapsible tree, search it, and copy the XPath of any element or attribute.',
    'How to View XML as a Tree and Copy XPaths | JsonExcel',
    'View XML as a collapsible tree: search elements, attributes and text, copy the XPath of any node, use keyboard shortcuts, and open the raw XML when it breaks.'],
  ['how-to-compare-two-xml-files', 'Compare two XML files', 'See what changed between two XML documents, with each change’s XPath, ignoring indentation and attribute order.',
    'How to Compare Two XML Files and See What Changed | JsonExcel',
    'Compare two XML files: changed elements, attributes and text side by side with their XPath, indentation and attribute order ignored, elements matched by id.'],
  ['how-to-test-xpath', 'Test an XPath expression', 'Run XPath 1.0 against your XML: select elements, filter by attribute, count and sum, and handle namespaces.',
    'How to Test XPath Expressions (With Examples) | JsonExcel',
    'Test XPath 1.0 against your XML: select elements, filter with [@lang="fr"], count and sum values, and fix queries that find nothing because of a namespace.'],
]),
];

/** The how-to guides: one task each, published together. */
function howTo(kind: GuideKind, rows: [string, string, string, string, string][]): GuideEntry[] {
  return rows.map(([slug, name, summary, title, description]) => ({ slug, name, summary, title, description, published: '2026-12-26', modified: '2026-12-26', kind }));
}
