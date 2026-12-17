import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XPATH_GUIDE: GuideContent = {
  howTo: {
    title: 'How to test an XPath expression',
    steps: [
      { lead: 'Paste your XML', text: 'or drop an .xml file.' },
      { lead: 'Type an XPath', text: 'such as //order[@status="paid"]/customer/name. Results update as you type.' },
      { lead: 'Read the matches:', text: 'each node with its exact location, or the number, text or true/false the expression returns.' },
      { lead: 'Copy', text: 'the matches, as XML or as plain text.' },
    ],
  },
  table: {
    title: 'XPath in five lines',
    intro: 'This tester uses your browser’s built-in XPath 1.0 engine, the same one scripts in the page would use.',
    columns: ['Expression', 'Example', 'Selects'],
    rows: [
      ['//name', '//order', 'Every <order> element, at any depth'],
      ['[@attr="v"]', '//order[@status="paid"]', 'Elements whose attribute has that value'],
      ['/@attr', '//item/@sku', 'Attribute values'],
      ['[n], [last()]', '//order[1], //order[last()]', 'By position (counting from 1)'],
      ['Functions', 'count(//item), sum(//total)', 'A number, string or boolean'],
    ],
  },
  sections: [
    {
      title: 'Namespaces',
      body: [
        {
          text: 'Prefixes declared in the document, such as soap:, work as written. Elements in a default namespace (xmlns="…") need a prefix in XPath 1.0, so the tester gives that namespace the prefix d: and tells you when it does, for example //d:book. Need the path of one node? Click it in the ',
        },
        { text: '', link: { label: 'XML Viewer', path: '/xml-viewer' }, after: ' and copy its XPath.' },
      ],
    },
  ],
  faqTitle: 'Questions about the XPath tester',
  faqs: [
    {
      q: 'Which XPath version is supported?',
      a: 'XPath 1.0, which is what browsers provide. XPath 2.0 and 3.1 functions such as matches() or upper-case() are not available.',
    },
    {
      q: 'Why does //book find nothing?',
      a: 'Usually because the document has a default namespace (xmlns="…"). Write //d:book instead; the tester shows a note when this applies.',
    },
    {
      q: 'Are DTDs or external entities loaded?',
      a: 'No. The XML is checked first, and nothing it refers to is fetched.',
    },
    {
      q: 'Is my XML uploaded?',
      a: 'No. Queries run in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'JSONPath Query', path: '/jsonpath' },
    { label: 'XML Validator', path: '/xml-validator' },
    { label: 'XML to JSON', path: '/xml-to-json' },
  ],
};

export const XPATH_EXAMPLES = ['//order[@status="paid"]/customer/name', '//item/@sku', 'count(//item)', 'sum(//total)', '//order[total > 50]'];
