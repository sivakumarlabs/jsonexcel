import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_FILTER_GUIDE: GuideContent = {
  howTo: {
    title: 'How to filter a JSON array',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a file. The main list in it is found for you.' },
      { lead: 'Add conditions:', text: 'a field, a test such as “is greater than” or “contains”, and a value.' },
      { lead: 'Choose all or any', text: 'to keep rows that match every condition or at least one.' },
      { lead: 'Copy or download', text: 'the rows you kept, or send them to the Excel converter.' },
    ],
  },
  table: {
    title: 'How values are compared',
    intro: 'Fields are written as dot paths into each row, like customer.city or tags.0.',
    columns: ['Test', 'Example', 'Keeps rows where'],
    rows: [
      ['equals / is not', 'status equals paid', 'status is exactly "paid" (numbers compare as numbers)'],
      ['greater / less than', 'total > 50', 'total is a number above 50 (text compares A–Z)'],
      ['contains', 'tags contains gift', 'the text contains it, or a list has that item'],
      ['is empty', 'note is empty', 'missing, null, "", [] or {}'],
      ['matches pattern', 'email matches @example\\.com$', 'a regular expression finds a match'],
    ],
  },
  sections: [
    {
      title: 'Take the filter with you',
      body: [
        {
          text: 'Most filters can also be written as JSONPath. The equivalent expression is shown under the tool, ready for code or for the ',
        },
        { text: '', link: { label: 'JSONPath tester', path: '/jsonpath' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about filtering JSON',
  faqs: [
    {
      q: 'Which list is filtered?',
      a: 'If the JSON is an array, that array. Otherwise the main list of records inside it, the same one the JSON to Excel converter would choose; the path is shown under the tool.',
    },
    {
      q: 'Can I keep only some fields?',
      a: 'Yes. List them in “Keep fields”, separated by commas. Nested fields such as customer.city keep their nesting.',
    },
    {
      q: 'Is the match case-sensitive?',
      a: 'By default yes. Turn on “Ignore case” to treat Lisbon and lisbon as the same.',
    },
    {
      q: 'Is my data uploaded?',
      a: 'No. Filtering runs in your browser.',
    },
  ],
  related: [
    { label: 'JSONPath Query', path: '/jsonpath' },
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON to CSV', path: '/json-to-csv' },
    { label: 'JSON Viewer', path: '/json-viewer' },
  ],
};

export const FILTER_SAMPLE = `{
  "orders": [
    { "id": 1041, "customer": { "name": "Ana Silva", "city": "Lisbon" }, "status": "paid", "total": 120.5, "tags": ["gift"] },
    { "id": 1042, "customer": { "name": "Ben Kim", "city": "Seoul" }, "status": "pending", "total": 18, "tags": [] },
    { "id": 1043, "customer": { "name": "Daniel Okafor", "city": "Lagos" }, "status": "paid", "total": 98, "tags": ["express"] },
    { "id": 1044, "customer": { "name": "Lena Costa", "city": "Lisbon" }, "status": "shipped", "total": 42.75 },
    { "id": 1045, "customer": { "name": "Priya Iyer", "city": "Pune" }, "status": "paid", "total": 310, "tags": ["gift", "express"] }
  ]
}`;
