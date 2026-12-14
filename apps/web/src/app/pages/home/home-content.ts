/** Homepage FAQ. Also used for the page's FAQPage structured data, so keep answers plain text. */
export const FAQS: readonly { q: string; a: string }[] = [
  {
    q: 'Is my JSON uploaded to a server?',
    a: 'No. JsonExcel has no upload endpoint. Your file is read by your browser and converted in memory on your device, then discarded when you close the tab.',
  },
  {
    q: 'How are nested objects and arrays handled?',
    a: 'Nested objects become columns named by their path, such as customer.address.city. Arrays of objects go to their own sheet, linked back to the parent row by its id, or you can expand them into one row per item or join them into one cell. Lists of plain values are joined into one cell by default.',
  },
  {
    q: 'How do I convert a JSON array to Excel?',
    a: 'Paste the JSON or drop the file into the converter above. Check the preview, then select Download Excel (.xlsx). Each object in the array becomes a row and each property becomes a column.',
  },
  {
    q: 'Is there a file size limit?',
    a: 'There is no limit we impose, but your browser has to hold the whole file in memory. Files of tens of megabytes usually convert in seconds. Very large files may be slow or fail on devices with little memory, and Excel itself stops at 1,048,576 rows per sheet.',
  },
  {
    q: 'Is JsonExcel free?',
    a: 'Yes. The converter and the other JSON tools are free to use with no account, and the code is open source under the MIT license.',
  },
  {
    q: 'Will the file open in Google Sheets, Numbers or LibreOffice?',
    a: 'Yes. The .xlsx file uses the standard Office Open XML format, and the .csv files are plain UTF-8 text that any spreadsheet app can read.',
  },
];
