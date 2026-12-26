import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const EXCEL_TO_JSON_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert Excel to JSON',
    steps: [
      { lead: 'Drop your .xlsx file', text: 'into the box above, or choose it from your computer.' },
      { lead: 'Pick a sheet,', text: 'or “All sheets” for one object with a list per sheet.' },
      { lead: 'Check the JSON.', text: 'The first row becomes the keys; each row below becomes an object.' },
      { lead: 'Tick Nested JSON', text: 'to rebuild objects from dotted columns (customer.name) and lists from linked sheets.' },
      { lead: 'Copy or download', text: 'the JSON, or open it in the viewer.' },
    ],
  },
  table: {
    title: 'How Excel cells become JSON',
    intro: 'Values keep their type from the workbook. Formulas are not run; the value Excel saved with the file is used.',
    columns: ['Excel cell', 'Example', 'JSON result'],
    rows: [
      ['Number', '1,250.50', '1250.5'],
      ['Date (formatted as a date)', '29/02/2024', '"2024-02-29"'],
      ['Date and time', '29/02/2024 12:00', '"2024-02-29T12:00:00"'],
      ['TRUE / FALSE', 'TRUE', 'true'],
      ['Empty cell', '', 'null'],
      ['Formula', '=SUM(A1:A3)', 'Its last saved result'],
    ],
  },
  sections: [
    {
      title: 'Which files work',
      body: [
        {
          text: 'Excel workbooks saved as .xlsx or .xlsm (from Excel, Google Sheets, Numbers or LibreOffice). Old .xls files and .ods files need to be saved as .xlsx first. Macros are never run. To go the other way, ',
        },
        { text: '', link: { label: 'convert JSON to Excel', path: '/' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about Excel to JSON',
  faqs: [
    {
      q: 'What if my sheet has no header row?',
      a: 'Turn off “First row is the header” and each row becomes an array of values instead of an object.',
    },
    {
      q: 'Why are some dates numbers?',
      a: 'Excel stores dates as numbers and only the cell format makes them dates. Cells formatted as dates become ISO dates; choose “Excel serial numbers” if you need the raw values.',
    },
    {
      q: 'Can it turn a spreadsheet back into nested JSON?',
      a: 'Yes, tick “Nested JSON”. Columns named with dots, like customer.address.city, become nested objects, and columns like tags[0] become lists. A sheet whose rows point back to another sheet, like an items sheet with an order_id or data_id column, goes back under the matching rows as a list. That is how JSON to Excel writes nested lists, so its workbooks come back as the JSON they started from. Lists of plain values that were joined into one cell, like “x; y”, stay as that text, and dates come back without a time zone, because Excel dates have none.',
    },
    {
      q: 'Can I convert every sheet at once?',
      a: 'Yes. Choose “All sheets” and the JSON is one object with a key for each sheet name.',
    },
    {
      q: 'Is my workbook uploaded?',
      a: 'No. The file is opened in your browser and never leaves your device.',
    },
  ],
  related: [
    { label: 'JSON to Excel', path: '/' },
    { label: 'CSV to JSON', path: '/csv-to-json' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON Schema Generator', path: '/json-schema-generator' },
  ],
};

/** Turned into a small workbook in the browser, so the page shows a result straight away. */
export const SAMPLE_WORKBOOK_XML = `<staff>
  <person><name>Ada Lovelace</name><team>Research</team><started>2024-03-01</started><remote>true</remote><salary>98000</salary></person>
  <person><name>Alan Turing</name><team>Platform</team><started>2023-11-20</started><remote>false</remote><salary>104500</salary></person>
  <person><name>Grace Hopper</name><team>Research</team><started>2025-01-09</started><remote>true</remote><salary>112250.5</salary></person>
</staff>`;
