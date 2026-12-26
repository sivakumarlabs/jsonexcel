import type { RichText } from '../../shared/tool-guide/tool-guide';
import { HOW_TO_ARTICLES } from './howto-content';

/** One part of a guide section. Everything is rendered as text. */
export type GuideBlock =
  | { kind: 'p'; parts: RichText[] }
  | { kind: 'list'; items: string[] }
  | { kind: 'steps'; items: string[] }
  | { kind: 'example'; caption: string; broken: string; fixed: string; message?: string }
  | { kind: 'code'; caption: string; text: string }
  /** An input and what the tool makes of it, side by side (neutral, unlike broken and fixed). */
  | { kind: 'io'; caption: string; input: string; output: string; inputLabel: string; outputLabel: string }
  | { kind: 'table'; columns: [string, string]; rows: [string, string][] };

export interface GuideArticle {
  slug: string;
  heading: string;
  lead: string;
  /** The short answer at the top. */
  answer: string;
  /** A broken example for "Check it in the Validator", or a tool to open. */
  tryIt: { label: string; path: string; example?: string };
  sections: { title: string; blocks: GuideBlock[] }[];
  faqs: { q: string; a: string }[];
  tools: { label: string; path: string }[];
}

const text = (s: string): RichText => ({ text: s });

export const GUIDE_ARTICLES: Record<string, GuideArticle> = {
  ...HOW_TO_ARTICLES,
  'unexpected-token-in-json': {
    slug: 'unexpected-token-in-json',
    heading: 'Unexpected token in JSON: what it means and how to fix it',
    lead: 'JSON.parse, response.json() and most JSON tools stop at the first character that can’t appear where it is. That character is the “unexpected token”, and the position tells you where it is.',
    answer:
      'The text isn’t valid JSON at the position shown. The usual causes are a trailing comma, single quotes, a key without quotes, a comment, or a web page (HTML) returned where JSON was expected. The position counts characters from the start, beginning at 0.',
    tryIt: {
      label: 'Check this example in the JSON Validator',
      path: '/json-validator',
      example: '{\n  "name": \'Ada\',\n  "tags": ["admin", "editor",],\n}',
    },
    sections: [
      {
        title: 'The message in each browser',
        blocks: [
          {
            kind: 'p',
            parts: [text('The wording depends on where the JSON is parsed. Current Chrome, Edge and Node.js describe what was expected; older versions said “Unexpected token”; Firefox and Safari have their own wording.')],
          },
          {
            kind: 'table',
            columns: ['Where', 'Message'],
            rows: [
              ['Chrome, Edge, Node.js (current)', 'Expected double-quoted property name in JSON at position 8 (line 1 column 9)'],
              ['Chrome, Edge, Node.js (current)', 'Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON'],
              ['Chrome, Edge, Node.js (older)', 'Unexpected token } in JSON at position 8'],
              ['Firefox', 'JSON.parse: expected property name or \'}\' at line 1 column 2 of the JSON data'],
              ['Firefox', 'JSON.parse: unexpected character at line 1 column 1 of the JSON data'],
              ['Safari', 'JSON Parse error: Unrecognized token \'<\''],
            ],
          },
        ],
      },
      {
        title: 'Common causes, with fixes',
        blocks: [
          { kind: 'example', caption: 'A comma after the last item', message: 'Expected double-quoted property name', broken: '{"id": 1, "name": "Ada",}', fixed: '{"id": 1, "name": "Ada"}' },
          { kind: 'example', caption: 'Single quotes (common when copying from JavaScript or Python)', message: 'Expected property name or \'}\'', broken: "{'name': 'Ada'}", fixed: '{"name": "Ada"}' },
          { kind: 'example', caption: 'A key without quotes', message: 'Expected property name or \'}\'', broken: '{name: "Ada"}', fixed: '{"name": "Ada"}' },
          { kind: 'example', caption: 'Comments (allowed in some config files, never in JSON)', message: 'Unexpected token \'/\'', broken: '{\n  // the user\'s id\n  "id": 1\n}', fixed: '{\n  "id": 1\n}' },
          { kind: 'example', caption: 'Values JavaScript has but JSON doesn’t', message: 'Unexpected token \'N\'', broken: '{"score": NaN, "limit": undefined}', fixed: '{"score": null, "limit": null}' },
        ],
      },
      {
        title: '“Unexpected token <” at position 0: a web page, not JSON',
        blocks: [
          {
            kind: 'p',
            parts: [text('A “<” as the very first character means the server sent HTML: an error page, a login page or a 404, usually because the URL is wrong or the request failed. The JSON is fine; the request isn’t. Open the URL in a browser tab to see what comes back, and check the status before parsing.')],
          },
          {
            kind: 'code',
            caption: 'Check the response before reading it as JSON',
            text: 'const res = await fetch(url);\nif (!res.ok) throw new Error(`Request failed: ${res.status}`);\nconst type = res.headers.get("content-type") ?? "";\nif (!type.includes("json")) throw new Error(`Expected JSON, got ${type}`);\nconst data = await res.json();',
          },
        ],
      },
      {
        title: '“[object Object]” or “undefined” is not valid JSON',
        blocks: [
          {
            kind: 'p',
            parts: [text('These come from passing something that isn’t text to JSON.parse. “[object Object]” (older message: “Unexpected token o in JSON at position 1”) means the value is already an object, so it was parsed before: remove the extra JSON.parse. “undefined” (older: “Unexpected token u in JSON at position 0”) means the variable has no value yet, for example a missing field or a response that hasn’t arrived.')],
          },
        ],
      },
      {
        title: 'How to find and fix it',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Find the spot: “position 25” is the 26th character, since counting starts at 0; current browsers also give the line and column.',
              'Look just before that spot too: a missing comma or quote earlier often shows up as an unexpected character a little later.',
              'Paste the text into the JSON Validator. It lists every problem with its line and column, explains it, and offers a fix for trailing commas, single quotes, unquoted keys, comments and NaN.',
              'If the first character is “<”, fix the request instead: the server returned a web page.',
            ],
          },
          { kind: 'p', parts: [text('The Validator runs in your browser, so the JSON you paste is never uploaded. To tidy the fixed JSON, use the '), { text: '', link: { label: 'JSON Formatter', path: '/json-formatter' }, after: '.' }] },
        ],
      },
    ],
    faqs: [
      { q: 'What does “position 0” mean?', a: 'The very first character. When it is “<”, the response is an HTML page, not JSON: check the URL and the response status.' },
      {
        q: 'Why does my file work in my editor but not with JSON.parse?',
        a: 'Many editors and config formats (JSONC, JSON5) allow comments, trailing commas or single quotes. JSON.parse follows the JSON standard strictly and allows none of them.',
      },
      { q: 'Can I make JSON.parse accept trailing commas or comments?', a: 'No. Remove them first, or use the JSON Validator’s automatic fix, which rewrites the text as standard JSON.' },
      { q: 'Is my JSON uploaded when I check it here?', a: 'No. The Validator and Formatter run in your browser and your data is never sent or stored.' },
    ],
    tools: [
      { label: 'JSON Validator', path: '/json-validator' },
      { label: 'JSON Formatter', path: '/json-formatter' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'unexpected-end-of-json-input': {
    slug: 'unexpected-end-of-json-input',
    heading: 'Unexpected end of JSON input: causes and fixes',
    lead: 'This error means the parser reached the end of the text while it still expected more. Most often there was no text at all.',
    answer:
      'The JSON was empty or stopped too early. The most common cause is calling response.json() or JSON.parse() on an empty response or an empty string. Other causes are a file or response cut off partway, or a missing ] or } when editing by hand.',
    tryIt: {
      label: 'Check this example in the JSON Validator',
      path: '/json-validator',
      example: '{\n  "orders": [\n    { "id": 1041, "status": "paid" },\n    { "id": 1042, "status": "pending" }\n',
    },
    sections: [
      {
        title: 'The message in each browser',
        blocks: [
          {
            kind: 'table',
            columns: ['Where', 'Message'],
            rows: [
              ['Chrome, Edge, Node.js', 'Unexpected end of JSON input'],
              ['Firefox', 'JSON.parse: unexpected end of data at line 1 column 1 of the JSON data'],
              ['Safari', 'JSON Parse error: Unexpected EOF'],
            ],
          },
          {
            kind: 'p',
            parts: [text('Current Chrome, Edge and Node.js show “Unexpected end of JSON input” for empty text and for text that stops right after [ , : or a comma. Text that stops after a complete value gets a more specific message, such as “Expected \',\' or \']\' after array element”.')],
          },
        ],
      },
      {
        title: 'An empty response',
        blocks: [
          {
            kind: 'p',
            parts: [text('An API that answers 204 No Content, an error with an empty body, or a request that was cancelled gives no text, and response.json() fails with this error. Read the text first and only parse it when there is some.')],
          },
          {
            kind: 'code',
            caption: 'Handle empty responses',
            text: 'const res = await fetch(url);\nif (!res.ok) throw new Error(`Request failed: ${res.status}`);\nconst body = await res.text();\nconst data = body ? JSON.parse(body) : null;',
          },
        ],
      },
      {
        title: 'An empty string or missing value',
        blocks: [
          {
            kind: 'p',
            parts: [text('JSON.parse("") fails the same way: an empty input field, an empty file, or a value that was never saved. Check for empty text before parsing, and decide what an empty value should mean in your program.')],
          },
        ],
      },
      {
        title: 'Cut-off files and missing brackets',
        blocks: [
          {
            kind: 'example',
            caption: 'A list that is never closed',
            message: 'Unexpected end, or “Expected \',\' or \']\'”',
            broken: '{"orders": [{"id": 1041}, {"id": 1042}',
            fixed: '{"orders": [{"id": 1041}, {"id": 1042}]}',
          },
          {
            kind: 'p',
            parts: [text('If a file was cut off, by an interrupted download, a size limit or a partial copy, the missing part is gone: get the complete file again rather than adding brackets, or you may lose records without noticing. Adding the missing ] or } is the right fix only when the end was simply forgotten.')],
          },
        ],
      },
      {
        title: 'How to find and fix it',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Log the length of the text before parsing it. Zero means an empty response or value, not broken JSON.',
              'For API calls, check the status code and the response in your browser’s developer tools (Network tab).',
              'For files, paste the text into the JSON Validator: it shows which bracket was never closed and where the text stops.',
              'Re-download or re-export a file that was cut off.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Why do I get this error when the request succeeded?', a: 'A successful request can still have an empty body, for example 204 No Content. Read response.text() first and parse only when it isn’t empty.' },
      { q: 'Can I fix a cut-off JSON file by adding brackets?', a: 'It makes the file valid, but the records after the cut are missing. Get the complete file again when you can.' },
      { q: 'Is my JSON uploaded when I check it here?', a: 'No. The Validator runs in your browser and your data is never sent or stored.' },
    ],
    tools: [
      { label: 'JSON Validator', path: '/json-validator' },
      { label: 'JSON Formatter', path: '/json-formatter' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'open-json-file-in-excel': {
    slug: 'open-json-file-in-excel',
    heading: 'How to open a JSON file in Excel',
    lead: 'Excel doesn’t open JSON like a spreadsheet: File → Open treats it as text. You can import it with Power Query, or convert it to an .xlsx file first.',
    answer:
      'In Excel for Windows, use Data → Get Data → From File → From JSON, expand the columns in the Power Query Editor, then Close & Load. For nested data, or to skip the setup, convert the file to .xlsx in your browser and open that.',
    tryIt: { label: 'Convert a JSON file to Excel', path: '/' },
    sections: [
      {
        title: 'With Power Query (Excel for Microsoft 365 and Excel 2016 or later, Windows)',
        blocks: [
          {
            kind: 'steps',
            items: [
              'On the Data tab, choose Get Data → From File → From JSON. In Excel 2016 the menu is Data → New Query → From File → From JSON.',
              'Pick the .json file and choose Import. The Power Query Editor opens.',
              'If the preview shows “List”, choose To Table (under List Tools, Transform), then OK.',
              'Select the expand button (two arrows) in the column header, tick the fields you want and choose OK.',
              'Repeat for columns that show “Record” (nested objects) or “List” (choose Expand to New Rows).',
              'Choose Home → Close & Load. The data arrives as a table on a new sheet; Data → Refresh All reads the file again later.',
            ],
          },
          {
            kind: 'p',
            parts: [text('Excel for Mac and Excel on the web offer fewer Power Query sources, depending on the version. If From JSON isn’t in your menu, convert the file instead.')],
          },
        ],
      },
      {
        title: 'Where Power Query gets awkward',
        blocks: [
          {
            kind: 'list',
            items: [
              'Every nested level is expanded by hand, and each new file with a different shape needs the steps again.',
              'Expanding a list to new rows repeats the parent’s values on every row, so order totals are counted once per item.',
              'A sheet holds at most 1,048,576 rows, and Excel keeps 15 significant digits, so long numeric IDs lose their last digits unless they are text.',
            ],
          },
        ],
      },
      {
        title: 'Convert to .xlsx in your browser',
        blocks: [
          {
            kind: 'p',
            parts: [
              text('The '),
              { text: '', link: { label: 'JSON to Excel converter', path: '/' }, after: ' reads the file in your browser and plans the workbook for you: the main list becomes the first sheet, nested objects become columns such as customer.address.city, and lists inside each record go to their own sheet, linked by a key column such as order_id. You can change each choice, check the preview, and download the .xlsx. The file is never uploaded.' },
            ],
          },
          {
            kind: 'steps',
            items: ['Open the converter and drop your .json file (or paste the JSON).', 'Check the preview of each sheet; open Settings to change how nested data is laid out.', 'Download the .xlsx file and open it in Excel.'],
          },
        ],
      },
      {
        title: 'Or go through CSV',
        blocks: [
          {
            kind: 'p',
            parts: [
              text('For a flat list of records, '),
              { text: '', link: { label: 'JSON to CSV', path: '/json-to-csv' }, after: ' works too, but a CSV holds one table only, and Excel guesses each column’s type when it opens it: leading zeros disappear and long numbers can turn into scientific notation.' },
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Can I double-click a .json file to open it in Excel?', a: 'Excel opens it as text, not as rows and columns. Import it with Get Data → From JSON, or convert it to .xlsx first.' },
      { q: 'Why did my IDs change in Excel?', a: 'Excel keeps 15 significant digits in a number, so longer IDs lose their last digits. Keep them as text.' },
      { q: 'Does this work with large files?', a: 'The converter opens files up to 300 MB in the browser (it warns above 50 MB, since memory depends on your device) and tells you if a sheet would pass Excel’s limit of 1,048,576 rows.' },
      { q: 'Is my file uploaded?', a: 'No. The converter runs in your browser and your data is never sent or stored.' },
    ],
    tools: [
      { label: 'JSON to Excel', path: '/' },
      { label: 'JSON to CSV', path: '/json-to-csv' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'nested-json-to-excel': {
    slug: 'nested-json-to-excel',
    heading: 'How to convert nested JSON to Excel',
    lead: 'A worksheet is a flat grid, but JSON nests objects inside objects and lists inside records. Each nested part needs a decision about where it goes.',
    answer:
      'Flatten nested objects into columns (customer.address.city) and put each list of objects on its own sheet, linked to its parent by a key. That keeps one row per record and works with pivot tables. Repeating the parent row for each item, or keeping the nested part as JSON text in a cell, are the alternatives.',
    tryIt: { label: 'Convert nested JSON to Excel', path: '/' },
    sections: [
      {
        title: 'The example',
        blocks: [
          {
            kind: 'code',
            caption: 'An order with a nested customer, a list of items and a list of tags',
            text: '[\n  {\n    "id": 1041,\n    "customer": { "name": "Ana", "address": { "city": "Leeds" } },\n    "items": [\n      { "sku": "A1", "qty": 2 },\n      { "sku": "B2", "qty": 1 }\n    ],\n    "tags": ["gift", "express"]\n  }\n]',
          },
        ],
      },
      {
        title: 'Nested objects become columns',
        blocks: [
          {
            kind: 'p',
            parts: [text('An object inside a record has one value per field, so its fields fit as extra columns, named by their path: customer.name and customer.address.city. The separator can be a dot, an underscore, a slash or a space. Very deep objects (more than 10 levels) are kept as JSON text instead.')],
          },
          { kind: 'table', columns: ['Column', 'Value'], rows: [['id', '1041'], ['customer.name', 'Ana'], ['customer.address.city', 'Leeds'], ['tags', 'gift; express']] },
        ],
      },
      {
        title: 'Lists of objects: three choices',
        blocks: [
          {
            kind: 'table',
            columns: ['Choice', 'What you get'],
            rows: [
              ['Separate sheet, linked by key', 'An items sheet with order_id, sku and qty. One row per order on the main sheet, one per item on the other: right for pivot tables and totals.'],
              ['One row per item', 'Two rows for order 1041, each repeating id and customer. Easy to filter, but order-level values are counted once per item.'],
              ['Joined into one cell', 'Each item written as JSON text in one cell, separated by “; ”. Nothing is lost and the row count stays the same, but Excel can’t calculate with it.'],
            ],
          },
          {
            kind: 'p',
            parts: [text('Lists of plain values, like tags, are joined into one cell with “; ” by default (or a comma, a pipe or a new line). They can also become one column per item (tags[0], tags[1]), their own sheet, or JSON text. Nested objects can likewise be kept as JSON text in one cell instead of columns.')],
          },
        ],
      },
      {
        title: 'How to do it',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JSON to Excel converter and paste the JSON or drop the file.',
              'It picks the main list and suggests a layout; the preview shows each sheet.',
              'To change it, open Settings: choose how nested objects, lists of objects and lists of values are laid out, then apply.',
              'Download the .xlsx. Linked sheets share the key column, so you can join them with XLOOKUP or a pivot table’s data model.',
            ],
          },
          { kind: 'p', parts: [text('Everything runs in your browser and the file is never uploaded. To look at a nested document before converting it, use the '), { text: '', link: { label: 'JSON Viewer', path: '/json-viewer' }, after: '.' }] },
        ],
      },
    ],
    faqs: [
      { q: 'Which layout is best for pivot tables?', a: 'Separate sheets linked by a key: each sheet has one row per thing it describes, so nothing is counted twice.' },
      { q: 'What key links the sheets?', a: 'The parent’s id when every record has one: an orders list gives an order_id column on the items sheet. Otherwise a row_id column numbers the parent rows, and the other sheet refers to it.' },
      { q: 'Can I flatten everything into one sheet?', a: 'Yes: choose one row per item for lists of objects. Values from the parent then repeat on every item’s row.' },
      { q: 'Is my file uploaded?', a: 'No. The converter runs in your browser and your data is never sent or stored.' },
    ],
    tools: [
      { label: 'JSON to Excel', path: '/' },
      { label: 'Flatten JSON', path: '/flatten-json' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },
};
