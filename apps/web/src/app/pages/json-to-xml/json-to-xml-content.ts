import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_TO_XML_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSON to XML',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a .json file. It’s converted as you type.' },
      { lead: 'Name the root', text: 'and the element used for list items, if the defaults don’t suit you.' },
      { lead: 'Copy or download', text: 'the XML, or open it in the XML viewer.' },
    ],
  },
  table: {
    title: 'How JSON maps to XML',
    intro: 'Keys become element names. Keys that start with @ become attributes, and #text becomes the element’s text, so XML converted to JSON here converts back.',
    columns: ['JSON', 'Example', 'XML'],
    rows: [
      ['Key and value', '"city": "Lisbon"', '<city>Lisbon</city>'],
      ['Array', '"tag": ["a", "b"]', '<tag>a</tag><tag>b</tag>'],
      ['Attribute key', '"@id": 1041', 'id="1041" on the parent element'],
      ['Text key', '"#text": "120.50"', 'The element’s own text'],
      ['null', '"note": null', '<note/>'],
      ['Key that isn’t a valid name', '"2024 total"', '<_2024_total> (the change is listed under the tool)'],
    ],
  },
  sections: [
    {
      title: 'Special characters are escaped for you',
      body: [
        {
          text: 'Text with &, < or > is written as &amp;, &lt; and &gt;, so the XML is always well-formed. Check it, or format it differently, with the ',
        },
        { text: '', link: { label: 'XML Formatter', path: '/xml-formatter' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting JSON to XML',
  faqs: [
    {
      q: 'What is the root element?',
      a: 'If the JSON is an object with exactly one key, that key becomes the root. Otherwise everything is wrapped in the root name you choose (root by default).',
    },
    {
      q: 'How are top-level arrays written?',
      a: 'Each item becomes an element named with the “Item element” option (item by default), inside the root.',
    },
    {
      q: 'Are numbers kept exactly?',
      a: 'Long numbers such as IDs keep every digit; nothing is rounded. Trailing zeros after a decimal point are not kept (98.00 is written as 98), so put amounts in quotes if the exact text matters.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The conversion runs in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'XML to JSON', path: '/xml-to-json' },
    { label: 'XML Formatter', path: '/xml-formatter' },
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'JSON to YAML', path: '/json-to-yaml' },
  ],
};

export const JSON_TO_XML_SAMPLE = `{
  "orders": {
    "@exported": "2024-05-01",
    "order": [
      {
        "@id": 1041,
        "@status": "paid",
        "customer": { "name": "Ana Silva", "city": "Lisbon" },
        "total": { "@currency": "EUR", "#text": "120.50" },
        "tags": ["gift", "express"]
      },
      {
        "@id": 1042,
        "@status": "pending",
        "customer": { "name": "Ben Kim & Co", "city": "Seoul" },
        "total": { "@currency": "USD", "#text": "18.00" },
        "note": null
      }
    ]
  }
}`;
