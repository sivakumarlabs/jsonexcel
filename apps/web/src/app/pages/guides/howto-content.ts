import type { GuideArticle } from './guides-content';

/*
 * The how-to guides: one task each. Every example output below is what the
 * tool itself produces for that input (generated with the engine), and option
 * names are the tool's own labels, so the guides stay true to the tools.
 */

const UPLOAD = 'Is my data uploaded?';
const NEVER = 'No. The tool runs in your browser and your data is never sent or stored.';

export const HOW_TO_ARTICLES: Record<string, GuideArticle> = {
  // ─── Convert ────────────────────────────────────────────────────────────
  'how-to-convert-json-to-csv': {
    slug: 'how-to-convert-json-to-csv',
    heading: 'How to convert JSON to CSV',
    lead: 'CSV is one flat table, while JSON can nest objects and lists. Converting means choosing a row for each record, a column for each field, and a rule for anything nested.',
    answer:
      'Paste the JSON array or open the .json file in JSON to CSV. Each object becomes a row and each key a column; nested objects become columns such as customer.city, and lists of values are joined into one cell. Pick a delimiter, then download the .csv.',
    tryIt: { label: 'Open JSON to CSV', path: '/json-to-csv' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON to CSV and paste your JSON, or drop a .json file on the box.',
              'Check the preview: one row per object, one column per key.',
              'Choose a delimiter (comma, semicolon, tab or pipe) if your spreadsheet expects one.',
              'Choose how lists are written, under “Arrays of objects” and “Arrays of values”.',
              'Copy the CSV or download the .csv file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Nested objects become columns, and a list of values becomes one cell',
            inputLabel: 'JSON',
            input: `[
  {"id": 1041, "customer": {"name": "Ana", "city": "Leeds"},
   "total": 25.5, "tags": ["gift", "express"]},
  {"id": 1042, "customer": {"name": "Ben", "city": "York"},
   "total": 12, "tags": []}
]`,
            outputLabel: 'CSV',
            output: `id,customer.name,customer.city,total,tags
1041,Ana,Leeds,25.5,gift; express
1042,Ben,York,12,`,
          },
          {
            kind: 'io',
            caption: 'A list of objects as one row per item, with a semicolon delimiter',
            inputLabel: 'JSON',
            input: `[{"id": 1041, "items": [
  {"sku": "A1", "qty": 2},
  {"sku": "B2", "qty": 1}
]}]`,
            outputLabel: 'CSV',
            output: `id;items.sku;items.qty
1041;A1;2
1041;B2;1`,
          },
        ],
      },
      {
        title: 'The options',
        blocks: [
          {
            kind: 'table',
            columns: ['Option', 'What it does'],
            rows: [
              ['Delimiter', 'Comma, semicolon, tab or pipe between values. Excel in many European languages expects a semicolon.'],
              ['Arrays of objects', 'One row per item (the parent’s values repeat), one cell joined, or JSON text in one cell.'],
              ['Arrays of values', 'Joined with “; ” in one cell, one column per item (tags[0], tags[1]), or JSON text.'],
              ['Add UTF-8 BOM', 'Adds a marker at the start of the file so older Excel versions read accented letters correctly.'],
            ],
          },
          {
            kind: 'p',
            parts: [
              { text: 'For several linked tables instead of one, such as orders and their items, convert to Excel with the ' },
              { text: '', link: { label: 'JSON to Excel converter', path: '/' }, after: ', which puts each list on its own sheet.' },
            ],
          },
        ],
      },
      {
        title: 'Common problems',
        blocks: [
          {
            kind: 'list',
            items: [
              'Accents look wrong in Excel: turn on “Add UTF-8 BOM” and download again.',
              'Everything lands in one column in Excel: your Excel expects a different delimiter, usually a semicolon.',
              'A cell starts with an apostrophe: text beginning with =, +, - or @ could run as a formula in a spreadsheet, so an apostrophe keeps it plain text. Numbers are never changed.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Can I convert JSON Lines (NDJSON) to CSV?', a: 'Yes. Paste or open a file with one JSON object per line, and each line becomes a row.' },
      { q: 'What if my JSON isn’t an array?', a: 'The converter finds the main list inside it, such as the orders in {"orders": [...]}, and turns that into rows.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON to CSV', path: '/json-to-csv' },
      { label: 'JSON to Excel', path: '/' },
      { label: 'Flatten JSON', path: '/flatten-json' },
    ],
  },

  'how-to-convert-csv-to-json': {
    slug: 'how-to-convert-csv-to-json',
    heading: 'How to convert CSV to JSON',
    lead: 'A CSV file is text: every value is a string until something decides otherwise. Converting it well means finding the header, the delimiter and the real type of each value.',
    answer:
      'Paste the CSV or open the file in CSV to JSON. The delimiter and header row are detected; each row becomes an object keyed by the header, and numbers and true/false become real JSON values while values like postcodes with leading zeros stay text.',
    tryIt: { label: 'Open CSV to JSON', path: '/csv-to-json' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open CSV to JSON and paste the CSV or TSV, or drop the file on the box.',
              'Check the detected delimiter and header row; change them if needed.',
              'Leave “Detect numbers and booleans” on for typed values, or turn it off to keep everything as text.',
              'Copy the JSON or download the .json file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Numbers and booleans are typed; the leading zero in 01234 is kept',
            inputLabel: 'CSV',
            input: `id,name,active,joined,zip
1,Ana,true,2024-03-01,01234
2,Ben,false,2024-05-12,90210`,
            outputLabel: 'JSON',
            output: `[
  {
    "id": 1,
    "name": "Ana",
    "active": true,
    "joined": "2024-03-01",
    "zip": "01234"
  },
  {
    "id": 2,
    "name": "Ben",
    "active": false,
    "joined": "2024-05-12",
    "zip": 90210
  }
]`,
          },
          {
            kind: 'p',
            parts: [
              { text: 'Note that 90210 became a number while 01234 stayed text, because a number can’t keep a leading zero. If a column must stay text in every row, such as postcodes or phone numbers, turn off “Detect numbers and booleans”.' },
            ],
          },
        ],
      },
      {
        title: 'The options',
        blocks: [
          {
            kind: 'table',
            columns: ['Option', 'What it does'],
            rows: [
              ['Delimiter', 'Detect (from the first lines), or comma, semicolon, tab or pipe.'],
              ['Header row', 'Auto uses a first row of unique, non-numeric labels; Yes or No forces it. Without a header each row becomes a list of values.'],
              ['Detect numbers and booleans', 'Turns 42, 3.5, true and false into JSON values. Values with leading zeros stay text.'],
              ['Trim spaces', 'Removes spaces around each value.'],
              ['Indent', '2 spaces, 4 spaces or tabs in the JSON.'],
            ],
          },
        ],
      },
      {
        title: 'Common problems',
        blocks: [
          {
            kind: 'list',
            items: [
              'Decimal commas from European Excel, like 2,50 in a semicolon file, are kept as text, since 2,50 isn’t a JSON number. Replace the commas with dots first if you need numbers.',
              'A value with commas, quotes or line breaks must be in double quotes in the CSV; quotes inside it are written twice (""). Such values are read as one value, as spreadsheets do.',
              'Everything is in one key: the delimiter is wrong. Choose it instead of Detect.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'What if my file has no header row?', a: 'Set “Header row” to No and each row becomes an array of values instead of an object.' },
      { q: 'Can it read files exported from Excel?', a: 'Yes. Save as CSV (or CSV UTF-8) in Excel; semicolon files from European versions are detected automatically. For .xlsx files use Excel to JSON instead.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'CSV to JSON', path: '/csv-to-json' },
      { label: 'Excel to JSON', path: '/excel-to-json' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'how-to-convert-excel-to-json': {
    slug: 'how-to-convert-excel-to-json',
    heading: 'How to convert Excel to JSON',
    lead: 'Each row of a sheet becomes an object, and the first row gives the keys. Dates need care, because Excel stores them as numbers and only the cell format makes them dates.',
    answer:
      'Drop the .xlsx file on Excel to JSON. The first sheet becomes a list of objects keyed by the header row; pick another sheet or “All sheets”, choose how dates are written, then copy the JSON or download it.',
    tryIt: { label: 'Open Excel to JSON', path: '/excel-to-json' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open Excel to JSON and drop an .xlsx file on it, or choose the file.',
              'Pick the sheet, or “All sheets” for one object with a list per sheet name.',
              'Check “First row is the header”; turn it off if the sheet starts with data.',
              'Choose Dates: ISO text (2024-02-29) or Excel serial numbers.',
              'Copy the JSON or download the .json file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'A sheet named People with a header row',
            inputLabel: 'Sheet',
            input: `Name | Score
Ana  | 91
Ben  | 78.5`,
            outputLabel: 'JSON',
            output: `[
  {
    "Name": "Ana",
    "Score": 91
  },
  {
    "Name": "Ben",
    "Score": 78.5
  }
]`,
          },
          {
            kind: 'p',
            parts: [{ text: 'With “All sheets”, the result is one object with a key for each sheet name, such as {"People": [...], "Orders": [...]}.' }],
          },
        ],
      },
      {
        title: 'Dates and other values',
        blocks: [
          {
            kind: 'list',
            items: [
              'Cells formatted as dates become ISO text with “ISO text”, or stay as Excel’s day numbers with “Excel serial numbers”.',
              'Numbers stay numbers and text stays text, as Excel stored them; formulas give their last calculated value.',
              'Empty cells become null, so every object has the same keys.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Which files can it read?', a: 'Excel workbooks (.xlsx), including files saved by Google Sheets, Numbers or LibreOffice as .xlsx. Old .xls and .ods files need saving as .xlsx first.' },
      { q: 'Can I convert every sheet at once?', a: 'Yes. Choose “All sheets” and the JSON is one object with a key for each sheet name.' },
      { q: UPLOAD, a: 'No. The workbook is opened in your browser and never leaves your device.' },
    ],
    tools: [
      { label: 'Excel to JSON', path: '/excel-to-json' },
      { label: 'CSV to JSON', path: '/csv-to-json' },
      { label: 'JSON Schema Generator', path: '/json-schema-generator' },
    ],
  },

  'how-to-convert-json-to-sql': {
    slug: 'how-to-convert-json-to-sql',
    heading: 'How to convert JSON to SQL',
    lead: 'Loading JSON into a database means a table for the records, a column type for each field, and somewhere to put nested lists.',
    answer:
      'Paste the JSON into JSON to SQL and pick your database: PostgreSQL, MySQL, SQLite or SQL Server. You get CREATE TABLE statements with types from the values and batched INSERT statements; lists of objects inside each record become a linked table with a foreign key.',
    tryIt: { label: 'Open JSON to SQL', path: '/json-to-sql' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON to SQL and paste the JSON or open the file.',
              'Choose the Database, so quotes, types and true/false values match it.',
              'Set the Table name; it comes from the data (such as orders) when there is one.',
              'Choose Nested lists: Linked tables, or a JSON column in the parent table.',
              'Untick CREATE TABLE if the table already exists, then copy or download the .sql file.',
            ],
          },
        ],
      },
      {
        title: 'Example (PostgreSQL)',
        blocks: [
          {
            kind: 'io',
            caption: 'An order with a list of items becomes two linked tables',
            inputLabel: 'JSON',
            input: `{"orders": [
  {"id": 1041, "customer": "Ana", "paid": true,
   "items": [
     {"sku": "A1", "qty": 2},
     {"sku": "B2", "qty": 1}
   ]}
]}`,
            outputLabel: 'SQL',
            output: `CREATE TABLE "orders" (
  "id" INTEGER NOT NULL,
  "customer" TEXT,
  "paid" BOOLEAN,
  PRIMARY KEY ("id")
);

CREATE TABLE "order_items" (
  "order_id" INTEGER,
  "sku" TEXT,
  "qty" INTEGER,
  FOREIGN KEY ("order_id") REFERENCES "orders" ("id")
);

INSERT INTO "orders" ("id", "customer", "paid") VALUES
  (1041, 'Ana', TRUE);

INSERT INTO "order_items" ("order_id", "sku", "qty") VALUES
  (1041, 'A1', 2),
  (1041, 'B2', 1);`,
          },
          {
            kind: 'p',
            parts: [{ text: 'For MySQL the same data uses backticks around names and VARCHAR(255) for text; SQL Server uses [brackets], NVARCHAR(255), N\'…\' strings and BIT for true/false.' }],
          },
        ],
      },
      {
        title: 'Types, dates and big numbers',
        blocks: [
          {
            kind: 'list',
            items: [
              'Column types come from the values: whole numbers INTEGER (or BIGINT), decimals a decimal or floating type, true/false BOOLEAN (BIT in SQL Server), other values text.',
              'ISO dates such as 2024-05-01 become DATE, and date-times a timestamp type. SQLite has no date type and keeps the text; MySQL’s DATETIME has no time zone, so times with Z or an offset are converted to UTC.',
              'Whole numbers too large to store exactly stay as text with every digit, and a note says so.',
              'Column names are the snake_case form of your keys, and names that are SQL keywords, like order or user, are always quoted.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Can I insert into a table that already exists?', a: 'Yes. Untick CREATE TABLE to get only the INSERT statements, and set the table name to match yours.' },
      { q: 'How many rows go in one INSERT?', a: 'Choose 1, 100 or 1,000 rows per statement. SQL Server accepts at most 1,000 rows in one INSERT … VALUES, so larger batches are split.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON to SQL', path: '/json-to-sql' },
      { label: 'JSON to CSV', path: '/json-to-csv' },
      { label: 'JSON Schema Generator', path: '/json-schema-generator' },
    ],
  },

  'how-to-convert-json-to-yaml': {
    slug: 'how-to-convert-json-to-yaml',
    heading: 'How to convert JSON to YAML',
    lead: 'YAML is the usual format for configuration files such as Kubernetes manifests and Docker Compose. It replaces braces and quotes with indentation, which means some text values need quotes so they keep their meaning.',
    answer:
      'Paste the JSON into JSON to YAML. You get block-style YAML with your chosen indentation; text that YAML would read as something else, like "no", "1.10" or a date, is quoted so it stays text, and numbers keep every digit.',
    tryIt: { label: 'Open JSON to YAML', path: '/json-to-yaml' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON to YAML and paste the JSON or open the file.',
              'Choose the Indent and how Lists sit: indented under their key, or aligned with it.',
              'Turn on “Start with ---” if the file will hold several documents.',
              'Copy the YAML or download the .yaml file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: '"no" and "1.10" are text in the JSON, so they are quoted in the YAML',
            inputLabel: 'JSON',
            input: `{
  "name": "web",
  "replicas": 3,
  "debug": "no",
  "version": "1.10",
  "ports": [80, 443],
  "env": {"TZ": "UTC"}
}`,
            outputLabel: 'YAML',
            output: `name: web
replicas: 3
debug: "no"
version: "1.10"
ports:
  - 80
  - 443
env:
  TZ: UTC`,
          },
          {
            kind: 'p',
            parts: [{ text: 'Without the quotes, some YAML readers would load debug as false and version as the number 1.1. Everything that can safely stay bare is left bare.' }],
          },
        ],
      },
      {
        title: 'The options',
        blocks: [
          {
            kind: 'table',
            columns: ['Option', 'What it does'],
            rows: [
              ['Indent', '2 or 4 spaces. YAML doesn’t allow tabs for indentation.'],
              ['Lists', 'Indented under key, or aligned with key (common in Kubernetes examples).'],
              ['Quote all text', 'Puts every string in quotes, for readers that are strict about types.'],
              ['Multi-line text as blocks', 'Writes text with line breaks as a | block instead of one quoted line.'],
              ['Start with ---', 'Adds the document start marker.'],
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Is JSON already valid YAML?', a: 'Almost always: YAML 1.2 is a superset of JSON. But block-style YAML, with indentation instead of braces, is what people expect in configuration files, and that is what the tool writes.' },
      { q: 'Can it convert YAML back to JSON?', a: 'Not yet. The page converts JSON to YAML.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON to YAML', path: '/json-to-yaml' },
      { label: 'JSON Formatter', path: '/json-formatter' },
      { label: 'JSON Validator', path: '/json-validator' },
    ],
  },

  'how-to-generate-typescript-from-json': {
    slug: 'how-to-generate-typescript-from-json',
    heading: 'How to generate TypeScript types from JSON',
    lead: 'Writing interfaces for an API response by hand is slow and easy to get wrong. A JSON sample already shows the shape: the tool reads it and writes the declarations.',
    answer:
      'Paste a sample response into JSON to TypeScript. You get an interface (or type) per object, named after its key; fields missing from some list items are marked optional, null and mixed values become unions, and identical objects share one declaration.',
    tryIt: { label: 'Open JSON to TypeScript', path: '/json-to-typescript' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON to TypeScript and paste a JSON sample, ideally a list with several items.',
              'Set the Root name, such as Order or ApiResponse.',
              'Choose to declare an interface or a type, and whether to Export and make fields Readonly.',
              'Copy the TypeScript or download the .ts file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'admin is missing from the first user, so it is optional; email is sometimes null',
            inputLabel: 'JSON',
            input: `{"users": [
  {"id": 1, "name": "Ana",
   "email": "ana@example.com"},
  {"id": 2, "name": "Ben",
   "email": null, "admin": true}
]}`,
            outputLabel: 'TypeScript',
            output: `export interface Root {
  users: User[];
}

export interface User {
  id: number;
  name: string;
  email: string | null;
  admin?: boolean;
}`,
          },
          {
            kind: 'p',
            parts: [{ text: 'The list users gives the interface User, a singular name. Names that would hide a built-in type, such as Date or Record, get their parent’s name in front.' }],
          },
        ],
      },
      {
        title: 'Getting good types',
        blocks: [
          {
            kind: 'list',
            items: [
              'Use a sample with several list items: a field is only optional if it is missing from at least one of them.',
              'Dates are typed string, because JSON has no date type and JSON.parse returns the text as written.',
              'Integers beyond 9,007,199,254,740,991 are typed number with a warning, since JSON.parse rounds them; send exact IDs as strings.',
              'The types describe the data but don’t check it at runtime. To check data as it arrives, validate it against a JSON Schema.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Should I use interface or type?', a: 'Either describes JSON. Interfaces can be extended and merged, and many style guides prefer them for object shapes; type aliases are needed for unions. Pick the one your codebase uses.' },
      { q: 'Can I generate a JSON Schema instead?', a: 'Yes, with the JSON Schema Generator, which also checks data at runtime with a validator.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON to TypeScript', path: '/json-to-typescript' },
      { label: 'JSON Schema Generator', path: '/json-schema-generator' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'how-to-convert-json-to-xml': {
    slug: 'how-to-convert-json-to-xml',
    heading: 'How to convert JSON to XML',
    lead: 'XML needs one root element, names that are valid tags, and a decision about which values are attributes. JSON has none of these, so the converter follows a few simple rules.',
    answer:
      'Paste the JSON into JSON to XML. An object with one key uses that key as the root (otherwise everything goes inside the root name you choose), keys starting with @ become attributes, and each item of a list becomes a repeated element named after the list’s key.',
    tryIt: { label: 'Open JSON to XML', path: '/json-to-xml' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON to XML and paste the JSON or open the file.',
              'Set the Root element and Item element names if the defaults (root and item) don’t suit.',
              'Choose which keys become attributes: those starting with @, - or _.',
              'Choose the indentation or none (minify), and whether to add the XML declaration.',
              'Copy the XML or download the .xml file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: '@id becomes an attribute; each item of items becomes an <items> element',
            inputLabel: 'JSON',
            input: `{"order": {
  "@id": "1041",
  "customer": "Ana",
  "items": [
    {"sku": "A1", "qty": 2},
    {"sku": "B2", "qty": 1}
  ]
}}`,
            outputLabel: 'XML',
            output: `<?xml version="1.0" encoding="UTF-8"?>
<order id="1041">
  <customer>Ana</customer>
  <items>
    <sku>A1</sku>
    <qty>2</qty>
  </items>
  <items>
    <sku>B2</sku>
    <qty>1</qty>
  </items>
</order>`,
          },
          {
            kind: 'p',
            parts: [{ text: 'XML has no list type: repeated elements with the same name are the list. To get <item> elements inside <items>, name the key in the JSON accordingly, for example "items": {"item": [...]}.' }],
          },
        ],
      },
    ],
    faqs: [
      { q: 'How are top-level arrays written?', a: 'Each item becomes an element named with the “Item element” option (item by default), inside the root.' },
      { q: 'Are numbers kept exactly?', a: 'Long numbers such as IDs keep every digit. Trailing zeros after a decimal point are not kept (98.00 is written as 98), so put amounts in quotes if the exact text matters.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON to XML', path: '/json-to-xml' },
      { label: 'XML to JSON', path: '/xml-to-json' },
      { label: 'XML Viewer', path: '/xml-viewer' },
    ],
  },

  'how-to-convert-xml-to-json': {
    slug: 'how-to-convert-xml-to-json',
    heading: 'How to convert XML to JSON',
    lead: 'XML has attributes, repeated elements and text mixed with children, none of which JSON has. The converter maps each to a convention you can choose.',
    answer:
      'Paste the XML into XML to JSON. Attributes become keys starting with @, repeated elements become arrays, an element with both attributes and text keeps the text under #text, and numbers and booleans are typed unless you turn that off.',
    tryIt: { label: 'Open XML to JSON', path: '/xml-to-json' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open XML to JSON and paste the XML or open the file.',
              'Choose “Attributes as”: @id, _id or id.',
              'Choose Arrays: only for repeated elements, or for every element, so the shape doesn’t change when a list has one item.',
              'Decide on namespaces (“Remove prefixes”, “Drop xmlns”) and typed values (“Detect numbers and booleans”).',
              'Copy the JSON or download the .json file.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Repeated <item> elements become an array; attribute and text sit side by side',
            inputLabel: 'XML',
            input: `<order id="1041">
  <customer>Ana</customer>
  <item sku="A1">2</item>
  <item sku="B2">1</item>
</order>`,
            outputLabel: 'JSON',
            output: `{
  "order": {
    "@id": 1041,
    "customer": "Ana",
    "item": [
      {"@sku": "A1", "#text": 2},
      {"@sku": "B2", "#text": 1}
    ]
  }
}`,
          },
          {
            kind: 'p',
            parts: [{ text: 'With “Detect numbers and booleans” on, 1041 and 2 became numbers. Values with leading zeros or more than 15 digits stay text, and 120.50 would become 120.5: turn the option off to keep every value exactly as written.' }],
          },
        ],
      },
    ],
    faqs: [
      { q: 'What happens to namespaces?', a: 'Names keep their prefix (soap:Body) unless you choose “Remove prefixes”. The xmlns declarations are left out by default; turn off “Drop xmlns” to keep them as attributes.' },
      { q: 'Are comments kept?', a: 'No. JSON has no place for comments or processing instructions, so they are left out. CDATA becomes ordinary text.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'XML to JSON', path: '/xml-to-json' },
      { label: 'XML to Excel', path: '/xml-to-excel' },
      { label: 'JSON to XML', path: '/json-to-xml' },
    ],
  },

  'how-to-convert-xml-to-excel': {
    slug: 'how-to-convert-xml-to-excel',
    heading: 'How to convert XML to Excel',
    lead: 'Most XML exports are a list of repeating elements, such as <order> or <product>. Each of those is a row; its attributes and child elements are the columns.',
    answer:
      'Paste or open the XML in XML to Excel. The largest list of repeating elements becomes the rows, attributes and children become columns, nested lists go to their own linked sheets, and numbers and ISO dates become real Excel cells. Download .xlsx or CSV.',
    tryIt: { label: 'Open XML to Excel', path: '/xml-to-excel' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open XML to Excel and paste the XML or drop the file.',
              'Check the preview: which element became the rows, and the columns found.',
              'Choose the Format: Excel (.xlsx) or CSV.',
              'Choose “Remove namespace prefixes” and “Detect numbers and booleans” as needed.',
              'Download the file, or open it in the converter to change sheets and columns.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Each <order> becomes a row; the id attribute becomes the @id column',
            inputLabel: 'XML',
            input: `<orders>
  <order id="1041">
    <customer>Ana</customer>
    <total>25.50</total>
  </order>
  <order id="1042">
    <customer>Ben</customer>
    <total>12</total>
  </order>
</orders>`,
            outputLabel: 'Sheet “order”',
            output: `@id  | customer | total
1041 | Ana      | 25.5
1042 | Ben      | 12`,
          },
          {
            kind: 'p',
            parts: [{ text: 'The totals are number cells, so Excel can sum them. Values with leading zeros, like postcodes, stay text.' }],
          },
        ],
      },
      {
        title: 'Changing the layout',
        blocks: [
          {
            kind: 'p',
            parts: [
              { text: '“Customize in the converter” opens the same data in the ' },
              { text: '', link: { label: 'JSON to Excel converter', path: '/' }, after: ', where you can rename sheets, hide or reorder columns and choose how nested lists are laid out.' },
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Which element becomes the rows?', a: 'The largest list of repeating elements. Other repeating elements inside each row go to their own sheets, linked by row number.' },
      { q: 'How large can the file be?', a: 'It depends on your device’s memory; files of tens of megabytes work on a typical laptop. Excel’s limit of 1,048,576 rows per sheet is reported, never silently cut.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'XML to Excel', path: '/xml-to-excel' },
      { label: 'XML to JSON', path: '/xml-to-json' },
      { label: 'JSON to Excel', path: '/' },
    ],
  },

  // ─── View and check ─────────────────────────────────────────────────────
  'how-to-format-json': {
    slug: 'how-to-format-json',
    heading: 'How to format JSON',
    lead: 'Formatting changes only the whitespace: pretty printing adds line breaks and indentation so people can read it, and minifying removes them so it is smaller to send.',
    answer:
      'Paste the JSON into the JSON Formatter, choose Pretty print and an indentation (2 spaces, 4 spaces or tabs), or Minify. Turn on “Sort keys A–Z” to order keys. Values never change: numbers keep every digit and escapes stay as written.',
    tryIt: { label: 'Open the JSON Formatter', path: '/json-formatter' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JSON Formatter and paste the JSON, or open a file.',
              'Choose Pretty print with an Indent, or Minify.',
              'Optionally turn on “Sort keys A–Z”, or “Format on paste” to format as soon as you paste.',
              'Copy the result or download it. If the JSON isn’t valid, the problems are listed with their line and a fix.',
            ],
          },
        ],
      },
      {
        title: 'Examples',
        blocks: [
          {
            kind: 'io',
            caption: 'Pretty print with 2 spaces',
            inputLabel: 'Input',
            input: `{"id":1041,"tags":["gift","express"],"customer":{"name":"Ana"}}`,
            outputLabel: 'Formatted',
            output: `{
  "id": 1041,
  "tags": [
    "gift",
    "express"
  ],
  "customer": {
    "name": "Ana"
  }
}`,
          },
          {
            kind: 'io',
            caption: 'Sort keys A–Z, at every level',
            inputLabel: 'Input',
            input: `{"b": 1, "a": {"d": 2, "c": 3}}`,
            outputLabel: 'Sorted',
            output: `{
  "a": {
    "c": 3,
    "d": 2
  },
  "b": 1
}`,
          },
        ],
      },
      {
        title: 'Which indentation?',
        blocks: [
          {
            kind: 'p',
            parts: [{ text: 'Use what your project already uses. Two spaces is the most common for JSON and keeps deep nesting readable; tabs let each reader choose their own width. Minify for API requests and storage, where nobody reads it.' }],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Does formatting change my data?', a: 'No. Only whitespace changes, plus key order if you choose to sort keys. Numbers keep every digit and string escapes stay exactly as they were.' },
      { q: 'Can I format JSON Lines (NDJSON)?', a: 'The formatter expects one JSON value. To work with JSON Lines, open the file in the JSON to Excel converter or the JSON Viewer, which read one record per line.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON Formatter', path: '/json-formatter' },
      { label: 'JSON Validator', path: '/json-validator' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'how-to-validate-json': {
    slug: 'how-to-validate-json',
    heading: 'How to validate JSON and fix errors',
    lead: 'Valid JSON follows strict rules: double quotes only, no trailing commas, no comments. Text that works as a JavaScript object can still be invalid JSON.',
    answer:
      'Paste the text into the JSON Validator. It lists every problem with its line and column, explains what is wrong and offers a fix for each; “Fix all automatically” repairs common mistakes in one go. Check the result, because a repair is a best guess.',
    tryIt: { label: 'Open the JSON Validator', path: '/json-validator' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JSON Validator and paste the JSON, or upload a file.',
              'Read the list: each problem shows its line and column, a title and what it means.',
              'Click a problem to go to its line, and apply its fix, or use “Fix all automatically”.',
              'When it says the JSON is valid, format it or explore it as a tree.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'example',
            caption: 'Two problems found: single quotes (line 2) and a trailing comma (line 3)',
            broken: `{
  "name": 'Ana',
  "tags": ["a", "b",]
}`,
            fixed: `{
  "name": "Ana",
  "tags": ["a", "b"]
}`,
          },
          {
            kind: 'table',
            columns: ['Problem', 'Fix offered'],
            rows: [
              ['Single quotes around a string (line 2, column 11)', 'Use double quotes'],
              ['Trailing comma before closing bracket (line 3, column 20)', 'Remove comma'],
            ],
          },
        ],
      },
      {
        title: 'What gets fixed automatically',
        blocks: [
          {
            kind: 'list',
            items: [
              'Single quotes and keys without quotes.',
              'Trailing commas and missing commas.',
              'Comments, which JSON doesn’t allow.',
              'Python values such as True, False and None, turned into true, false and null.',
              'Unclosed brackets at the end of the text. If the file was cut off, the missing records are still gone: get the complete file when you can.',
            ],
          },
          {
            kind: 'p',
            parts: [
              { text: 'For what a specific error message means, see ' },
              { text: '', link: { label: 'Unexpected token in JSON', path: '/guides/unexpected-token-in-json' }, after: ' and ' },
              { text: '', link: { label: 'Unexpected end of JSON input', path: '/guides/unexpected-end-of-json-input' }, after: '.' },
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Does it check against a JSON Schema?', a: 'This tool checks syntax. To check the data itself (required keys, types, allowed values), use the JSON Schema Validator.' },
      { q: 'Why does my JSON fail when it works in JavaScript?', a: 'JavaScript object literals allow single quotes, unquoted keys, trailing commas and comments. JSON allows none of these.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON Validator', path: '/json-validator' },
      { label: 'JSON Formatter', path: '/json-formatter' },
      { label: 'JSON Schema Validator', path: '/json-schema-validator' },
    ],
  },

  'how-to-view-a-large-json-file': {
    slug: 'how-to-view-a-large-json-file',
    heading: 'How to view a large JSON file',
    lead: 'A text editor shows a big JSON file as an endless wall of brackets. A tree view lets you open only the parts you need, search the rest and see where each value sits.',
    answer:
      'Open the file in the JSON Viewer. It shows a collapsible tree you can search by key or value; selecting a value shows its path, and you can copy the value or the path. Files of tens of megabytes work well on a typical laptop.',
    tryIt: { label: 'Open the JSON Viewer', path: '/json-viewer' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JSON Viewer and choose “Open file”, or paste the JSON.',
              'Expand the parts you need, or use “Expand all” and “Collapse all”.',
              'Search for a key or value; matches are highlighted and you can step through them.',
              'Select a value to see its path; copy the value or the path for code or a JSONPath query.',
              'Use the Table tab to see a list of records as rows and columns.',
            ],
          },
        ],
      },
      {
        title: 'Keyboard shortcuts in the tree',
        blocks: [
          {
            kind: 'table',
            columns: ['Key', 'Action'],
            rows: [
              ['↑ ↓', 'Move between rows'],
              ['→', 'Expand'],
              ['←', 'Collapse, or jump to the parent'],
              ['Home, End', 'First and last row'],
              ['C', 'Copy the value'],
              ['P', 'Copy the path'],
            ],
          },
        ],
      },
      {
        title: 'How large is too large?',
        blocks: [
          {
            kind: 'p',
            parts: [{ text: 'It depends on your device’s memory, since the whole file is read in your browser. Above 50 MB you’ll see a warning, and files over 300 MB are refused because browsers can’t reliably hold them. Files with one JSON value per line (JSON Lines) open as a list, one item per line.' }],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Can I get a jq or JSONPath expression for a value?', a: 'Yes. Select the value and copy its path; JSONPath Query runs such paths and filters against the whole document.' },
      { q: 'What if the file isn’t valid JSON?', a: 'The viewer shows the problems with their line and column. Fix them in the JSON Validator, then open the file again.' },
      { q: UPLOAD, a: 'No. The file is read and explored in your browser, never sent to a server, and cleared from memory when you leave the page.' },
    ],
    tools: [
      { label: 'JSON Viewer', path: '/json-viewer' },
      { label: 'JSONPath Query', path: '/jsonpath' },
      { label: 'JSON to Excel', path: '/' },
    ],
  },

  'how-to-compare-two-json-files': {
    slug: 'how-to-compare-two-json-files',
    heading: 'How to compare two JSON files',
    lead: 'A text diff reports every moved key and changed indent. Comparing the parsed data shows only what really changed: values added, removed or different.',
    answer:
      'Paste one document on each side of JSON Compare and click Compare (or press Ctrl+Enter). Both are shown side by side with removed lines in red, added in green and changed in amber; key order and formatting are ignored, and list items are matched by id when they have one.',
    tryIt: { label: 'Open JSON Compare', path: '/json-compare' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON Compare and paste the original on the left and the changed version on the right, or open a file on each side.',
              'Choose how list items are matched: by id when possible, or by position.',
              'Click Compare. The differences are listed with their path, and both documents appear side by side.',
              'Click a difference to jump to it. Use Full screen for long documents.',
              'Copy or download the report as JSON. After editing, click Compare again.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Two documents with one value changed in a list item',
            inputLabel: 'Original',
            input: `{"id": 1041, "status": "paid",
 "items": [{"sku": "A1", "qty": 2}],
 "coupon": "WELCOME10"}`,
            outputLabel: 'Changed',
            output: `{"id": 1041, "status": "shipped",
 "items": [{"sku": "A1", "qty": 3}],
 "tracking": "1Z999"}`,
          },
          {
            kind: 'table',
            columns: ['Difference', 'Path'],
            rows: [
              ['Removed "WELCOME10"', '$.coupon'],
              ['Added "1Z999"', '$.tracking'],
              ['Changed "paid" → "shipped"', '$.status'],
              ['Changed 2 → 3', '$.items[0].qty'],
            ],
          },
          { kind: 'p', parts: [{ text: 'The items were matched by their sku, so qty is reported as a change in the same item, not as one item removed and another added.' }] },
        ],
      },
    ],
    faqs: [
      { q: 'Are 1 and 1.0 the same?', a: 'Yes, they are the same JSON number. But 1 and "1" are different: one is a number, the other a string.' },
      { q: 'Can I compare large files?', a: 'Yes. The comparison runs in a background thread; the first 5,000 changes are listed, and the counts include every change.' },
      { q: UPLOAD, a: 'No. Both documents are compared on your device and never sent anywhere.' },
    ],
    tools: [
      { label: 'JSON Compare', path: '/json-compare' },
      { label: 'JSON Formatter', path: '/json-formatter' },
      { label: 'XML Compare', path: '/xml-compare' },
    ],
  },

  'how-to-decode-a-jwt': {
    slug: 'how-to-decode-a-jwt',
    heading: 'How to decode a JWT',
    lead: 'A JSON Web Token has three parts separated by dots: a header, a payload of claims, and a signature. The first two are base64url-encoded JSON, so anyone can read them; only the signature proves who made the token.',
    answer:
      'Paste the token, with or without “Bearer”, into the JWT Decoder. It shows the header and payload as JSON and the times of exp, iat and nbf in readable form. To check the signature, enter the shared secret (HS256…) or the public key as PEM or JWK.',
    tryIt: { label: 'Open the JWT Decoder', path: '/jwt-decoder' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JWT Decoder and paste the token.',
              'Read the header (the algorithm, alg) and the payload (the claims).',
              'Check the times: issued at, not before and expires are shown as dates, with whether the token has expired.',
              'To verify, enter the secret (turn on “Secret is base64” if it is), or paste the public key as PEM, a JWK or a JWK set.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'A token signed with HS256, and what it decodes to',
            inputLabel: 'Token',
            input: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
.eyJzdWIiOiIxMjM0IiwibmFtZSI6IkFuYSIsImlh
dCI6MTc2NzIyNTYwMCwiZXhwIjoxNzY3MjI5MjAwfQ
.KlJj5XQUZI5uCn-Pk80k25IFRkmpa1r1N23QJnVU2TI`,
            outputLabel: 'Header and payload',
            output: `{
  "alg": "HS256",
  "typ": "JWT"
}
{
  "sub": "1234",
  "name": "Ana",
  "iat": 1767225600,
  "exp": 1767229200
}`,
          },
          {
            kind: 'p',
            parts: [{ text: 'iat is 1 January 2026, 00:00 UTC, and exp one hour later. The token above is split over lines only to fit here; paste it as one line. Its signature is valid with the secret my-secret.' }],
          },
        ],
      },
      {
        title: 'Reading the result safely',
        blocks: [
          {
            kind: 'list',
            items: [
              'Decoding is not verifying: anyone can create a token with any payload. Only a valid signature with the right key shows it is genuine.',
              '“Invalid signature” usually means a different secret or key, “Secret is base64” set the wrong way, or a changed header or payload.',
              'alg “none” means unsigned. A server must never accept such a token, and the decoder warns about it.',
              'Encrypted tokens (JWE, five parts) can’t be read without the recipient’s private key; only their header is shown.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Which algorithms can it verify?', a: 'HS256, HS384 and HS512 with a secret; RS256–RS512, PS256–PS512, ES256–ES512 and EdDSA (Ed25519) with a public key in PEM or JWK form, including a JWK set, where the key is picked by the token’s kid.' },
      { q: 'Can it fetch the key from a JWKS URL?', a: 'No. Nothing is fetched, so the page never contacts another site. Open the JWKS URL yourself and paste its contents.' },
      { q: 'Is it safe to paste a real token?', a: 'The token and keys stay in your browser and are never sent. Even so, treat a live token like a password and prefer expired or test tokens.' },
    ],
    tools: [
      { label: 'JWT Decoder', path: '/jwt-decoder' },
      { label: 'JSON Viewer', path: '/json-viewer' },
      { label: 'JSON Formatter', path: '/json-formatter' },
    ],
  },

  'how-to-validate-json-against-a-schema': {
    slug: 'how-to-validate-json-against-a-schema',
    heading: 'How to validate JSON against a JSON Schema',
    lead: 'Valid JSON can still be wrong data: a missing email, an age written as text. A JSON Schema describes what the data must contain, and a validator checks it.',
    answer:
      'Paste the data on one side of the JSON Schema Validator and the schema on the other. Each problem is listed with where it is in the data (such as $.age), the schema rule it breaks and its line; the draft is read from the schema’s $schema keyword.',
    tryIt: { label: 'Open the JSON Schema Validator', path: '/json-schema-validator' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JSON Schema Validator and paste the data.',
              'Paste the schema, or generate one from sample data with the JSON Schema Generator.',
              'Leave Draft on “From $schema”, or choose draft 4, 7, 2019-09 or 2020-12.',
              'Read each error and click it to go to that line in the data.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'age is text and email isn’t an email address',
            inputLabel: 'Data',
            input: `{"name": "Ana", "age": "41", "email": "ana@"}`,
            outputLabel: 'Schema',
            output: `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["name", "email", "age"],
  "properties": {
    "name": {"type": "string"},
    "age": {"type": "integer", "minimum": 0},
    "email": {"type": "string", "format": "email"}
  }
}`,
          },
          {
            kind: 'table',
            columns: ['Error', 'Where and why'],
            rows: [
              ['Expected integer, found string', 'At $.age, from the schema rule #/properties/age/type'],
              ['String does not match format "email"', 'At $.email, from the schema rule #/properties/email/format'],
            ],
          },
        ],
      },
      {
        title: 'What is checked',
        blocks: [
          {
            kind: 'list',
            items: [
              'Types, required keys, enums, number ranges, string lengths, array sizes and patterns, as the draft defines them.',
              'Common formats: date, date-time, time, email, hostname, ipv4, ipv6, uri, uuid and others.',
              'References inside the same schema, such as #/$defs/address. References to other files or URLs are refused, because nothing is fetched: put every definition in the schema you paste.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Which draft should my schema use?', a: 'Draft 2020-12 for new schemas. Older tools often expect draft-07; the validator supports drafts 4, 7 (and 6), 2019-09 and 2020-12.' },
      { q: 'Where can I get a schema?', a: 'From your API’s documentation, or generate one from sample data with the JSON Schema Generator and adjust it.' },
      { q: UPLOAD, a: 'No. The data and the schema are checked in your browser.' },
    ],
    tools: [
      { label: 'JSON Schema Validator', path: '/json-schema-validator' },
      { label: 'JSON Schema Generator', path: '/json-schema-generator' },
      { label: 'JSON Validator', path: '/json-validator' },
    ],
  },

  // ─── Transform and generate ─────────────────────────────────────────────
  'how-to-flatten-json': {
    slug: 'how-to-flatten-json',
    heading: 'How to flatten JSON',
    lead: 'Flattening turns nested JSON into one level of keys, each holding the full path to its value. It is handy for spreadsheets, search indexes, translation files and config systems that use dotted names.',
    answer:
      'Paste the JSON into Flatten JSON and choose Flatten: {"customer": {"name": "Ana"}} becomes {"customer.name": "Ana"}, and list items get their index (tags.0). Choose a separator, or Unflatten to turn flat keys back into nested JSON.',
    tryIt: { label: 'Open Flatten JSON', path: '/flatten-json' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open Flatten JSON and paste the JSON or open the file.',
              'Choose Flatten or Unflatten.',
              'Choose the Separator: dot, underscore, double underscore, slash or colon.',
              'Choose how Lists are written: items.0.sku or items[0].sku, or keep them as arrays.',
              'Copy the JSON or download it.',
            ],
          },
        ],
      },
      {
        title: 'Examples',
        blocks: [
          {
            kind: 'io',
            caption: 'Flatten with dots',
            inputLabel: 'Nested',
            input: `{
  "id": 1041,
  "customer": {
    "name": "Ana",
    "address": {"city": "Leeds"}
  },
  "tags": ["gift", "express"]
}`,
            outputLabel: 'Flat',
            output: `{
  "id": 1041,
  "customer.name": "Ana",
  "customer.address.city": "Leeds",
  "tags.0": "gift",
  "tags.1": "express"
}`,
          },
          {
            kind: 'io',
            caption: 'Unflatten: keys that are 0, 1, 2… become arrays again',
            inputLabel: 'Flat',
            input: `{
  "customer.name": "Ana",
  "customer.city": "Leeds",
  "tags.0": "gift",
  "tags.1": "express"
}`,
            outputLabel: 'Nested',
            output: `{
  "customer": {
    "name": "Ana",
    "city": "Leeds"
  },
  "tags": [
    "gift",
    "express"
  ]
}`,
          },
        ],
      },
    ],
    faqs: [
      { q: 'What if a key already contains a dot?', a: 'Choose another separator, such as / or __, so the joined keys can be split back without ambiguity.' },
      { q: 'What happens with clashing keys when unflattening?', a: 'If both "a": 1 and "a.b": 2 exist, "a" can’t be a value and an object at once. The clashing key is kept as written and listed below the tool.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'Flatten JSON', path: '/flatten-json' },
      { label: 'JSON to CSV', path: '/json-to-csv' },
      { label: 'JSON to Excel', path: '/' },
    ],
  },

  'how-to-query-json-with-jsonpath': {
    slug: 'how-to-query-json-with-jsonpath',
    heading: 'How to query JSON with JSONPath',
    lead: 'JSONPath is a small language for picking values out of JSON, as XPath does for XML. It is now an IETF standard, RFC 9535.',
    answer:
      'Paste the JSON into JSONPath Query and type an expression such as $.store.book[*].title. Every match is listed with its path; switch between the matched values and their paths, then copy or download the result.',
    tryIt: { label: 'Open JSONPath Query', path: '/jsonpath' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSONPath Query and paste the JSON or open the file.',
              'Type the expression; results update as you type. You can leave out the leading $.',
              'Choose Values or Paths for the output.',
              'Copy the result or download it as JSON.',
            ],
          },
        ],
      },
      {
        title: 'Examples',
        blocks: [
          {
            kind: 'code',
            caption: 'The document used below',
            text: `{"store": {"book": [
  {"title": "Dune", "price": 9.99, "tags": ["sf"]},
  {"title": "Emma", "price": 4.5, "tags": []},
  {"title": "Ubik", "price": 12, "tags": ["sf"]}
]}}`,
          },
          {
            kind: 'table',
            columns: ['Expression', 'Result'],
            rows: [
              ['$.store.book[*].title', '["Dune", "Emma", "Ubik"]'],
              ['$.store.book[0].title', '["Dune"]'],
              ['$.store.book[-1].title', '["Ubik"] (the last book)'],
              ['$.store.book[0:2].title', '["Dune", "Emma"] (a slice)'],
              ['$.store.book[?@.price < 10].title', '["Dune", "Emma"] (a filter)'],
              ['$..price, as Paths', '["$.store.book[0].price", "$.store.book[1].price", "$.store.book[2].price"]'],
            ],
          },
        ],
      },
      {
        title: 'The parts of an expression',
        blocks: [
          {
            kind: 'table',
            columns: ['Syntax', 'Meaning'],
            rows: [
              ['$', 'The whole document'],
              ['.name or [\'name\']', 'A key'],
              ['[*] or .*', 'Every item or value'],
              ['..name', 'name at any depth'],
              ['[0], [-1], [0:2]', 'An index, the last item, a slice'],
              ['[?@.price < 10]', 'A filter: ==, !=, <, <=, >, >=, &&, || and !'],
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Is JSONPath the same as jq?', a: 'No. jq is a separate language. The JSON Viewer can copy the path of any value if you need it in another tool.' },
      { q: 'Which JSONPath version is supported?', a: 'The IETF standard, RFC 9535, including filters and its standard functions such as length() and match().' },
      { q: UPLOAD, a: 'No. Queries run in your browser, on your own data.' },
    ],
    tools: [
      { label: 'JSONPath Query', path: '/jsonpath' },
      { label: 'JSON Filter', path: '/json-filter' },
      { label: 'JSON Viewer', path: '/json-viewer' },
    ],
  },

  'how-to-filter-json': {
    slug: 'how-to-filter-json',
    heading: 'How to filter a JSON array',
    lead: 'Often you need only some records from a large list: the orders from one city, the users who signed up this year. Filtering keeps the matching records and, if you like, only the fields you need.',
    answer:
      'Paste the JSON into JSON Filter and add conditions such as city equals Leeds and total is greater than 10. Choose whether all or any must match, list the fields to keep, then copy or download the result. The equivalent JSONPath is shown too.',
    tryIt: { label: 'Open JSON Filter', path: '/json-filter' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open JSON Filter and paste the JSON or open the file. The list to filter is found for you and its path shown.',
              'Add a condition: a field, a comparison (equals, contains, is greater than, exists…) and a value.',
              'Add more conditions, and choose whether all or any must match.',
              'Optionally list the fields to keep, separated by commas, and turn on “Ignore case”.',
              'Copy or download the JSON, or convert it to CSV or Excel.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'city equals Leeds and total is greater than 10, keeping name and total',
            inputLabel: 'JSON',
            input: `[
  {"name": "Ana", "city": "Leeds", "total": 25.5},
  {"name": "Ben", "city": "York", "total": 12},
  {"name": "Cy", "city": "Leeds", "total": 8}
]`,
            outputLabel: 'Filtered',
            output: `[
  {
    "name": "Ana",
    "total": 25.5
  }
]`,
          },
          { kind: 'p', parts: [{ text: 'The same filter as JSONPath: $[?@.city == \'Leeds\' && @.total > 10].' }] },
        ],
      },
    ],
    faqs: [
      { q: 'Which list is filtered?', a: 'If the JSON is an array, that array. Otherwise the main list of records inside it, the one the JSON to Excel converter would choose; its path is shown under the tool.' },
      { q: 'Can I filter on nested fields?', a: 'Yes. Write the field as a path, such as customer.city, both in conditions and in the fields to keep.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'JSON Filter', path: '/json-filter' },
      { label: 'JSONPath Query', path: '/jsonpath' },
      { label: 'JSON to CSV', path: '/json-to-csv' },
    ],
  },

  'how-to-generate-a-json-schema': {
    slug: 'how-to-generate-a-json-schema',
    heading: 'How to generate a JSON Schema from JSON',
    lead: 'Writing a JSON Schema by hand takes time. Starting from real samples gives you the types and structure in seconds; you then tighten the rules you care about.',
    answer:
      'Paste one or more samples into the JSON Schema Generator. It writes a draft 2020-12 schema with the type of every field, marks keys present in every sample as required, and can detect formats such as date and email and enums for repeated values.',
    tryIt: { label: 'Open the JSON Schema Generator', path: '/json-schema-generator' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the JSON Schema Generator and paste sample JSON: an array of records gives the best result.',
              'Choose the Draft: 2020-12, 2019-09 or draft-07.',
              'Choose Required keys: keys in every sample, or none required.',
              'Turn on “Detect formats”, “Detect enums”, “No extra keys” or “Add examples” as needed.',
              'Copy or download the schema, then validate data against it.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'joined is missing from one sample, so it isn’t required',
            inputLabel: 'Samples',
            input: `[
  {"id": 1, "email": "ana@example.com",
   "status": "paid", "joined": "2024-03-01"},
  {"id": 2, "email": "ben@example.com",
   "status": "paid"},
  {"id": 3, "email": "cy@example.com",
   "status": "pending", "joined": "2024-05-12"}
]`,
            outputLabel: 'Schema (items)',
            output: `"items": {
  "type": "object",
  "properties": {
    "id": {"type": "integer"},
    "email": {"type": "string", "format": "email"},
    "status": {"type": "string"},
    "joined": {"type": "string", "format": "date"}
  },
  "required": ["id", "email", "status"]
}`,
          },
        ],
      },
      {
        title: 'After generating',
        blocks: [
          {
            kind: 'list',
            items: [
              'A schema from samples describes what you have seen, not every rule you want. Add limits such as minimum, maxLength or pattern yourself.',
              'More varied samples give a better schema: a field that is null in one record becomes a union of its type and null.',
              'Enums are only added with “Detect enums”, for text fields with up to 10 different values that each repeat, such as a status.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Which JSON Schema version is used?', a: 'Draft 2020-12 by default. Choose 2019-09 or draft-07 for older validators; the $schema keyword is set to match.' },
      { q: 'Can I make test data from the schema?', a: 'Yes. Open it in Sample Data to generate realistic records that follow it.' },
      { q: UPLOAD, a: 'No. The schema is inferred in your browser and your samples never leave your device.' },
    ],
    tools: [
      { label: 'JSON Schema Generator', path: '/json-schema-generator' },
      { label: 'JSON Schema Validator', path: '/json-schema-validator' },
      { label: 'Sample Data', path: '/json-sample-data' },
    ],
  },

  'how-to-generate-sample-json-data': {
    slug: 'how-to-generate-sample-json-data',
    heading: 'How to generate sample JSON data',
    lead: 'Tests, demos and mock APIs need data that looks real without being real. Generating it from a schema or an example record gives you as many records as you need, in the right shape.',
    answer:
      'Paste a JSON Schema or one example record into Sample Data, set the number of records and a seed, and copy or download the JSON. Emails, dates and IDs look realistic, enums and ranges are respected, and the same seed always gives the same records.',
    tryIt: { label: 'Open Sample Data', path: '/json-sample-data' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open Sample Data and paste a JSON Schema, or an example record to copy the shape of.',
              'Leave “Read input as” on Detect, or choose JSON Schema or Example record.',
              'Set Records (up to 10,000) and a Seed; “New seed” gives different records.',
              'Copy or download the JSON, or convert it to CSV or Excel.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Three records from a schema (your values will differ with another seed)',
            inputLabel: 'Schema',
            input: `{
  "type": "object",
  "required": ["id", "email", "status"],
  "properties": {
    "id": {"type": "integer", "minimum": 1},
    "email": {"type": "string", "format": "email"},
    "status": {"enum": ["paid", "pending"]}
  }
}`,
            outputLabel: 'Records',
            output: `[
  {"id": 12, "email": "ben.sato@example.net",
   "status": "pending"},
  {"id": 406, "email": "lena.kim@example.org",
   "status": "pending"},
  {"id": 258, "email": "daniel.costa@example.org",
   "status": "paid"}
]`,
          },
          { kind: 'p', parts: [{ text: 'Email addresses use example.com, example.net and example.org, domains reserved for examples, so test data never reaches a real inbox.' }] },
        ],
      },
    ],
    faqs: [
      { q: 'Does the data match my schema?', a: 'It follows types, required keys, enums, const, formats (date, date-time, email, uri, uuid, ipv4), number ranges, string lengths, array sizes and local $ref, allOf, anyOf and oneOf. Patterns are not used to build text, so check fields that have one.' },
      { q: 'Can I get the same data twice?', a: 'Yes. The same input, number of records and seed always give the same records.' },
      { q: UPLOAD, a: 'No. The data is generated in your browser.' },
    ],
    tools: [
      { label: 'Sample Data', path: '/json-sample-data' },
      { label: 'JSON Schema Generator', path: '/json-schema-generator' },
      { label: 'JSON to Excel', path: '/' },
    ],
  },

  // ─── XML ────────────────────────────────────────────────────────────────
  'how-to-format-xml': {
    slug: 'how-to-format-xml',
    heading: 'How to format XML',
    lead: 'XML from an API or export often arrives on one long line. Formatting it adds line breaks and indentation between elements, without touching the text inside them.',
    answer:
      'Paste the XML into the XML Formatter, choose Pretty print and an indentation, or Minify. Keep or drop the XML declaration and comments. Element text, attribute values, CDATA and entities are written back exactly as they were.',
    tryIt: { label: 'Open the XML Formatter', path: '/xml-formatter' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the XML Formatter and paste the XML, or open a file.',
              'Choose Pretty print with an Indent (2 spaces, 4 spaces or tabs), or Minify.',
              'Choose “Keep declaration” and “Remove comments” as needed.',
              'Copy or download the result. If the XML isn’t well-formed, the problem is shown with its line and a fix.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Pretty print with 2 spaces; the comment and declaration are kept',
            inputLabel: 'Input',
            input: `<?xml version="1.0"?><order id="1041"><customer>Ana</customer><!-- note --><items><item sku="A1" qty="2"/></items></order>`,
            outputLabel: 'Formatted',
            output: `<?xml version="1.0"?>
<order id="1041">
  <customer>Ana</customer>
  <!-- note -->
  <items>
    <item sku="A1" qty="2"/>
  </items>
</order>`,
          },
        ],
      },
      {
        title: 'What never changes',
        blocks: [
          {
            kind: 'list',
            items: [
              'Text inside elements, attribute values, CDATA sections and entities.',
              'Mixed content, where text and elements sit side by side: no whitespace is added inside it, because it would become part of the text.',
              'A DOCTYPE, which is kept as written. Attributes are written with double quotes; a value containing a double quote is escaped as &quot;.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Does formatting change my data?', a: 'No. Only the whitespace between elements changes.' },
      { q: 'Is the XML declaration kept?', a: 'Yes, <?xml version="1.0"?> stays at the top unless you turn off “Keep declaration”.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'XML Formatter', path: '/xml-formatter' },
      { label: 'XML Validator', path: '/xml-validator' },
      { label: 'XML Viewer', path: '/xml-viewer' },
    ],
  },

  'how-to-validate-xml': {
    slug: 'how-to-validate-xml',
    heading: 'How to validate XML',
    lead: 'Before any program can read XML, it has to be well-formed: every element closed in the right order, names matching exactly, and special characters escaped.',
    answer:
      'Paste the XML into the XML Validator. If it isn’t well-formed, the first problem is shown with its line and column, what it means and a one-click fix where one exists; fix it and the document is checked again straight away.',
    tryIt: { label: 'Open the XML Validator', path: '/xml-validator' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: ['Open the XML Validator and paste the XML, or upload a file.', 'Read the problem: its line and column, a title and an explanation.', 'Apply the fix, or edit the line yourself; the check runs again as you type.', 'When it is well-formed, format it or explore it as a tree.'],
          },
        ],
      },
      {
        title: 'Common errors',
        blocks: [
          {
            kind: 'example',
            caption: 'Closing tag in different case',
            message: 'Expected </customer> but found </Customer>',
            broken: `<order>
  <customer>Ana</Customer>
</order>`,
            fixed: `<order>
  <customer>Ana</customer>
</order>`,
          },
          {
            kind: 'example',
            caption: 'An ampersand that isn’t escaped',
            message: 'Unescaped "&"',
            broken: `<note>Fish & chips</note>`,
            fixed: `<note>Fish &amp; chips</note>`,
          },
          {
            kind: 'list',
            items: [
              'XML names are case-sensitive, so <customer> must close with </customer>.',
              'Write & as &amp; and < as &lt; in text and attribute values.',
              'A prefix such as soap:Envelope must be declared with xmlns:soap on that element or a parent.',
              'There must be exactly one root element around everything else.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Why is only one problem shown?', a: 'An XML parser has to stop at the first error: after it, the structure of the rest is unknown. Fix it and the document is checked again straight away.' },
      { q: 'Does it validate against an XSD or DTD?', a: 'No. It checks well-formedness, which every XML reader needs first. A DOCTYPE is accepted but not followed.' },
      { q: UPLOAD, a: NEVER },
    ],
    tools: [
      { label: 'XML Validator', path: '/xml-validator' },
      { label: 'XML Formatter', path: '/xml-formatter' },
      { label: 'XML Viewer', path: '/xml-viewer' },
    ],
  },

  'how-to-view-xml': {
    slug: 'how-to-view-xml',
    heading: 'How to view XML as a tree',
    lead: 'A tree shows the structure of an XML document at a glance: open the elements you care about, search for the rest, and get the XPath of anything you select.',
    answer:
      'Open the file or paste the XML in the XML Viewer. Elements, attributes and text appear as a collapsible tree you can search; select a node to see its XPath, and copy its text, its XML or the XPath.',
    tryIt: { label: 'Open the XML Viewer', path: '/xml-viewer' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open the XML Viewer and choose “Open file”, or paste the XML.',
              'Expand elements, or use “Expand all” and “Collapse all”.',
              'Search for an element name, attribute or text.',
              'Select a node to see its XPath; copy it and run it in the XPath tester.',
              'If the XML is broken, the Raw tab lists the problem with a fix.',
            ],
          },
        ],
      },
      {
        title: 'Keyboard shortcuts in the tree',
        blocks: [
          {
            kind: 'table',
            columns: ['Key', 'Action'],
            rows: [
              ['↑ ↓', 'Move between rows'],
              ['→', 'Expand'],
              ['←', 'Collapse, or jump to the parent'],
              ['C', 'Copy the text, or the XML of an element that holds others'],
              ['P', 'Copy the XPath'],
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Are DTDs and external entities loaded?', a: 'No. A DOCTYPE is kept but never followed, and nothing is fetched. The five built-in entities and character references such as &#233; are read as text.' },
      { q: 'Can I turn the XML into a table?', a: 'Yes: “Convert to Excel” opens XML to Excel with the same document.' },
      { q: UPLOAD, a: 'No. The file is read and explored in your browser and cleared from memory when you leave the page.' },
    ],
    tools: [
      { label: 'XML Viewer', path: '/xml-viewer' },
      { label: 'XPath Tester', path: '/xpath-tester' },
      { label: 'XML to Excel', path: '/xml-to-excel' },
    ],
  },

  'how-to-compare-two-xml-files': {
    slug: 'how-to-compare-two-xml-files',
    heading: 'How to compare two XML files',
    lead: 'A text diff of XML reports re-indented lines and reordered attributes. Comparing the parsed documents reports only real changes to elements, attributes and text.',
    answer:
      'Paste one document on each side of XML Compare and click Compare. Both are shown side by side with changes marked, and each difference is listed with its XPath; indentation and attribute order are ignored, and repeated elements are matched by an id attribute when they have one.',
    tryIt: { label: 'Open XML Compare', path: '/xml-compare' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: [
              'Open XML Compare and paste the original on the left and the changed version on the right, or open files.',
              'Choose how repeated elements are matched: by id when possible, or by position.',
              'Choose whether to ignore comments, whitespace in text, and upper and lower case.',
              'Click Compare, then click a difference to jump to it. Copy or download the report.',
            ],
          },
        ],
      },
      {
        title: 'Example',
        blocks: [
          {
            kind: 'io',
            caption: 'Two versions of an order',
            inputLabel: 'Original',
            input: `<order id="1041">
  <status>paid</status>
  <item sku="A1" qty="2"/>
  <coupon>WELCOME10</coupon>
</order>`,
            outputLabel: 'Changed',
            output: `<order id="1041">
  <status>shipped</status>
  <item sku="A1" qty="3"/>
  <tracking>1Z999</tracking>
</order>`,
          },
          {
            kind: 'table',
            columns: ['Difference', 'XPath'],
            rows: [
              ['Text changed: paid → shipped', '/order/status/text()'],
              ['Attribute changed: 2 → 3', '/order/item/@qty'],
              ['Element removed: <coupon>', '/order/coupon'],
              ['Element added: <tracking>', '/order/tracking'],
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Does the order of child elements matter?', a: 'Elements with the same name are compared in order, or matched by an id attribute when they have one. Moving an element before a sibling with a different name is not reported.' },
      { q: 'Can I use the XPaths it shows?', a: 'Yes. Each is a valid XPath that selects the changed node in its document; try it in the XPath tester.' },
      { q: UPLOAD, a: 'No. Both documents are compared on your device and never sent anywhere.' },
    ],
    tools: [
      { label: 'XML Compare', path: '/xml-compare' },
      { label: 'XPath Tester', path: '/xpath-tester' },
      { label: 'JSON Compare', path: '/json-compare' },
    ],
  },

  'how-to-test-xpath': {
    slug: 'how-to-test-xpath',
    heading: 'How to test an XPath expression',
    lead: 'XPath selects parts of an XML document: elements, attributes, text, or a computed value such as a count. Trying an expression on real data is the quickest way to get it right.',
    answer:
      'Paste the XML into the XPath Tester and type an expression such as //book/title. The matching nodes are listed as you type, or the value for expressions like count(//book). It runs XPath 1.0, the version browsers provide.',
    tryIt: { label: 'Open the XPath Tester', path: '/xpath-tester' },
    sections: [
      {
        title: 'Step by step',
        blocks: [
          {
            kind: 'steps',
            items: ['Open the XPath Tester and paste the XML or open a file.', 'Type an XPath expression; the result updates as you type.', 'Check the matches, shown as XML or as text.', 'Copy the result.'],
          },
        ],
      },
      {
        title: 'Examples',
        blocks: [
          {
            kind: 'code',
            caption: 'The document used below',
            text: `<library>
  <book id="b1" lang="en">
    <title>Dune</title>
    <price>9.99</price>
  </book>
  <book id="b2" lang="fr">
    <title>Emma</title>
    <price>4.50</price>
  </book>
</library>`,
          },
          {
            kind: 'table',
            columns: ['Expression', 'Result'],
            rows: [
              ['//book/title', '<title>Dune</title> and <title>Emma</title>'],
              ['//book[@lang="fr"]/title/text()', 'Emma'],
              ['//book[price < 5]/@id', 'id="b2"'],
              ['/library/book[1]/title', '<title>Dune</title> (positions start at 1)'],
              ['count(//book)', '2'],
              ['sum(//price)', '14.49'],
            ],
          },
        ],
      },
      {
        title: 'When a query finds nothing',
        blocks: [
          {
            kind: 'list',
            items: [
              'The document has a default namespace (xmlns="…" on the root): write //d:book instead of //book. The tester shows a note when this applies.',
              'Names are case-sensitive: //Book doesn’t find <book>.',
              'XPath 2.0 and 3.1 functions such as matches() or upper-case() aren’t available in browsers.',
            ],
          },
        ],
      },
    ],
    faqs: [
      { q: 'Which XPath version is supported?', a: 'XPath 1.0, which is what browsers provide.' },
      { q: 'Where do I get the XPath of an element?', a: 'Select it in the XML Viewer and copy its XPath, or use the paths XML Compare lists for each change.' },
      { q: UPLOAD, a: 'No. Queries run in your browser and nothing is uploaded or stored.' },
    ],
    tools: [
      { label: 'XPath Tester', path: '/xpath-tester' },
      { label: 'XML Viewer', path: '/xml-viewer' },
      { label: 'XML Compare', path: '/xml-compare' },
    ],
  },
};
