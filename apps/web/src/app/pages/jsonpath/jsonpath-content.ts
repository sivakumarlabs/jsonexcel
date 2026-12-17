import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSONPATH_GUIDE: GuideContent = {
  howTo: {
    title: 'How to query JSON with JSONPath',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a file into the box on the left.' },
      { lead: 'Type a JSONPath', text: 'such as $.store.book[*].title. Results update as you type.' },
      { lead: 'Switch to Paths', text: 'to see where each match is, for use in code.' },
      { lead: 'Copy or download', text: 'the matches as a JSON array.' },
    ],
  },
  table: {
    title: 'JSONPath syntax',
    intro: 'This follows the JSONPath standard (RFC 9535). The older form with parentheses, [?(@.price < 10)], works too.',
    columns: ['Syntax', 'Example', 'Selects'],
    rows: [
      ['$', '$', 'The whole document'],
      ['.key or [\'key\']', '$.store.bicycle', 'A child by name'],
      ['[n], [-1], [a:b]', '$..book[0], $..book[-1], $..book[:2]', 'Items by position or range'],
      ['* and ..', '$.store.*, $..price', 'All children, all descendants'],
      ['[?filter]', '$..book[?@.price < 10 && @.isbn]', 'Items that match a condition'],
      ['Functions', '$..book[?match(@.author, "H.*")]', 'length(), count(), match(), search(), value()'],
    ],
  },
  sections: [
    {
      title: 'Filters without writing code',
      body: [
        {
          text: 'If you only need to keep the rows of a list that match a few conditions, the ',
        },
        { text: '', link: { label: 'JSON Filter', path: '/json-filter' }, after: ' builds the condition for you and shows the matching JSONPath.' },
      ],
    },
  ],
  faqTitle: 'Questions about JSONPath',
  faqs: [
    {
      q: 'Which JSONPath version is supported?',
      a: 'The IETF standard, RFC 9535: names, wildcards, descendants, indexes, slices, unions and filters with ==, !=, <, <=, >, >=, &&, || and !, plus the standard functions.',
    },
    {
      q: 'Can I start without $?',
      a: 'Yes. “store.book” is read as “$.store.book”.',
    },
    {
      q: 'Is it the same as jq?',
      a: 'No. jq is a separate language. The JSON Viewer can copy the jq path of any value if that is what you need.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. Queries run in your browser, in a background thread, on your own data.',
    },
  ],
  related: [
    { label: 'JSON Filter', path: '/json-filter' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'Flatten JSON', path: '/flatten-json' },
    { label: 'XPath Tester', path: '/xpath-tester' },
  ],
};

export const JSONPATH_SAMPLE = `{
  "store": {
    "book": [
      { "category": "reference", "author": "Nigel Rees", "title": "Sayings of the Century", "price": 8.95 },
      { "category": "fiction", "author": "Evelyn Waugh", "title": "Sword of Honour", "price": 12.99 },
      { "category": "fiction", "author": "Herman Melville", "title": "Moby Dick", "isbn": "0-553-21311-3", "price": 8.99 },
      { "category": "fiction", "author": "J. R. R. Tolkien", "title": "The Lord of the Rings", "isbn": "0-395-19395-8", "price": 22.99 }
    ],
    "bicycle": { "color": "red", "price": 399 }
  }
}`;

export const JSONPATH_EXAMPLES = ['$.store.book[*].author', '$..price', '$..book[?@.price < 10].title', '$..book[-1]', '$..book[?@.isbn]'];
