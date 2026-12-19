import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_TO_CSV_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSON to CSV',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a .json file into the box above.' },
      { lead: 'Check the CSV preview.', text: 'Each object becomes a row and each key becomes a column.' },
      { lead: 'Pick a delimiter', text: 'if your spreadsheet expects semicolons or tabs.' },
      { lead: 'Download', text: 'the .csv or copy it to your clipboard.' },
    ],
  },
  table: {
    title: 'How nested JSON becomes CSV columns',
    intro: 'CSV is flat, so nested values need a rule. These are the defaults, and you can change each one.',
    columns: ['JSON shape', 'Example', 'CSV result'],
    rows: [
      ['Nested object', '{"team":{"id":7}}', 'team.id → 7'],
      ['Array of values', '{"tags":["a","b"]}', 'tags → a; b'],
      ['Array of objects', '{"items":[{…},{…}]}', 'One row per item, parent values repeated'],
      ['Missing keys', 'row 2 has no "email"', 'Empty cell'],
    ],
  },
  sections: [
    {
      title: 'CSV or Excel?',
      body: [
        {
          text: 'Choose CSV for imports into databases, scripts and other tools. If people will read the file, or your data has nested arrays that deserve their own tab, ',
        },
        {
          text: '',
          link: { label: 'convert JSON to Excel', path: '/' },
          after: ' instead to keep multiple sheets, typed dates and a frozen header row.',
        },
      ],
    },
  ],
  faqTitle: 'Questions about JSON to CSV',
  faqs: [
    {
      q: 'Why do my accented characters look wrong in Excel?',
      a: 'Older Excel versions guess the encoding. Turn on “Add UTF-8 BOM” in the options and Excel will read the file correctly.',
    },
    {
      q: 'Can I convert JSON Lines (NDJSON) to CSV?',
      a: 'Yes. Paste or open a file with one JSON object per line, and each line becomes a row.',
    },
    {
      q: 'Why does a cell start with an apostrophe?',
      a: 'Text that begins with =, +, - or @ could run as a formula when the CSV is opened in a spreadsheet. The converter adds an apostrophe in front so it stays plain text. Numbers are never changed.',
    },
    {
      q: 'Is my data uploaded anywhere?',
      a: 'No. The conversion runs entirely in your browser, and the CSV is created on your device. Your data is never sent to a server.',
    },
  ],
  related: [
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};

/** The mockup's example, shown when the page opens with nothing handed over. */
export const CSV_EXAMPLE = `[
  { "name": "Ada Lovelace", "team": { "id": 7, "label": "Research" }, "remote": true },
  { "name": "Alan Turing", "team": { "id": 3, "label": "Platform" }, "remote": false },
  { "name": "Grace Hopper", "team": { "id": 7, "label": "Research" }, "remote": true }
]`;
