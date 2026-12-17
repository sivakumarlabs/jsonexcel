import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XML_FORMATTER_GUIDE: GuideContent = {
  howTo: {
    title: 'How to format XML',
    steps: [
      { lead: 'Paste your XML', text: 'or open an .xml file. One-line SOAP responses and config files work fine.' },
      { lead: 'Choose Pretty print or Minify.', text: 'Pretty print puts each element on its own line; Minify removes the whitespace between elements.' },
      { lead: 'Pick an indent', text: 'of 2 spaces, 4 spaces or tabs, and choose whether to keep comments.' },
      { lead: 'Copy or download', text: 'the result as an .xml file.' },
    ],
  },
  table: {
    title: 'What the formatter changes, and what it never touches',
    intro: 'Only whitespace between elements changes. Text that is part of the data is left exactly as written.',
    columns: ['In your XML', 'Example', 'After formatting'],
    rows: [
      ['Whitespace between elements', '<a><b>1</b></a>', 'One element per line, indented'],
      ['Text inside an element', '<p>Hello   world</p>', 'Kept exactly, spaces included'],
      ['Mixed content', '<p>Hi <b>Ada</b>!</p>', 'Kept on one line, so no space is added'],
      ['xml:space="preserve"', '<pre xml:space="preserve">', 'Everything inside is left alone'],
      ['CDATA, entities', '<![CDATA[a < b]]>, &amp;', 'Kept as written'],
      ['Comments', '<!-- note -->', 'Kept, unless you choose to remove them'],
    ],
  },
  sections: [
    {
      title: 'Broken XML can’t be formatted',
      body: [
        {
          text: 'To lay out a document the formatter has to read its structure, so it needs well-formed XML. If there is a problem, you’ll see its line and column, an explanation and, often, a one-click fix. The ',
        },
        { text: '', link: { label: 'XML Validator', path: '/xml-validator' }, after: ' shows the same on a full page.' },
      ],
    },
  ],
  faqTitle: 'Questions about formatting XML',
  faqs: [
    {
      q: 'Does formatting change my data?',
      a: 'No. Element text, attribute values, CDATA and entities are written back as they were. Only the whitespace between elements changes, and none is added inside mixed content.',
    },
    {
      q: 'Is the XML declaration kept?',
      a: 'Yes, <?xml version="1.0"?> stays at the top unless you turn off “Keep declaration”. A DOCTYPE is kept as written.',
    },
    {
      q: 'Are attribute values re-quoted?',
      a: 'Attributes are written with double quotes; a value that contains a double quote is escaped as &quot;. The value itself is unchanged.',
    },
    {
      q: 'Is my XML uploaded to format it?',
      a: 'No. Formatting runs in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'XML Validator', path: '/xml-validator' },
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'XML to JSON', path: '/xml-to-json' },
    { label: 'JSON Formatter', path: '/json-formatter' },
  ],
};

/** One long line, the way XML usually arrives from an API. */
export const XML_FORMAT_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?><orders exported="2024-05-01"><order id="1041" status="paid"><customer><name>Ana Silva</name><city>Lisbon</city></customer><total currency="EUR">120.50</total><!-- Gift wrap requested --><note>Leave at the <b>door</b> &amp; ring twice</note></order><order id="1042" status="pending"><customer><name>Ben Kim</name><city>Seoul</city></customer><total currency="USD">18.00</total></order></orders>`;
