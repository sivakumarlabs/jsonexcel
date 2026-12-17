import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XML_TO_JSON_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert XML to JSON',
    steps: [
      { lead: 'Paste your XML', text: 'or drop an .xml file. It’s converted as you type.' },
      { lead: 'Check the options:', text: 'how attributes are named, whether values are typed and which elements become arrays.' },
      { lead: 'Copy or download', text: 'the JSON, or open it in the viewer or the Excel converter.' },
    ],
  },
  table: {
    title: 'How XML maps to JSON',
    intro: 'XML has attributes, repeated elements and mixed text; JSON has none of these, so the converter follows a common convention.',
    columns: ['XML', 'Example', 'JSON'],
    rows: [
      ['Element with text', '<city>Lisbon</city>', '"city": "Lisbon"'],
      ['Attribute', '<order id="1041">', '"@id": 1041'],
      ['Text next to attributes', '<total currency="EUR">120.50</total>', '"total": {"@currency": "EUR", "#text": 120.5}'],
      ['Repeated element', '<item/><item/>', '"item": [ … ] (always an array, even with one item)'],
      ['Empty element', '<note/>', '"note": ""'],
      ['Leading zeros', '<zip>01234</zip>', '"zip": "01234" (kept as text)'],
    ],
  },
  sections: [
    {
      title: 'The same shape for every record',
      body: [
        {
          text: 'If <item> repeats in one order, it becomes an array in every order, even those with a single item. That keeps records alike, which matters when you load the JSON into code or into a spreadsheet. For a table straight away, use ',
        },
        { text: '', link: { label: 'XML to Excel', path: '/xml-to-excel' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting XML to JSON',
  faqs: [
    {
      q: 'What happens to namespaces?',
      a: 'Names keep their prefix (soap:Body) unless you choose “Remove prefixes”. The xmlns declarations are left out by default; turn off “Drop xmlns” to keep them as attributes.',
    },
    {
      q: 'Are numbers converted?',
      a: 'With “Detect numbers and booleans” on, text like 42, 3.5, true and false becomes a JSON number or boolean. Values with leading zeros or more than 15 digits stay as text. Note that 120.50 becomes 120.5; turn the option off to keep every value as text, exactly as written.',
    },
    {
      q: 'Are comments and processing instructions kept?',
      a: 'No. JSON has no place for them, so they are left out. CDATA becomes ordinary text.',
    },
    {
      q: 'Is my XML uploaded?',
      a: 'No. The conversion runs in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'JSON to XML', path: '/json-to-xml' },
    { label: 'XML to Excel', path: '/xml-to-excel' },
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'JSON Formatter', path: '/json-formatter' },
  ],
};
