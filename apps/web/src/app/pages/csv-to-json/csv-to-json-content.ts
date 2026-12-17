import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const CSV_TO_JSON_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert CSV to JSON',
    steps: [
      { lead: 'Paste your CSV', text: 'or drop a .csv or .tsv file into the box above.' },
      { lead: 'Check the delimiter.', text: 'Commas, semicolons, tabs and pipes are detected for you; pick one if the guess is wrong.' },
      { lead: 'Choose the header row.', text: 'With a header, each row becomes an object; without one, an array of values.' },
      { lead: 'Copy or download', text: 'the JSON, or open it in the viewer or the Excel converter.' },
    ],
  },
  table: {
    title: 'How CSV values become JSON',
    intro: 'With “Detect numbers and booleans” on, values are typed so the JSON is ready to use. Turn it off to keep every value as text.',
    columns: ['CSV value', 'Example', 'JSON result'],
    rows: [
      ['Number', '42 or 3.5', '42, 3.5'],
      ['Leading zeros', '02134', '"02134" (kept as text)'],
      ['true / false', 'TRUE', 'true'],
      ['Empty cell', 'a,,c', 'null'],
      ['Quoted text', '"Okafor, Daniel"', '"Okafor, Daniel"'],
    ],
  },
  sections: [
    {
      title: 'Big numbers and IDs stay exact',
      body: [
        {
          text: 'Numbers longer than 15 digits, such as order or card numbers, are kept as text because JavaScript numbers would round them. Postal codes and IDs with leading zeros stay text too, so nothing changes on the way to JSON.',
        },
      ],
    },
  ],
  faqTitle: 'Questions about CSV to JSON',
  faqs: [
    {
      q: 'What if my file has no header row?',
      a: 'Set “Header row” to No and each row becomes an array of values. With “Auto”, a first row of unique, non-numeric labels is used as the header.',
    },
    {
      q: 'Can it read semicolon-separated files from European Excel?',
      a: 'Yes. The delimiter is detected from the first lines, so semicolon, tab and pipe files work without changing anything.',
    },
    {
      q: 'What happens to line breaks inside a cell?',
      a: 'Values in double quotes can contain commas, quotes (written twice) and line breaks. They are read as one value, as spreadsheets do.',
    },
    {
      q: 'Is my file uploaded?',
      a: 'No. The CSV is read and converted in your browser, and the JSON is created on your device.',
    },
  ],
  related: [
    { label: 'JSON to CSV', path: '/json-to-csv' },
    { label: 'Excel to JSON', path: '/excel-to-json' },
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON to Excel', path: '/' },
  ],
};

export const CSV_SAMPLE = `id,name,city,joined,active,score
1,Ada Lovelace,London,2024-03-01,true,9.5
2,"Okafor, Daniel",Lagos,2024-05-17,false,7
3,Grace Hopper,New York,2025-01-09,true,8.25`;
