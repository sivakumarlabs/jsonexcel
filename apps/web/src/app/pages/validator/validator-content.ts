import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const VALIDATOR_GUIDE: GuideContent = {
  howTo: {
    title: 'How to validate JSON',
    steps: [
      { lead: 'Paste your JSON', text: 'or upload a .json file. It’s checked as you type.' },
      {
        lead: 'Read the problems list.',
        text: 'Each problem shows its line and column and explains, in plain English, what JSON expects instead.',
      },
      {
        lead: 'Fix each problem',
        text: 'with its one-click fix, jump to the line to edit it yourself, or try Fix all automatically.',
      },
      {
        lead: 'Continue',
        text: 'to the formatter, viewer or the JSON to Excel converter once it’s valid.',
      },
    ],
  },
  table: {
    title: 'The most common JSON errors',
    intro:
      'Most invalid JSON comes from JavaScript or Python habits that JSON doesn’t allow. These are the ones the validator sees most often.',
    columns: ['Problem', 'Looks like', 'How to fix it'],
    rows: [
      ['Trailing comma', '["a", "b",]', 'Remove the comma after the last item'],
      ['Missing comma', '{"a": 1 "b": 2}', 'Add a comma between properties'],
      ['Single quotes', "{'name': 'Ada'}", 'Use double quotes for keys and strings'],
      ['Unquoted key', '{name: "Ada"}', 'Put the key in double quotes'],
      ['Comments', '// note', 'Delete the comment; JSON has none'],
      ['Python values', 'True, None', 'Use true, false and null'],
    ],
  },
  sections: [
    {
      title: 'Why only the first error is certain',
      body: [
        {
          text: 'A parser reads JSON from top to bottom and stops making sense of it at the first mistake. The validator keeps going to show likely problems further down, but a single missing quote can confuse everything after it. Fix the first problem, and the rest are checked again instantly.',
        },
      ],
    },
    {
      title: 'Valid JSON isn’t always the JSON you expected',
      body: [
        {
          text: 'Syntax checking tells you a file can be read, not that every record has the fields you need. To see missing fields, nulls and mixed types across records, open the file in the ',
        },
        {
          text: '',
          link: { label: 'JSON to Excel converter', path: '/' },
          after: ' and check its Analysis tab.',
        },
      ],
    },
  ],
  faqTitle: 'Questions about validating JSON',
  faqs: [
    {
      q: 'Why does my JSON fail when it works in JavaScript?',
      a: 'JavaScript object literals allow single quotes, unquoted keys, trailing commas and comments. JSON allows none of these, so code that runs in a browser console can still be invalid JSON.',
    },
    {
      q: 'What does Fix all automatically change?',
      a: 'It repairs common mistakes in one go: it adds missing quotes and commas, removes trailing commas and comments, and turns Python values like True and None into JSON. Check the result, because a repair is a best guess.',
    },
    {
      q: 'Does the validator check against a JSON Schema?',
      a: 'This page checks syntax: whether the text is valid JSON. To check the data against a JSON Schema (required keys, types, allowed values), use the JSON Schema Validator at jsonexcel.com/json-schema-validator.',
    },
    {
      q: 'Is my JSON sent to a server to validate it?',
      a: 'No. Validation runs in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON Compare', path: '/json-compare' },
    { label: 'JSON Schema Validator', path: '/json-schema-validator' },
  ],
};
