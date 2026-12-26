import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_REPAIR_GUIDE: GuideContent = {
  howTo: {
    title: 'How to repair broken JSON',
    steps: [
      { lead: 'Paste the broken JSON', text: 'or drop a file. It’s repaired as you type, and the lines with problems are marked.' },
      { lead: 'Check what was wrong', text: 'in the list below the tool: click a line number to jump to it in your input.' },
      { lead: 'Copy or download', text: 'the repaired JSON. Read it through first: automatic repair guesses what was meant.' },
    ],
  },
  table: {
    title: 'What gets repaired',
    intro: 'The common ways JSON breaks, especially when it was written by hand, copied from code or cut off.',
    columns: ['Problem', 'Broken', 'Repaired'],
    rows: [
      ['Single quotes', "{'name': 'Ana'}", '{"name": "Ana"}'],
      ['Keys without quotes', '{name: "Ana"}', '{"name": "Ana"}'],
      ['Trailing comma', '[1, 2, 3,]', '[1, 2, 3]'],
      ['Missing comma', '{"a": 1 "b": 2}', '{"a": 1, "b": 2}'],
      ['Comments', '{"a": 1 // note}', '{"a": 1}'],
      ['Python values', '{"ok": True, "v": None}', '{"ok": true, "v": null}'],
      ['Cut-off file', '{"items": [1, 2', '{"items": [1, 2]}'],
    ],
  },
  sections: [
    {
      title: 'Repair, then check',
      body: [
        {
          text: 'A repair is a guess at what the JSON was meant to say. It is usually right for the problems above, but a cut-off file can’t get its missing data back, and a stray quote can be read more than one way. To fix problems one at a time and see each change, use the ',
        },
        { text: '', link: { label: 'JSON Validator', path: '/json-validator' }, after: ', which explains every error and offers a fix for many of them.' },
      ],
    },
  ],
  faqTitle: 'Questions about repairing JSON',
  faqs: [
    {
      q: 'Why is my JSON invalid?',
      a: 'The usual causes are single quotes instead of double quotes, a comma after the last item, keys without quotes, comments, or a file that was cut off. The list below the tool shows each problem the validator found, with its line and column.',
    },
    {
      q: 'Will the repair change my data?',
      a: 'It changes only what is needed to make valid JSON: quotes, commas, brackets, comments and values like True or None. Read the result before using it, because some broken JSON can be read more than one way.',
    },
    {
      q: 'What if the JSON can’t be repaired?',
      a: 'The tool says so. Open it in the JSON Validator, which explains each error, so you can fix it by hand.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The repair runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON Validator', path: '/json-validator' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Minify', path: '/json-minify' },
    { label: 'Guide: Unexpected token in JSON', path: '/guides/unexpected-token-in-json' },
  ],
};

export const JSON_REPAIR_SAMPLE = `{
  // copied from a config file
  name: 'orders-api',
  "replicas": 3
  "debug": True,
  "owner": None,
  "tags": ["api", "orders",],
  "limits": {"rpm": 600
`;
