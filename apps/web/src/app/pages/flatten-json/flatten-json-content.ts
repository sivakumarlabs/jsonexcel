import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const FLATTEN_GUIDE: GuideContent = {
  howTo: {
    title: 'How to flatten nested JSON',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a .json file into the box above.' },
      { lead: 'Pick a separator', text: 'for the joined keys: a dot gives “customer.address.city”.' },
      { lead: 'Choose how lists are written:', text: 'as “items.0.sku”, as “items[0].sku”, or kept as arrays.' },
      { lead: 'Copy or download', text: 'the flat JSON. Switch to Unflatten to turn it back.' },
    ],
  },
  table: {
    title: 'What flattening does',
    intro: 'Every nested value gets a single key made of the path to it. Unflatten reverses it exactly.',
    columns: ['Nested JSON', 'Flattened (dot)', 'Flattened (brackets)'],
    rows: [
      ['{"a":{"b":1}}', '{"a.b":1}', '{"a.b":1}'],
      ['{"tags":["x","y"]}', '{"tags.0":"x","tags.1":"y"}', '{"tags[0]":"x","tags[1]":"y"}'],
      ['{"items":[{"sku":"A"}]}', '{"items.0.sku":"A"}', '{"items[0].sku":"A"}'],
      ['{"meta":{}}', '{"meta":{}}', '{"meta":{}}'],
    ],
  },
  sections: [
    {
      title: 'A list of records stays a list',
      body: [
        {
          text: 'When the JSON is an array of objects, each object is flattened on its own, so you get a list of flat rows ready for a database or spreadsheet. For a real spreadsheet with linked sheets, ',
        },
        { text: '', link: { label: 'convert JSON to Excel', path: '/' }, after: ' instead.' },
      ],
    },
  ],
  faqTitle: 'Questions about flattening JSON',
  faqs: [
    {
      q: 'Can I turn flat keys back into nested JSON?',
      a: 'Yes. Choose Unflatten: “a.b” becomes {"a":{"b":…}}, and keys that are 0, 1, 2… become arrays again.',
    },
    {
      q: 'What if a key already contains a dot?',
      a: 'Pick another separator, such as “/” or “__”, so the joined keys can be split back without ambiguity.',
    },
    {
      q: 'What happens with clashing keys when unflattening?',
      a: 'If both "a": 1 and "a.b": 2 exist, "a" can\'t be a value and an object at once. The clashing key is kept as written and listed below the tool.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. Flattening runs in your browser; your JSON is never sent anywhere.',
    },
  ],
  related: [
    { label: 'JSON to CSV', path: '/json-to-csv' },
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON Compare', path: '/json-compare' },
    { label: 'JSONPath Query', path: '/jsonpath' },
  ],
};

export const FLATTEN_SAMPLE = `{
  "order": "ORD-1043",
  "customer": {
    "name": "Daniel Okafor",
    "address": { "city": "Lagos", "country": "NG" }
  },
  "items": [
    { "sku": "A100", "qty": 1 },
    { "sku": "B220", "qty": 2 }
  ],
  "paid": true
}`;
