import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_TO_SQL_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSON to SQL',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a .json file: a list of records, or an object holding one.' },
      { lead: 'Choose your database', text: 'PostgreSQL, MySQL, SQLite or SQL Server, and name the table if you like.' },
      { lead: 'Copy or download', text: 'the .sql file and run it in your database client.' },
    ],
  },
  table: {
    title: 'How JSON becomes SQL',
    intro: 'Each record becomes a row. Column types come from the values, in your database’s own names (shown for PostgreSQL).',
    columns: ['JSON', 'Example', 'SQL'],
    rows: [
      ['Whole numbers', '"qty": 2', 'INTEGER, or BIGINT beyond 2,147,483,647'],
      ['Decimals', '"total": 98.5', 'DOUBLE PRECISION'],
      ['true / false', '"paid": true', 'BOOLEAN (BIT on SQL Server, 0/1 on SQLite)'],
      ['ISO dates and times', '"createdAt": "2024-05-01T09:30:00Z"', 'DATE, TIMESTAMP or TIMESTAMPTZ'],
      ['Nested object', '"customer": {"name": "Ada"}', 'a customer_name column'],
      ['List of objects', '"items": [{"sku": "A1"}]', 'an order_items table with an order_id column'],
      ['List of values', '"tags": ["a", "b"]', 'a JSONB column (JSON on MySQL)'],
      ['null or missing', '"phone": null', 'NULL'],
    ],
  },
  sections: [
    {
      title: 'Linked tables, keys and safe values',
      body: [
        {
          text: 'Lists inside each record become their own tables, the way the JSON to Excel converter makes linked sheets: the parent gets a primary key (its id, or a row_id added for you) and the child table a column that references it. Names become snake_case and are always quoted, so words like order and user are safe. Quotes, backslashes and line breaks in text are escaped for the database you chose, and integers too large for a number are kept exactly as text. To see the same data as linked sheets, use the ',
        },
        { text: '', link: { label: 'JSON to Excel converter', path: '/' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting JSON to SQL',
  faqs: [
    {
      q: 'Which databases are supported?',
      a: 'PostgreSQL, MySQL (and MariaDB), SQLite and SQL Server. Each gets its own identifier quotes, string escaping, true/false values and column types.',
    },
    {
      q: 'What happens to nested arrays?',
      a: 'With “Linked tables”, a list of objects inside each record becomes a separate table with a column pointing back to its parent row. With “JSON column”, the list is stored as JSON text in the parent table instead.',
    },
    {
      q: 'How are dates and times handled?',
      a: 'ISO 8601 text such as 2024-05-01 or 2024-05-01T09:30:00Z becomes a DATE or timestamp column. MySQL’s DATETIME has no time zone, so times with Z or an offset are converted to UTC for MySQL. SQLite has no date type and keeps the text.',
    },
    {
      q: 'Can I insert into a table that already exists?',
      a: 'Yes. Untick CREATE TABLE to get only the INSERT statements, and set the table name to match yours. Column names are the snake_case form of your JSON keys.',
    },
    {
      q: 'Is there a limit on rows per INSERT?',
      a: 'Choose 1, 100 or 1,000 rows per statement. SQL Server accepts at most 1,000 rows in one INSERT … VALUES, so larger batches are split.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The SQL is generated in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON to Excel', path: '/' },
    { label: 'JSON to CSV', path: '/json-to-csv' },
    { label: 'JSON to TypeScript', path: '/json-to-typescript' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};

export const JSON_TO_SQL_SAMPLE = `{
  "orders": [
    {
      "id": 1041,
      "status": "paid",
      "createdAt": "2024-05-01T09:30:00Z",
      "total": 98.5,
      "giftWrap": true,
      "customer": { "name": "Ana O'Neil", "email": "ana@example.com" },
      "items": [
        { "sku": "A-100", "name": "Notebook", "qty": 2, "price": 4.5 },
        { "sku": "B-220", "name": "Pen set", "qty": 1, "price": 12 }
      ],
      "tags": ["gift", "express"]
    },
    {
      "id": 1042,
      "status": "pending",
      "createdAt": "2024-05-02T14:05:00Z",
      "total": 31.2,
      "giftWrap": false,
      "customer": { "name": "Ben Kim", "email": null },
      "items": [{ "sku": "C-310", "name": "Desk lamp", "qty": 1, "price": 31.2 }],
      "tags": []
    }
  ]
}`;
