import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const FORMATTER_GUIDE: GuideContent = {
  howTo: {
    title: 'How to format JSON',
    steps: [
      {
        lead: 'Paste your JSON',
        text: 'or open a .json file. Minified API responses and log lines work fine.',
      },
      {
        lead: 'Choose Pretty print or Minify.',
        text: 'Pretty print adds line breaks and indentation; Minify removes every space that isn’t inside a string.',
      },
      {
        lead: 'Pick an indent',
        text: 'of 2 spaces, 4 spaces or tabs, and sort keys A–Z if you want stable, comparable output.',
      },
      { lead: 'Copy or download', text: 'the result as a .json file.' },
    ],
  },
  table: {
    title: 'What the formatter changes, and what it never touches',
    intro:
      'Formatting only changes whitespace (and key order, if you ask). The data stays exactly as you wrote it.',
    columns: ['In your JSON', 'Example', 'After formatting'],
    rows: [
      ['Long numbers', '12345678901234567890', 'Kept digit for digit; nothing is rounded'],
      ['Decimals', '98.00', 'Stays 98.00, not 98'],
      ['Escapes', '"caf\\u00e9"', 'Kept exactly as written'],
      ['Duplicate keys', '{"a":1,"a":2}', 'Both kept, so nothing is silently dropped'],
      ['Key order', '{"b":1,"a":2}', 'Unchanged, unless Sort keys A–Z is on'],
    ],
  },
  sections: [
    {
      title: 'Pretty print or minify?',
      body: [
        {
          text: 'Pretty print when people read the JSON: code reviews, bug reports, documentation and config files. Minify when machines read it: request bodies, fixtures and anything stored in bulk, where every byte counts. Sorting keys makes two versions of the same object line up, which makes differences easy to spot.',
        },
      ],
    },
    {
      title: 'When the JSON is broken',
      body: [
        {
          text: 'The formatter won’t guess. If the input isn’t valid JSON, it lists each problem with its line and column and offers a fix. For a full report, use the ',
        },
        { text: '', link: { label: 'JSON Validator', path: '/json-validator' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about formatting JSON',
  faqs: [
    {
      q: 'Does formatting change my data?',
      a: 'No. Only whitespace changes, plus key order if you choose to sort keys. Numbers keep every digit and string escapes stay exactly as they were.',
    },
    {
      q: 'Should I indent with 2 spaces, 4 spaces or tabs?',
      a: 'Use whatever your project already uses. Two spaces is the most common for JSON and keeps deep nesting readable; tabs let each reader choose their own width.',
    },
    {
      q: 'Can I format JSON Lines (NDJSON)?',
      a: 'The formatter expects a single JSON value. To work with JSON Lines, open the file in the JSON to Excel converter, which reads one record per line.',
    },
    {
      q: 'Is my JSON uploaded to format it?',
      a: 'No. Formatting runs in your browser. The text never leaves your device and nothing is stored.',
    },
  ],
  related: [
    { label: 'JSON Validator', path: '/json-validator' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON Compare', path: '/json-compare' },
  ],
};
