import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const XML_TO_EXCEL_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert XML to Excel',
    steps: [
      { lead: 'Paste your XML', text: 'or drop an .xml file. The repeating elements are found for you.' },
      { lead: 'Check the preview:', text: 'each repeating element becomes a row, and its attributes and children become columns.' },
      { lead: 'Download', text: 'an Excel workbook, or CSV if you need plain text.' },
    ],
  },
  table: {
    title: 'How XML becomes rows and columns',
    intro: 'The XML is read the same way as by XML to JSON, then laid out by the JSON to Excel converter.',
    columns: ['XML', 'Example', 'In the sheet'],
    rows: [
      ['Repeating element', '<order>…</order> × 3', 'Three rows'],
      ['Attribute', '<order id="1041">', 'An “@id” column'],
      ['Nested element', '<customer><city>', 'A “customer.city” column'],
      ['Repeats inside a row', '<items><item/><item/></items>', 'A second sheet, linked by row'],
      ['Text with attributes', '<total currency="EUR">120.50</total>', '“total.@currency” and “total.#text” columns'],
    ],
  },
  sections: [
    {
      title: 'Need more control?',
      body: [
        {
          text: 'To rename or hide columns, flatten nested lists differently or pick which list becomes the main sheet, open the data in the ',
        },
        { text: '', link: { label: 'JSON to Excel converter', path: '/' }, after: ' with “Customize in the converter”. It is the same engine, with every setting.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting XML to Excel',
  faqs: [
    {
      q: 'Which element becomes the rows?',
      a: 'The largest list of repeating elements, the same choice the JSON to Excel converter makes. Other repeating elements inside each row go to their own sheets, linked by row number.',
    },
    {
      q: 'Are numbers and dates real Excel values?',
      a: 'Yes. Text that is a number becomes a number cell, and ISO dates become date cells. Values with leading zeros, like postcodes, stay text.',
    },
    {
      q: 'How large can the file be?',
      a: 'It depends on your device’s memory; files of tens of megabytes work on a typical laptop. Excel’s limit of 1,048,576 rows per sheet is reported, never silently cut.',
    },
    {
      q: 'Is my XML uploaded?',
      a: 'No. The workbook is built in your browser and nothing is uploaded or stored.',
    },
  ],
  related: [
    { label: 'XML to JSON', path: '/xml-to-json' },
    { label: 'JSON to Excel', path: '/' },
    { label: 'XML Viewer', path: '/xml-viewer' },
    { label: 'Excel to JSON', path: '/excel-to-json' },
  ],
};
