import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_COMPARE_GUIDE: GuideContent = {
  howTo: {
    title: 'How to compare two JSON documents',
    steps: [
      { lead: 'Paste the original', text: 'on the left and the changed version on the right, or drop a file on each side.' },
      { lead: 'Click Compare', text: 'or press Ctrl+Enter: both documents appear side by side, removed lines in red, added in green, changed in amber.' },
      { lead: 'Read the list of changes.', text: 'Each one shows its path and the old and new value; choose its line numbers to jump to it.' },
      { lead: 'Download the report', text: 'as JSON to keep or share it.' },
    ],
  },
  table: {
    title: 'What counts as a change',
    intro: 'The comparison is structural: formatting, whitespace and key order never count as differences.',
    columns: ['Change', 'Example', 'Reported as'],
    rows: [
      ['Key only on the right', '{"a":1} → {"a":1,"b":2}', 'Added $.b'],
      ['Key only on the left', '{"a":1,"b":2} → {"a":1}', 'Removed $.b'],
      ['Different value or type', '{"a":1} → {"a":"1"}', 'Changed $.a: 1 → "1"'],
      ['Reordered keys', '{"a":1,"b":2} → {"b":2,"a":1}', 'No change'],
      ['Reordered list items with ids', '[{"id":1},{"id":2}] → [{"id":2},{"id":1}]', 'No change (matched by id)'],
    ],
  },
  sections: [
    {
      title: 'Lists are matched by id',
      body: [
        {
          text: 'When every item in both lists has a unique id, key, code, sku or name, items are matched by it, so inserting or reordering records does not mark everything after them as changed. Choose “By position” to compare item 1 with item 1, item 2 with item 2, and so on.',
        },
      ],
    },
  ],
  faqTitle: 'Questions about JSON Compare',
  faqs: [
    {
      q: 'Does whitespace or key order matter?',
      a: 'No. Both documents are parsed first, so only real differences in keys and values are listed.',
    },
    {
      q: 'Are 1 and 1.0 the same?',
      a: 'Yes, they are the same JSON number. But 1 and "1" are different, because one is a number and the other a string.',
    },
    {
      q: 'Can I compare large files?',
      a: 'Yes. Comparison runs in a background thread of your browser. The first 5,000 changes are listed; the counts always include every change.',
    },
    {
      q: 'Are my documents uploaded?',
      a: 'No. Both documents are compared on your device and never sent anywhere.',
    },
  ],
  related: [
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON Validator', path: '/json-validator' },
    { label: 'XML Compare', path: '/xml-compare' },
  ],
};

export const DIFF_LEFT = `{
  "order": "ORD-1043",
  "status": "paid",
  "customer": { "name": "Daniel Okafor", "email": "daniel@example.com" },
  "items": [
    { "sku": "A100", "qty": 1, "price": 19.5 },
    { "sku": "B220", "qty": 2, "price": 7.25 }
  ],
  "coupon": "WELCOME10"
}`;

export const DIFF_RIGHT = `{
  "order": "ORD-1043",
  "status": "shipped",
  "customer": { "name": "Daniel Okafor", "email": "d.okafor@example.com" },
  "items": [
    { "sku": "B220", "qty": 3, "price": 7.25 },
    { "sku": "A100", "qty": 1, "price": 19.5 },
    { "sku": "C310", "qty": 1, "price": 4 }
  ],
  "trackingId": "1Z999AA10123456784"
}`;
