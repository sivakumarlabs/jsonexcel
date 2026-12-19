import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const VIEWER_GUIDE: GuideContent = {
  howTo: {
    title: 'How to explore JSON',
    steps: [
      { lead: 'Paste your JSON', text: 'in the Raw tab, open a .json file or drop it on the page.' },
      {
        lead: 'Open the parts you need.',
        text: 'The tree starts with the main list and its first record open. Click a row or use the arrow keys to expand and collapse.',
      },
      {
        lead: 'Search',
        text: 'for a key or value. Matches are highlighted and the tree opens to each one; press Enter for the next.',
      },
      {
        lead: 'Copy what you need:',
        text: 'a value, or its path as JSONPath, JavaScript, Python or jq, ready to paste into code.',
      },
    ],
  },
  table: {
    title: 'One path, four formats',
    intro:
      'Click any node and the viewer writes its path in the syntax you work in. Keys that aren’t plain names are quoted for you.',
    columns: ['Format', 'Example', 'Use it in'],
    rows: [
      ['JSONPath', '$.orders[0].customer.address.city', 'API tests, Postman, JSONPath tools'],
      ['JavaScript', 'data.orders[0].customer.address.city', 'Browser or Node.js code'],
      ['Python', 'data["orders"][0]["customer"]["address"]["city"]', 'Python scripts and notebooks'],
      ['jq', '.orders[0].customer.address.city', 'The jq command-line tool'],
    ],
  },
  sections: [
    {
      title: 'Built for big, deeply nested files',
      body: [
        {
          text: 'The JSON is read in a background thread, and the page only ever draws the rows you have open, 50 list items at a time. That keeps scrolling smooth with large API exports. Numbers are shown exactly as written, so 98.00 stays 98.00 and long IDs keep every digit.',
        },
      ],
    },
    {
      title: 'From exploring to a spreadsheet',
      body: [
        {
          text: 'The Table tab shows the selected list as rows and columns, the way the ',
        },
        {
          text: '',
          link: { label: 'JSON to Excel converter', path: '/' },
          after: ' would lay it out, with nested fields as columns such as customer.address.city. When it looks right, Convert to Excel takes your JSON straight there.',
        },
      ],
    },
  ],
  faqTitle: 'Questions about viewing JSON',
  faqs: [
    {
      q: 'Is my JSON uploaded to view it?',
      a: 'No. The file is read and explored entirely in your browser. Your data is never sent to a server, and the JSON is cleared from memory when you leave the page.',
    },
    {
      q: 'How large a file can the viewer open?',
      a: 'It depends on your device’s memory. Files of tens of megabytes work well on a typical laptop. Above 50 MB you’ll see a warning, and files over 300 MB are refused because browsers can’t reliably hold them.',
    },
    {
      q: 'What do the keyboard shortcuts do?',
      a: 'In the tree, the up and down arrows move between rows, right expands, left collapses or jumps to the parent, Home and End go to the first and last row, C copies the value and P copies the path.',
    },
    {
      q: 'Can it open JSON Lines (NDJSON)?',
      a: 'Yes. A file with one JSON value per line is shown as a list, one item per line.',
    },
  ],
  related: [
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Validator', path: '/json-validator' },
    { label: 'JSON Compare', path: '/json-compare' },
  ],
};
