import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XML_VALIDATOR_GUIDE: GuideContent = {
  howTo: {
    title: 'How to validate XML',
    steps: [
      { lead: 'Paste your XML', text: 'or upload an .xml file. It’s checked as you type.' },
      { lead: 'Read the problem.', text: 'It shows the line and column and explains, in plain English, what XML expects there.' },
      { lead: 'Fix it', text: 'with the one-click fix where there is one, or jump to the line and edit it yourself.' },
      { lead: 'Continue', text: 'to the formatter, viewer or XML to Excel once the document is well-formed.' },
    ],
  },
  table: {
    title: 'The most common XML errors',
    intro: 'XML is strict: one mistake makes the whole document unreadable. These are the ones seen most often.',
    columns: ['Problem', 'Looks like', 'How to fix it'],
    rows: [
      ['Unescaped ampersand', '<name>Tom & Jerry</name>', 'Write &amp; instead of &'],
      ['Mismatched tag', '<total>18</Total>', 'Tag names are case-sensitive: close with </total>'],
      ['Unclosed tag', '<item>Tea', 'Add the closing tag, or write <item/>'],
      ['Unquoted attribute', '<order id=1041>', 'Put the value in quotes: id="1041"'],
      ['HTML entity', '&nbsp; or &eacute;', 'Use a character reference: &#160; or &#233;'],
      ['Two root elements', '<a/><b/>', 'Wrap everything in one root element'],
    ],
  },
  sections: [
    {
      title: 'Well-formed, not schema-valid',
      body: [
        {
          text: 'This validator checks that the document is well-formed XML: tags, attributes, entities and namespace prefixes. It does not check it against a DTD or an XSD schema, and never loads one. Once it is well-formed, the ',
        },
        { text: '', link: { label: 'XML Viewer', path: '/xml-viewer' }, after: ' shows its structure.' },
      ],
    },
  ],
  faqTitle: 'Questions about validating XML',
  faqs: [
    {
      q: 'Why is only one problem shown?',
      a: 'An XML parser has to stop at the first error: after it, the structure of the rest of the document is unknown. Fix it and the document is checked again straight away.',
    },
    {
      q: 'Does it validate against an XSD or DTD?',
      a: 'No. It checks well-formedness only, which is what every XML reader needs first. A DOCTYPE is accepted but not followed.',
    },
    {
      q: 'Are namespaces checked?',
      a: 'Yes. A prefix such as soap:Envelope must be declared with xmlns:soap on that element or one of its parents.',
    },
    {
      q: 'Is my XML sent to a server to validate it?',
      a: 'No. Validation runs in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'XML Formatter', path: '/xml-formatter' },
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'XML to JSON', path: '/xml-to-json' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};
