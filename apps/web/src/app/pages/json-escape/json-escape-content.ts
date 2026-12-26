import type { GuideContent } from '../../shared/tool-guide/tool-guide';

const ESCAPES: [string, string, string][] = [
  ['Double quote', 'She said "hi"', 'She said \\"hi\\"'],
  ['Backslash', 'C:\\orders', 'C:\\\\orders'],
  ['Line break', 'line 1 (new line) line 2', 'line 1\\nline 2'],
  ['Tab', 'a (tab) b', 'a\\tb'],
  ['Carriage return', 'Windows line end', '\\r'],
  ['Other control characters', 'U+0000 to U+001F', '\\u0000 to \\u001f'],
  ['Non-ASCII, with \\uXXXX on', 'café 😀', 'caf\\u00e9 \\ud83d\\ude00'],
];

export const JSON_ESCAPE_GUIDE: GuideContent = {
  howTo: {
    title: 'How to escape text for JSON',
    steps: [
      { lead: 'Paste the text', text: 'or drop a file: plain text, HTML, or a JSON document you want to put inside another JSON string.' },
      { lead: 'Choose the options', text: '“Add surrounding quotes” for a complete JSON string, “Escape non-ASCII” for pure ASCII output.' },
      { lead: 'Copy the result', text: 'and paste it between the quotes of a JSON value, or download it.' },
    ],
  },
  table: {
    title: 'What gets escaped',
    intro: 'JSON strings can’t contain raw quotes, backslashes or control characters, so each is written as a backslash escape.',
    columns: ['Character', 'In your text', 'In the JSON string'],
    rows: ESCAPES,
  },
  sections: [
    {
      title: 'Putting JSON inside JSON',
      body: [
        {
          text: 'Some APIs and logs store a whole JSON document as a string, for example a webhook payload or a message body. Escape the document here and paste the result between quotes. To read such a string again, use ',
        },
        { text: '', link: { label: 'JSON Unescape', path: '/json-unescape' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about escaping JSON',
  faqs: [
    {
      q: 'Which characters must be escaped in JSON?',
      a: 'Double quotes, backslashes and the control characters U+0000 to U+001F, which include line breaks and tabs. Everything else, including accents and emoji, may appear as it is. This tool also escapes U+2028 and U+2029, which older JavaScript can’t read inside strings.',
    },
    {
      q: 'Do I need to escape forward slashes?',
      a: 'No. JSON allows \\/ but doesn’t require it, so slashes are left as they are.',
    },
    {
      q: 'Should the result have quotes around it?',
      a: 'Turn on “Add surrounding quotes” when you need a complete JSON string value. Leave it off when you paste the result between quotes that are already there.',
    },
    {
      q: 'Is my text uploaded?',
      a: 'No. The tool runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON Unescape', path: '/json-unescape' },
    { label: 'JSON Minify', path: '/json-minify' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};

export const JSON_UNESCAPE_GUIDE: GuideContent = {
  howTo: {
    title: 'How to unescape a JSON string',
    steps: [
      { lead: 'Paste the escaped string', text: 'with or without its surrounding quotes.' },
      { lead: 'Read the text', text: 'with every escape turned back into its character. Unknown escapes are shown with their line and column.' },
      { lead: 'Open JSON results', text: 'in the Formatter or Viewer, if the string held a JSON document.' },
    ],
  },
  table: {
    title: 'What each escape stands for',
    intro: 'Every backslash escape JSON allows, and the character it becomes.',
    columns: ['Escape', 'In the JSON string', 'Becomes'],
    rows: [
      ['\\"', 'She said \\"hi\\"', 'She said "hi"'],
      ['\\\\', 'C:\\\\orders', 'C:\\orders'],
      ['\\n, \\r, \\t', 'line 1\\nline 2', 'a line break, carriage return or tab'],
      ['\\b, \\f', '\\b', 'backspace, form feed'],
      ['\\/', 'a\\/b', 'a/b'],
      ['\\uXXXX', 'caf\\u00e9', 'café'],
      ['\\uD83D\\uDE00', 'two escapes for one emoji', '😀'],
    ],
  },
  sections: [
    {
      title: 'Reading stringified JSON',
      body: [
        {
          text: 'When a JSON document has been stored as a string, every quote inside it is escaped, which makes it hard to read: {\\"id\\":1}. Unescape it here and, if the result is JSON, open it in the ',
        },
        { text: '', link: { label: 'JSON Formatter', path: '/json-formatter' }, after: ' to indent it.' },
      ],
    },
  ],
  faqTitle: 'Questions about unescaping JSON',
  faqs: [
    {
      q: 'Do I include the quotes around the string?',
      a: 'Either way works. If the text starts and ends with a double quote, the tool reads what is inside them.',
    },
    {
      q: 'Why does it say “Unknown escape”?',
      a: 'JSON allows only \\" \\\\ \\/ \\b \\f \\n \\r \\t and \\uXXXX. Others, such as \\x41 or \\\', come from other languages. Remove the backslash, or write \\\\ for a real backslash.',
    },
    {
      q: 'The result still has backslashes in it. Why?',
      a: 'The string was probably escaped twice, for example JSON stored inside JSON inside JSON. Unescape the result again.',
    },
    {
      q: 'Is my text uploaded?',
      a: 'No. The tool runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON Escape', path: '/json-escape' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};

export const JSON_ESCAPE_SAMPLE = String.raw`{
  "user": "Ana",
  "message": "Hi \"Ana\", your order shipped.",
  "path": "C:\\orders\\1041"
}
`;

/** The escape sample, escaped: one page's output is the other's sample. */
export const JSON_UNESCAPE_SAMPLE = JSON.stringify(JSON_ESCAPE_SAMPLE.trimEnd());
