import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XML_VIEWER_GUIDE: GuideContent = {
  howTo: {
    title: 'How to explore XML',
    steps: [
      { lead: 'Paste your XML', text: 'in the Raw tab, open an .xml file or drop it on the page.' },
      { lead: 'Open the elements you need.', text: 'Click a row or use the arrow keys to expand and collapse.' },
      { lead: 'Search', text: 'element names, attributes and text. The tree opens to each match; press Enter for the next.' },
      { lead: 'Copy what you need:', text: 'a node’s text (or its XML, if it holds other elements), or an XPath that selects exactly that node.' },
    ],
  },
  table: {
    title: 'What the tree shows',
    intro: 'Whitespace between elements is hidden; everything else in the document is kept.',
    columns: ['Node', 'Shown as', 'Notes'],
    rows: [
      ['Element', '<order id="1041" status="paid">', 'The first four attributes; the rest are in the inspector'],
      ['Text', '<city> Lisbon', 'An element with only text shows it on the same row'],
      ['CDATA', 'CDATA Leave at the door & ring twice', 'Shown as text, exactly as written'],
      ['Comment', '<!-- Gift wrap requested -->', 'Comments are kept and searchable'],
      ['Processing instruction', '<?xml-stylesheet href="…"?>', 'Kept as written'],
    ],
  },
  sections: [
    {
      title: 'From exploring to a spreadsheet',
      body: [
        { text: 'When you know which repeating element holds your records, ' },
        { text: '', link: { label: 'XML to Excel', path: '/xml-to-excel' }, after: ' turns them into rows and columns, and ' },
        { text: '', link: { label: 'XML to JSON', path: '/xml-to-json' }, after: ' gives you the same data as JSON.' },
      ],
    },
  ],
  faqTitle: 'Questions about viewing XML',
  faqs: [
    {
      q: 'Is my XML uploaded to view it?',
      a: 'No. The file is read and explored in your browser, in a background thread, and cleared from memory when you leave the page.',
    },
    {
      q: 'What if the XML is not well-formed?',
      a: 'The Raw tab lists each problem with its line and column, what it means and, where it can, a one-click fix. The XML Validator does the same on a full page.',
    },
    {
      q: 'Are DTDs and external entities loaded?',
      a: 'No. A DOCTYPE is kept but never followed, and nothing is fetched. The five built-in entities and character references such as &#233; are read as text.',
    },
    {
      q: 'What do the keyboard shortcuts do?',
      a: 'In the tree, the up and down arrows move between rows, right expands, left collapses or jumps to the parent, C copies the text (or the XML of an element that holds others) and P copies the XPath.',
    },
  ],
  related: [
    { label: 'XML Formatter', path: '/xml-formatter' },
    { label: 'XML Validator', path: '/xml-validator' },
    { label: 'XPath Tester', path: '/xpath-tester' },
    { label: 'XML to Excel', path: '/xml-to-excel' },
  ],
};
