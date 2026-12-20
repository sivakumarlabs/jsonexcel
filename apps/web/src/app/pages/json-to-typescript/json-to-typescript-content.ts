import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_TO_TYPESCRIPT_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSON to TypeScript',
    steps: [
      { lead: 'Paste a JSON response', text: 'or drop a .json file. The types are generated as you type.' },
      { lead: 'Name the root type', text: 'and choose interface or type, export and readonly.' },
      { lead: 'Copy or download', text: 'the declarations as a .ts file and import them where you use the data.' },
    ],
  },
  table: {
    title: 'How JSON becomes TypeScript',
    intro: 'Each kind of object gets its own declaration, named after its key. Lists of objects are merged, so one type describes every item.',
    columns: ['JSON', 'Example', 'TypeScript'],
    rows: [
      ['Nested object', '"customer": {"name": "Ada"}', 'customer: Customer, with interface Customer { name: string }'],
      ['List of objects', '"items": [{"sku": "A1"}]', 'items: Item[] (the key in the singular)'],
      ['Field missing from some items', '[{"a": 1, "b": 2}, {"a": 3}]', 'b?: number'],
      ['Different kinds of value', '"id": 1 in one item, "id": "2" in another', 'id: string | number'],
      ['null', '"phone": null', 'phone: null, or string | null if other items have text'],
      ['Empty list or object', '"tags": [], "meta": {}', 'tags: unknown[]; meta: Record<string, unknown>'],
      ['Key that isn’t a name', '"first-name": "Ada"', '"first-name": string'],
    ],
  },
  sections: [
    {
      title: 'Types from real data',
      body: [
        {
          text: 'The types describe exactly the JSON you paste, so give it a representative sample: a field that is null in every item is typed null, and a field that never appears can’t be known. Paste a list of several responses to see which fields are optional. Objects with the same fields share one declaration, and names that would hide built-in types such as Date get their parent’s name in front (OrderDate). For a schema other tools can validate against, use the ',
        },
        { text: '', link: { label: 'JSON Schema Generator', path: '/json-schema-generator' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about JSON to TypeScript',
  faqs: [
    {
      q: 'Should I use interface or type?',
      a: 'Either works for describing JSON. Interfaces can be extended and merged, and many style guides prefer them for object shapes; type aliases are needed for unions. Pick the one your codebase uses.',
    },
    {
      q: 'Why is a field marked optional?',
      a: 'Because it is missing from at least one of the objects in a list. If every item in your sample has the field, it is required.',
    },
    {
      q: 'How are dates typed?',
      a: 'As string, because JSON has no date type: JSON.parse returns the text as written. Convert it with new Date() where you need a Date.',
    },
    {
      q: 'What happens to very large numbers?',
      a: 'They are typed number, and the tool warns you: JSON.parse rounds integers beyond 9,007,199,254,740,991. If exact IDs matter, have the API send them as strings.',
    },
    {
      q: 'Are the types checked at runtime?',
      a: 'No. TypeScript types disappear when the code is compiled, so they describe the data but don’t check it. To check data as it arrives, validate it against a JSON Schema.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The types are generated in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON Schema Generator', path: '/json-schema-generator' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON to YAML', path: '/json-to-yaml' },
  ],
};

export const JSON_TO_TYPESCRIPT_SAMPLE = `{
  "id": 1041,
  "status": "paid",
  "createdAt": "2024-05-01T09:30:00Z",
  "customer": { "id": 7, "name": "Ana Silva", "email": "ana@example.com", "phone": null },
  "items": [
    { "sku": "A-100", "name": "Notebook", "qty": 2, "price": 4.5 },
    { "sku": "B-220", "name": "Pen set", "qty": 1, "price": 12, "giftWrap": true }
  ],
  "shipping": {
    "method": "express",
    "address": { "street": "Rua Augusta 10", "city": "Lisbon", "postcode": "1100-053" }
  },
  "tags": ["gift", "express"]
}`;
