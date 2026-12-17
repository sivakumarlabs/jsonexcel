import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const SAMPLE_DATA_GUIDE: GuideContent = {
  howTo: {
    title: 'How to generate sample JSON data',
    steps: [
      { lead: 'Paste a JSON Schema', text: 'or one example record to imitate.' },
      { lead: 'Choose how many records', text: 'you need, up to 10,000.' },
      { lead: 'Keep the seed', text: 'to get the same data again, or choose “New seed” for a fresh set.' },
      { lead: 'Copy or download', text: 'the records, or open them in the Excel converter.' },
    ],
  },
  table: {
    title: 'What the generator understands',
    intro: 'From a schema, values follow its rules. From an example, each record has the same keys and value types as the example.',
    columns: ['Input', 'Example', 'Generated'],
    rows: [
      ['Schema type and range', '{"type":"integer","minimum":1,"maximum":5}', 'Whole numbers from 1 to 5'],
      ['Schema format', '{"format":"email"}', '"lena.costa@example.org"'],
      ['Schema enum', '{"enum":["open","closed"]}', 'One of the listed values'],
      ['Example field name', '"city": "Paris"', 'Other city names'],
      ['Example date', '"created": "2024-01-31"', 'Other ISO dates'],
    ],
  },
  sections: [
    {
      title: 'Realistic, but never real',
      body: [
        {
          text: 'Names, cities and companies come from a small built-in list, emails use the reserved example.com domains and phone numbers use the 555 test range, so the data looks plausible without belonging to anyone. Need a schema first? ',
        },
        { text: '', link: { label: 'Generate one from your data', path: '/json-schema-generator' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about sample data',
  faqs: [
    {
      q: 'Does the data match my schema?',
      a: 'It follows types, required keys, enums, const, formats (date, date-time, email, uri, uuid, ipv4), number ranges, string lengths, array sizes and local $ref, allOf, anyOf and oneOf. Patterns are not used to build text, so check fields that have one.',
    },
    {
      q: 'Can I get the same data twice?',
      a: 'Yes. The same input, count and seed always give the same records.',
    },
    {
      q: 'Are $ref links to other files followed?',
      a: 'No. Only references inside the same schema (such as #/$defs/item) are used. Nothing is fetched from the internet.',
    },
    {
      q: 'Is anything uploaded?',
      a: 'No. The data is generated in your browser.',
    },
  ],
  related: [
    { label: 'JSON Schema Generator', path: '/json-schema-generator' },
    { label: 'JSON Schema Validator', path: '/json-schema-validator' },
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON to CSV', path: '/json-to-csv' },
  ],
};

export const SAMPLE_SCHEMA = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["id", "customer", "email", "status", "total", "createdAt"],
  "properties": {
    "id": { "type": "integer", "minimum": 1000 },
    "customer": { "type": "string" },
    "email": { "type": "string", "format": "email" },
    "city": { "type": "string" },
    "status": { "enum": ["pending", "paid", "shipped"] },
    "total": { "type": "number", "minimum": 5, "maximum": 400 },
    "createdAt": { "type": "string", "format": "date-time" },
    "items": {
      "type": "array",
      "minItems": 1,
      "maxItems": 3,
      "items": {
        "type": "object",
        "required": ["sku", "qty"],
        "properties": {
          "sku": { "type": "string" },
          "qty": { "type": "integer", "minimum": 1, "maximum": 5 }
        }
      }
    }
  }
}`;
