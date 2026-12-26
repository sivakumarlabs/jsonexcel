/**
 * Every guide's address and search text. Kept small: the routes import it,
 * so it ships in the initial bundle; the articles themselves load with the page.
 */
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
  kind: 'error' | 'how-to';
}

/** The side menu's topics, in order. */
export const GUIDE_GROUPS: readonly { kind: GuideEntry['kind']; label: string }[] = [
  { kind: 'error', label: 'JSON error messages' },
  { kind: 'how-to', label: 'JSON and Excel' },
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
    kind: 'how-to',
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
    kind: 'how-to',
  },
];
