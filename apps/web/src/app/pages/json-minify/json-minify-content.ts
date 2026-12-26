import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_MINIFY_GUIDE: GuideContent = {
  howTo: {
    title: 'How to minify JSON',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a .json file. It’s minified as you type, and the bar shows how much smaller it got.' },
      { lead: 'Sort the keys', text: 'if you want the same data to always produce the same text, for caching or comparing.' },
      { lead: 'Copy or download', text: 'the result as a .min.json file.' },
    ],
  },
  table: {
    title: 'What minifying removes, and what it keeps',
    intro: 'Only whitespace between values goes. Everything inside strings, and every number, stays exactly as written.',
    columns: ['Part of the JSON', 'Example', 'After minifying'],
    rows: [
      ['Indentation and line breaks', '{\\n  "id": 1\\n}', '{"id":1}'],
      ['Spaces after : and ,', '"a": 1, "b": 2', '"a":1,"b":2'],
      ['Spaces inside strings', '"name": "Ana Lima"', '"name":"Ana Lima" (kept)'],
      ['Long numbers', '12345678901234567890', '12345678901234567890 (every digit kept)'],
      ['Number formatting', '98.00 or 1e3', '98.00 or 1e3 (kept as written)'],
      ['Escapes in strings', '"line\\nbreak"', '"line\\nbreak" (kept)'],
    ],
  },
  sections: [
    {
      title: 'Minify without changing the data',
      body: [
        {
          text: 'A minifier that reads the JSON into JavaScript and writes it back out rounds integers longer than about 16 digits and drops duplicate keys. This one works on the text itself, so the minified JSON holds exactly the same data. If the JSON has a mistake, the problem is shown with its line and column; fix it, or try the ',
        },
        { text: '', link: { label: 'JSON Repair', path: '/json-repair' }, after: ' tool.' },
      ],
    },
  ],
  faqTitle: 'Questions about minifying JSON',
  faqs: [
    {
      q: 'How much smaller does minified JSON get?',
      a: 'It depends on how much indentation and how many line breaks it had. The bar under the tool shows the size before and after. Compression such as gzip, which web servers usually apply, shrinks it much further.',
    },
    {
      q: 'Does minifying change my data?',
      a: 'No. Only whitespace between values is removed. Strings, escapes and numbers stay exactly as written, so long IDs keep every digit. Sorting keys, if you turn it on, changes only the order of keys in each object.',
    },
    {
      q: 'Can I make minified JSON readable again?',
      a: 'Yes: paste it into the JSON Formatter, which indents it again with 2 or 4 spaces or tabs.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The tool runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Validator', path: '/json-validator' },
    { label: 'JSON Escape', path: '/json-escape' },
    { label: 'JSON Repair', path: '/json-repair' },
  ],
};

export const JSON_MINIFY_SAMPLE = `{
  "service": "orders-api",
  "version": "2.4.0",
  "replicas": 3,
  "owner": { "team": "Platform", "email": "platform@example.com" },
  "features": ["search", "export", "webhooks"],
  "limits": {
    "requestsPerMinute": 600,
    "maxPayloadKb": 512
  },
  "lastOrderId": 12345678901234567890
}
`;
