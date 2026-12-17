import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const SCHEMA_VALIDATOR_GUIDE: GuideContent = {
  howTo: {
    title: 'How to validate JSON against a schema',
    steps: [
      { lead: 'Paste your data', text: 'on the left, or drop a JSON file.' },
      { lead: 'Paste the JSON Schema', text: 'on the right. Its $schema decides the draft, or choose one.' },
      { lead: 'Read the problems:', text: 'each names the value, the rule it breaks and its line in your data.' },
      { lead: 'Click a line number', text: 'to jump to the value, fix it, and the check runs again.' },
    ],
  },
  table: {
    title: 'Common schema problems',
    intro: 'Messages say what the rule expects and where the value is, as a JSONPath.',
    columns: ['Rule', 'Example problem', 'Usual fix'],
    rows: [
      ['required', 'Missing required property "email"', 'Add the key, or remove it from required'],
      ['type', 'Expected number, found string', 'Write 42, not "42"'],
      ['enum', 'Value does not match any of the allowed values', 'Use one of the listed values'],
      ['minimum / maximum', 'Value 0 is less than 1', 'Change the value or the limit'],
      ['additionalProperties', 'Property "colour" does not match additional properties schema', 'Fix the spelling or allow the key'],
    ],
  },
  sections: [
    {
      title: 'No schema yet?',
      body: [
        { text: 'Start from your data: the ' },
        { text: '', link: { label: 'JSON Schema Generator', path: '/json-schema-generator' }, after: ' writes a schema from a sample, and its “Validate data against it” link brings the schema here.' },
      ],
    },
  ],
  faqTitle: 'Questions about schema validation',
  faqs: [
    {
      q: 'Which drafts are supported?',
      a: 'Draft 4, draft 7 (which covers draft 6), 2019-09 and 2020-12. The draft is read from the schema’s $schema keyword unless you choose one.',
    },
    {
      q: 'Are $ref links to other files followed?',
      a: 'No. References inside the same schema, such as #/$defs/address, work. Nothing is fetched, so put every definition in the schema you paste.',
    },
    {
      q: 'Are formats such as email and date checked?',
      a: 'Yes, for the common formats (date, date-time, time, email, hostname, ipv4, ipv6, uri, uuid and others) as the draft defines them.',
    },
    {
      q: 'Is my data uploaded?',
      a: 'No. The data and the schema are checked in your browser.',
    },
  ],
  related: [
    { label: 'JSON Schema Generator', path: '/json-schema-generator' },
    { label: 'JSON Validator', path: '/json-validator' },
    { label: 'Sample Data', path: '/json-sample-data' },
    { label: 'JSON Formatter', path: '/json-formatter' },
  ],
};

export const VALIDATOR_DATA = `[
  { "id": 1041, "email": "ana.silva@example.com", "status": "paid", "total": 120.5 },
  { "id": "1042", "email": "ben.kim@example", "status": "pending", "total": 18 },
  { "id": 1043, "status": "refunded", "total": -4 }
]`;

export const VALIDATOR_SCHEMA = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "array",
  "items": {
    "type": "object",
    "required": ["id", "email", "status", "total"],
    "properties": {
      "id": { "type": "integer" },
      "email": { "type": "string", "format": "email" },
      "status": { "enum": ["pending", "paid", "shipped"] },
      "total": { "type": "number", "minimum": 0 }
    }
  }
}`;
