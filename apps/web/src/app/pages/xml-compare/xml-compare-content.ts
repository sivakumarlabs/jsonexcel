import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XML_COMPARE_GUIDE: GuideContent = {
  howTo: {
    title: 'How to compare two XML documents',
    steps: [
      { lead: 'Paste the original', text: 'on the left and the changed version on the right, or drop an .xml file on each side.' },
      { lead: 'Click Compare', text: 'or press Ctrl+Enter: both documents appear side by side, removed lines in red, added in green, changed in amber.' },
      { lead: 'Read the list of changes.', text: 'Each one shows the XPath of what changed, with the old and new value; choose its line numbers to jump to it.' },
      { lead: 'Download the report', text: 'as JSON to keep or share it.' },
    ],
  },
  table: {
    title: 'What counts as a change',
    intro: 'The comparison is structural: indentation, line breaks and attribute order never count as differences.',
    columns: ['Change', 'Example', 'Reported as'],
    rows: [
      ['Attribute only on the right', '<a/> → <a x="1"/>', 'Added /a/@x'],
      ['Different attribute value', '<a x="1"/> → <a x="2"/>', 'Changed /a/@x: 1 → 2'],
      ['Different text', '<a>Hi</a> → <a>Bye</a>', 'Changed /a/text()'],
      ['Element only on the left', '<a><b/></a> → <a/>', 'Removed /a/b'],
      ['Reordered attributes or indentation', '<a x="1" y="2"/> → <a y="2" x="1"/>', 'No change'],
      ['Reordered elements with ids', '<i id="1"/><i id="2"/> → <i id="2"/><i id="1"/>', 'No change (matched by id)'],
    ],
  },
  sections: [
    {
      title: 'Repeated elements are matched by id',
      body: [
        {
          text: 'When every repeated element, such as each <item>, has a unique id, key, code, sku, ref or name attribute on both sides, elements are matched by it. Inserting or reordering records then does not mark everything after them as changed, and the XPath names the record, like /order/item[@sku=\'A100\']. Choose “By position” to compare the first <item> with the first, the second with the second, and so on.',
        },
      ],
    },
    {
      title: 'Whitespace and comments',
      body: [
        {
          text: 'By default, runs of spaces and line breaks inside text count as one space and the ends are trimmed, and comments are left out. Turn the options off to compare text exactly as written, or to include comments.',
        },
      ],
    },
  ],
  faqTitle: 'Questions about XML Compare',
  faqs: [
    {
      q: 'Does indentation or attribute order matter?',
      a: 'No. Both documents are parsed first, so only real differences in elements, attributes and text are listed. Attribute order has no meaning in XML.',
    },
    {
      q: 'Does the order of child elements matter?',
      a: 'Elements with the same name are compared in order, or matched by an id attribute when they have one. Moving an element before a sibling with a different name is not reported.',
    },
    {
      q: 'Can I use the XPaths it shows?',
      a: 'Yes. Each path is a valid XPath that selects the changed node in its document; try it in the XPath tester.',
    },
    {
      q: 'Are my documents uploaded?',
      a: 'No. Both documents are compared on your device and never sent anywhere.',
    },
  ],
  related: [
    { label: 'XML Formatter', path: '/xml-formatter' },
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'XPath Tester', path: '/xpath-tester' },
    { label: 'JSON Compare', path: '/json-compare' },
  ],
};

export const XML_COMPARE_LEFT = `<?xml version="1.0" encoding="UTF-8"?>
<order id="ORD-1043" status="paid">
  <customer>
    <name>Daniel Okafor</name>
    <email>daniel@example.com</email>
  </customer>
  <items>
    <item sku="A100" qty="1" price="19.50"/>
    <item sku="B220" qty="2" price="7.25"/>
  </items>
  <coupon>WELCOME10</coupon>
</order>`;

export const XML_COMPARE_RIGHT = `<?xml version="1.0" encoding="UTF-8"?>
<order status="shipped" id="ORD-1043">
  <customer>
    <name>Daniel Okafor</name>
    <email>d.okafor@example.com</email>
  </customer>
  <items>
    <item sku="B220" qty="3" price="7.25"/>
    <item sku="A100" qty="1" price="19.50"/>
    <item sku="C310" qty="1" price="4.00"/>
  </items>
  <tracking carrier="UPS">1Z999AA10123456784</tracking>
</order>`;
