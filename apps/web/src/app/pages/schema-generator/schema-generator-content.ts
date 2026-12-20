import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const SCHEMA_GENERATOR_GUIDE: GuideContent = {
  howTo: {
    title: 'How to generate a JSON Schema',
    steps: [
      { lead: 'Paste sample JSON', text: 'or drop a file. More samples give a more accurate schema.' },
      { lead: 'Pick the draft', text: 'your validator expects: 2020-12, 2019-09 or draft-07.' },
      { lead: 'Choose the rules:', text: 'required keys, formats such as email and date, enums, and whether extra keys are allowed.' },
      { lead: 'Copy or download', text: 'the schema, or test data against it in the Schema Validator.' },
    ],
  },
  table: {
    title: 'What is inferred from your data',
    intro: 'The schema describes every sample you give, so all of them pass it. Review it before you rely on it.',
    columns: ['In the samples', 'Example', 'In the schema'],
    rows: [
      ['Whole numbers only', '7, 12', '"type": "integer"'],
      ['Mixed types', '"7" and null', '"type": ["string", "null"]'],
      ['Key in every object', 'every item has "id"', '"required": ["id"]'],
      ['ISO dates or emails', '"2024-02-29", "a@b.co"', '"format": "date", "email"'],
      ['List of objects', '[{…}, {…}]', '"items" merged from every item'],
    ],
  },
  sections: [
    {
      title: 'Give it several records',
      body: [
        {
          text: 'A key that appears in some records but not others is optional, and a value that is sometimes a number and sometimes null gets both types. JSON Lines files (one record per line) are read as separate samples of the same record. To create test data from the schema afterwards, use the ',
        },
        { text: '', link: { label: 'sample data generator', path: '/json-sample-data' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about generating JSON Schema',
  faqs: [
    {
      q: 'Which JSON Schema version is used?',
      a: 'Draft 2020-12 by default. You can choose 2019-09 or draft-07 for older validators; the $schema keyword is set to match.',
    },
    {
      q: 'When does it add "enum"?',
      a: 'Only with “Detect enums” on, for text fields with up to 10 different values that each repeat across the samples, such as a status.',
    },
    {
      q: 'Why are all my properties required?',
      a: 'A key that is present in every sample is marked required. Choose “None required” if missing keys should be allowed.',
    },
    {
      q: 'Is my data uploaded?',
      a: 'No. The schema is inferred in your browser and your samples never leave your device.',
    },
  ],
  related: [
    { label: 'JSON Schema Validator', path: '/json-schema-validator' },
    { label: 'Sample Data Generator', path: '/json-sample-data' },
    { label: 'JSON to TypeScript', path: '/json-to-typescript' },
    { label: 'JSON Viewer', path: '/json-viewer' },
  ],
};

export const SCHEMA_SAMPLE = `[
  {
    "id": 1043,
    "email": "daniel@example.com",
    "status": "paid",
    "created": "2026-11-02",
    "total": 98.5,
    "items": [{ "sku": "A100", "qty": 1 }],
    "coupon": null
  },
  {
    "id": 1044,
    "email": "ana@example.org",
    "status": "pending",
    "created": "2026-11-03",
    "total": 12,
    "items": [{ "sku": "B220", "qty": 2 }, { "sku": "C310", "qty": 1 }],
    "coupon": "WELCOME10",
    "note": "Leave at the door"
  }
]`;
