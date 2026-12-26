import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSONL_TO_JSON_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSONL to JSON',
    steps: [
      { lead: 'Paste the JSON Lines', text: 'or drop a .jsonl or .ndjson file. Each line is read as one JSON value.' },
      { lead: 'Fix or skip bad lines', text: 'Problems are listed with their line number; turn on “Skip lines that aren’t valid JSON” to leave them out.' },
      { lead: 'Copy or download', text: 'the JSON array, or open it in the Excel or CSV converter.' },
    ],
  },
  table: {
    title: 'How JSON Lines becomes a JSON array',
    intro: 'Each non-empty line is one item, in the same order. Values are kept exactly as written.',
    columns: ['In the JSON Lines', 'Example', 'In the JSON array'],
    rows: [
      ['One object per line', '{"id": 1}', 'one item of the array'],
      ['Blank lines', '(empty line)', 'left out'],
      ['Other values per line', '42 or "text" or [1, 2]', 'items of the array, like objects'],
      ['Windows line ends', 'lines ending in \\r\\n', 'read the same as \\n'],
      ['Long numbers', '{"id": 12345678901234567890}', 'every digit kept'],
      ['A line that isn’t valid JSON', '{"id": 2,}', 'reported with its line number, or skipped'],
    ],
  },
  sections: [
    {
      title: 'What JSON Lines is',
      body: [
        {
          text: 'JSON Lines, also called JSONL or NDJSON, puts one complete JSON value, usually an object, on each line. It is common for logs, data exports and machine-learning datasets because a file can be written and read one line at a time. Most tools that expect “JSON” want a single document instead, which is what this page makes. To get a spreadsheet straight away, ',
        },
        { text: '', link: { label: 'JSON to CSV', path: '/json-to-csv' }, after: ' and the Excel converter also read JSON Lines directly.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting JSONL to JSON',
  faqs: [
    {
      q: 'What is the difference between JSON and JSONL?',
      a: 'A JSON file holds one value, often an array of records. A JSONL file holds one value per line, with no brackets or commas between them. This page wraps the lines in an array and adds the commas.',
    },
    {
      q: 'Are JSONL and NDJSON the same?',
      a: 'In practice, yes: both mean one JSON value per line, separated by line breaks. Files may end in .jsonl, .ndjson or .json.',
    },
    {
      q: 'What happens to lines that aren’t valid JSON?',
      a: 'They are listed with their line number and the reason, so you can fix them. Turn on “Skip lines that aren’t valid JSON” to convert the rest; the note below the tool says which lines were left out.',
    },
    {
      q: 'Is my file uploaded?',
      a: 'No. The conversion runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON to JSONL', path: '/json-to-jsonl' },
    { label: 'JSON to CSV', path: '/json-to-csv' },
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON Viewer', path: '/json-viewer' },
  ],
};

export const JSON_TO_JSONL_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSON to JSONL',
    steps: [
      { lead: 'Paste a JSON array', text: 'or drop a .json file. Each item of the array becomes one line.' },
      { lead: 'Sort keys', text: 'if you want every line’s keys in the same order.' },
      { lead: 'Copy or download', text: 'the result as a .jsonl file.' },
    ],
  },
  table: {
    title: 'How a JSON array becomes JSON Lines',
    intro: 'Each item is written compactly on its own line, and the file ends with a line break.',
    columns: ['In the JSON', 'Example', 'In the JSON Lines'],
    rows: [
      ['Each item of the array', '[{"id": 1}, {"id": 2}]', '{"id":1} and {"id":2} on two lines'],
      ['Indentation inside items', '{\\n  "id": 1\\n}', '{"id":1}'],
      ['Line breaks inside strings', '"note": "a\\nb"', '"note":"a\\nb" (still escaped, so it stays on one line)'],
      ['Long numbers', '12345678901234567890', 'every digit kept'],
      ['A JSON value that isn’t an array', '{"id": 1}', 'one line'],
      ['An empty array', '[]', 'no lines'],
    ],
  },
  sections: [
    {
      title: 'Where JSON Lines is used',
      body: [
        {
          text: 'Bulk loaders, log pipelines and machine-learning tools often read one record per line, so a large file can be processed without loading all of it. Each line here is complete, valid JSON. To go back to a single JSON document, use ',
        },
        { text: '', link: { label: 'JSONL to JSON', path: '/jsonl-to-json' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting JSON to JSONL',
  faqs: [
    {
      q: 'Does every line have to be an object?',
      a: 'No. JSON Lines allows any JSON value per line. Most tools expect objects, so an array of objects gives the most useful result.',
    },
    {
      q: 'What if my JSON isn’t an array?',
      a: 'A single object or value becomes a single line. If your records are inside an object, like {"orders": [...]}, paste just the array, or pick it out with JSONPath first.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The conversion runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSONL to JSON', path: '/jsonl-to-json' },
    { label: 'JSON Minify', path: '/json-minify' },
    { label: 'JSONPath Query', path: '/jsonpath' },
    { label: 'JSON to CSV', path: '/json-to-csv' },
  ],
};

export const JSONL_TO_JSON_SAMPLE = `{"id": 1041, "event": "order.created", "customer": "Ana Lima", "total": 25.5}
{"id": 1042, "event": "order.created", "customer": "Ben Okafor", "total": 12}
{"id": 1043, "event": "order.refunded", "customer": "Chen Wei", "total": -8.25, "trace": 12345678901234567890}
`;

export const JSON_TO_JSONL_SAMPLE = `[
  { "id": 1041, "event": "order.created", "customer": "Ana Lima", "total": 25.5 },
  { "id": 1042, "event": "order.created", "customer": "Ben Okafor", "total": 12 },
  {
    "id": 1043,
    "event": "order.refunded",
    "customer": "Chen Wei",
    "total": -8.25,
    "note": "Refund requested by phone.\\nApproved by Dana."
  }
]
`;
