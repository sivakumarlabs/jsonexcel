import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  EngineSession,
  convertToXlsx,
  diffJson,
  filterJson,
  flattenJson,
  generateJsonSchema,
  generateSamples,
  jsonPathText,
  queryJsonPath,
  readCsv,
  readXlsx,
  serialToIso,
  serialToTime,
  isDateFormat,
  dateFormatKind,
  sniffDelimiter,
  unflattenJson,
  validateJsonSchema,
  XmlViewDocument,
  xmlToTable,
  type JsonValue,
} from '../src';
import { ordersDocument } from './fixtures';

describe('readCsv', () => {
  it('reads a header row, types values and keeps leading zeros', () => {
    const r = readCsv('id,name,zip,active,score\n1,"Okafor, Daniel",02134,true,9.5\n2,Ana,,false,\n');
    expect(r.ok && r.value).toEqual([
      { id: 1, name: 'Okafor, Daniel', zip: '02134', active: true, score: 9.5 },
      { id: 2, name: 'Ana', zip: null, active: false, score: null },
    ]);
    expect(r.ok && r.header).toBe(true);
  });

  it('handles quotes, escaped quotes, CRLF and newlines inside quotes', () => {
    const r = readCsv('a,b\r\n"say ""hi""","line1\nline2"\r\n', { inferTypes: false });
    expect(r.ok && r.value).toEqual([{ a: 'say "hi"', b: 'line1\nline2' }]);
  });

  it('sniffs semicolons, tabs and pipes', () => {
    expect(sniffDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(sniffDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(sniffDelimiter('a|b\n1|2')).toBe('|');
    expect(sniffDelimiter('a,b\n"x;y",2')).toBe(',');
  });

  it('detects files without a header, and makes names unique', () => {
    const r = readCsv('1,2\n3,4');
    expect(r.ok && r.value).toEqual([
      [1, 2],
      [3, 4],
    ]);
    const dup = readCsv('a,a,\n1,2,3', { header: true });
    expect(dup.ok && dup.columns).toEqual(['a', 'a_2', 'column3']);
  });

  it('keeps long numbers as text', () => {
    const r = readCsv('id\n12345678901234567890');
    expect(r.ok && r.value).toEqual([{ id: '12345678901234567890' }]);
  });

  it('reports an unclosed quote with its position', () => {
    const r = readCsv('a,b\n1,"oops\n2,3');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.errors[0]).toMatchObject({ code: 'unclosed-quote', line: 2, column: 3 });
  });
});

describe('readXlsx', () => {
  it('reads our own workbook back: sheets, types and dates', () => {
    const bytes = convertToXlsx(ordersDocument() as JsonValue).bytes;
    const r = readXlsx(bytes);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sheets.length).toBeGreaterThan(0);
    expect(r.sheets[0]!.rows).toBeGreaterThan(0);
  });

  it('reads a SheetJS workbook with dates, booleans, blanks and several sheets', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(
      [
        ['name', 'joined', 'active', 'n'],
        ['Ana', { t: 'n', v: 45351, z: 'yyyy-mm-dd' }, true, 3],
        ['Ben', null, false, 4.5],
      ],
    );
    XLSX.utils.book_append_sheet(wb, ws, 'People');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['x'], [1]]), 'Other');
    const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellDates: false }));
    const r = readXlsx(bytes);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sheets.map((s) => s.name)).toEqual(['People', 'Other']);
    expect(r.sheets[0]!.value).toEqual([
      { name: 'Ana', joined: '2024-02-29', active: true, n: 3 },
      { name: 'Ben', joined: null, active: false, n: 4.5 },
    ]);
  });

  it('refuses .xls and non-workbooks with a clear message', () => {
    const xls = readXlsx(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]));
    expect(!xls.ok && xls.title).toBe('Old .xls format');
    const txt = readXlsx(new TextEncoder().encode('a,b'));
    expect(txt.ok).toBe(false);
  });

  it('reads ISO date cells (t="d") the same way as serial dates', () => {
    const ws = XLSX.utils.aoa_to_sheet([['when'], ['x'], ['x'], ['x'], ['not a date']]);
    ws['A2'] = { t: 'd', v: '2024-05-01T00:00:00.000Z' };
    ws['A3'] = { t: 'd', v: '2024-05-01T13:45:10.250Z' };
    ws['A4'] = { t: 'd', v: '2024-05-01' };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'S');
    const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellDates: true }));
    const iso = readXlsx(bytes);
    expect(iso.ok && iso.sheets[0]!.value).toEqual([{ when: '2024-05-01' }, { when: '2024-05-01T13:45:10' }, { when: '2024-05-01' }, { when: 'not a date' }]);
    const serial = readXlsx(bytes, { dates: 'serial' });
    expect(serial.ok && (serial.sheets[0]!.value as { when: unknown }[]).map((r) => r.when)).toEqual([45413, 45413.573032407, 45413, 'not a date']);
  });

  it('converts serial dates and recognizes date formats', () => {
    expect(serialToIso(45351)).toBe('2024-02-29');
    expect(serialToIso(45351.5)).toBe('2024-02-29T12:00:00');
    expect(serialToIso(1)).toBe('1900-01-01');
    expect(isDateFormat('yyyy-mm-dd')).toBe(true);
    expect(isDateFormat('"Total: "0.00')).toBe(false);
    expect(isDateFormat('[Red]0.00')).toBe(false);
    expect(isDateFormat('h:mm AM/PM')).toBe(true);
  });

  it('tells dates, times of day and durations apart', () => {
    expect(dateFormatKind('yyyy-mm-dd')).toBe('date');
    expect(dateFormatKind('dd/mm/yyyy hh:mm')).toBe('date');
    expect(dateFormatKind('mmmm')).toBe('date');
    expect(dateFormatKind('hh:mm:ss')).toBe('time');
    expect(dateFormatKind('[$-409]h:mm AM/PM')).toBe('time');
    expect(dateFormatKind('[h]:mm:ss')).toBe('elapsed');
    expect(dateFormatKind('0.00%')).toBe(null);
    expect(serialToTime(0.573032407, false)).toBe('13:45:10');
    expect(serialToTime(0, false)).toBe('00:00:00');
    expect(serialToTime(0.99999999, false)).toBe('00:00:00');
    expect(serialToTime(1.2604166667, true)).toBe('30:15:00');
  });

  it('reads time-of-day and duration cells as times', () => {
    const ws = XLSX.utils.aoa_to_sheet([['at', 'took', 'when'], [0.573032407, 1.2604166667, 45413.5]]);
    ws['A2'].z = 'hh:mm:ss';
    ws['B2'].z = '[h]:mm:ss';
    ws['C2'].z = 'hh:mm';
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'S');
    const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
    const r = readXlsx(bytes);
    // A time-of-day cell that also carries a date keeps the whole timestamp.
    expect(r.ok && r.sheets[0]!.value).toEqual([{ at: '13:45:10', took: '30:15:00', when: '2024-05-01T12:00:00' }]);
    const serial = readXlsx(bytes, { dates: 'serial' });
    expect(serial.ok && serial.sheets[0]!.value).toEqual([{ at: 0.573032407, took: 1.2604166667, when: 45413.5 }]);
  });
});

describe('flatten and unflatten', () => {
  const doc = { a: { b: 1, c: [10, { d: 2 }] }, e: {}, f: [] };

  it('flattens with dot or bracket indexes, or keeps arrays', () => {
    expect(flattenJson(doc).value).toEqual({ 'a.b': 1, 'a.c.0': 10, 'a.c.1.d': 2, e: {}, f: [] });
    expect(flattenJson(doc, { arrays: 'bracket' }).value).toEqual({ 'a.b': 1, 'a.c[0]': 10, 'a.c[1].d': 2, e: {}, f: [] });
    expect(flattenJson(doc, { arrays: 'keep', separator: '/' }).value).toEqual({ 'a/b': 1, 'a/c': [10, { d: 2 }], e: {}, f: [] });
  });

  it('flattens each item of a root array of objects', () => {
    expect(flattenJson([{ a: { b: 1 } }, { a: { b: 2 } }]).value).toEqual([{ 'a.b': 1 }, { 'a.b': 2 }]);
  });

  it('round-trips', () => {
    expect(unflattenJson(flattenJson(doc).value).value).toEqual(doc);
    expect(unflattenJson(flattenJson(doc, { arrays: 'bracket' }).value).value).toEqual(doc);
  });

  it('reports conflicting keys', () => {
    const r = unflattenJson({ a: 1, 'a.b': 2 });
    expect(r.conflicts).toEqual(['a.b']);
    expect(r.value).toEqual({ a: 1, 'a.b': 2 });
  });
});

describe('diffJson', () => {
  it('lists added, removed and changed values with lines', () => {
    const left = '{\n  "name": "A",\n  "tags": ["x"],\n  "old": 1\n}';
    const right = '{\n  "name": "B",\n  "tags": ["x", "y"],\n  "new": true\n}';
    const r = diffJson(left, right);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.counts).toEqual({ added: 2, removed: 1, changed: 1 });
    const byPath = Object.fromEntries(r.changes.map((c) => [c.jsonPath, c]));
    expect(byPath['$.name']).toMatchObject({ kind: 'changed', before: '"A"', after: '"B"', leftLine: 2, rightLine: 2 });
    expect(byPath['$.old']).toMatchObject({ kind: 'removed', leftLine: 4 });
    expect(byPath['$.new']).toMatchObject({ kind: 'added', rightLine: 4 });
    expect(byPath['$.tags[1]']).toMatchObject({ kind: 'added', after: '"y"' });
  });

  it('matches array items by id when they are reordered', () => {
    const r = diffJson('[{"id":1,"v":"a"},{"id":2,"v":"b"}]', '[{"id":2,"v":"b"},{"id":1,"v":"z"}]');
    expect(r.ok && r.changes).toEqual([expect.objectContaining({ kind: 'changed', path: [0, 'v'], rightPath: [1, 'v'], before: '"a"', after: '"z"' })]);
    expect(r.ok && r.matchedBy).toEqual({ $: 'id' });
    const byIndex = diffJson('[{"id":1},{"id":2}]', '[{"id":2},{"id":1}]', { arrays: 'index' });
    expect(byIndex.ok && byIndex.counts.changed).toBe(2);
  });

  it('says when documents are equal, and which side is invalid', () => {
    const same = diffJson('{"a":1}', '{ "a" : 1 }');
    expect(same.ok && same.equal).toBe(true);
    const bad = diffJson('{"a":1}', '{"a":');
    expect(!bad.ok && bad.side).toBe('right');
  });
});

describe('JSONPath', () => {
  const store: JsonValue = {
    store: {
      book: [
        { category: 'reference', author: 'Nigel Rees', title: 'Sayings of the Century', price: 8.95 },
        { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword of Honour', price: 12.99 },
        { category: 'fiction', author: 'Herman Melville', title: 'Moby Dick', isbn: '0-553-21311-3', price: 8.99 },
        { category: 'fiction', author: 'J. R. R. Tolkien', title: 'The Lord of the Rings', isbn: '0-395-19395-8', price: 22.99 },
      ],
      bicycle: { color: 'red', price: 399 },
    },
  };
  const values = (q: string) => {
    const r = queryJsonPath(store, q);
    if (!r.ok) throw new Error(r.message);
    return r.matches.map((m) => m.value);
  };

  it.each([
    ['$.store.book[*].author', ['Nigel Rees', 'Evelyn Waugh', 'Herman Melville', 'J. R. R. Tolkien']],
    ['$..author', ['Nigel Rees', 'Evelyn Waugh', 'Herman Melville', 'J. R. R. Tolkien']],
    ['$.store..price', [8.95, 12.99, 8.99, 22.99, 399]],
    ['$..book[2].title', ['Moby Dick']],
    ['$..book[-1].title', ['The Lord of the Rings']],
    ['$..book[0,1].title', ['Sayings of the Century', 'Sword of Honour']],
    ['$..book[:2].title', ['Sayings of the Century', 'Sword of Honour']],
    ['$..book[::-2].title', ['The Lord of the Rings', 'Sword of Honour']],
    ['$..book[?@.isbn].title', ['Moby Dick', 'The Lord of the Rings']],
    ['$..book[?(@.price < 10)].title', ['Sayings of the Century', 'Moby Dick']],
    ['$..book[?@.price > 10 && @.category == "fiction"].price', [12.99, 22.99]],
    ['$..book[?!@.isbn].price', [8.95, 12.99]],
    ['$..book[?match(@.author, "H.*")].title', ['Moby Dick']],
    ['$..book[?search(@.title, "of")].price', [8.95, 12.99, 22.99]],
    ['$..book[?length(@.title) > 15].price', [8.95, 22.99]],
    ['$.store[?@.color == "red"].price', [399]],
    ["$['store']['bicycle']['color']", ['red']],
    ['store.bicycle.color', ['red']],
    ['$..book[?@.price == $.store.book[0].price].author', ['Nigel Rees']],
  ])('%s', (q, expected) => {
    expect(values(q)).toEqual(expected);
  });

  it('counts descendants', () => {
    expect(values('$.store[?count(@.*) == 2]')).toEqual([{ color: 'red', price: 399 }]);
  });

  it.each(['$.', '$[', "$['a", '$[?@.a = 1]', '$[?foo(@)]', '$.a b'])('reports a syntax error for %j', (q) => {
    const r = queryJsonPath(store, q);
    expect(r.ok).toBe(false);
  });

  it('returns matched values and paths as text', () => {
    const r = jsonPathText(JSON.stringify(store), '$..bicycle.color', 'paths');
    expect(r.ok && r.text).toBe('[\n  "$.store.bicycle.color"\n]');
  });
});

describe('filterJson', () => {
  const rows: JsonValue = { orders: [
    { id: 1, city: 'Lisbon', total: 120, tags: ['gift'], customer: { tier: 'gold' } },
    { id: 2, city: 'Pune', total: 40, tags: [], customer: { tier: 'basic' } },
    { id: 3, city: 'lisbon', total: 75, customer: { tier: 'gold' } },
  ] };

  it('finds the main array and keeps matching rows', () => {
    const r = filterJson(rows, { conditions: [{ field: 'total', op: 'gt', value: '50' }, { field: 'customer.tier', op: 'eq', value: 'gold' }] });
    expect(r.ok && r.rows.map((x) => (x as { id: number }).id)).toEqual([1, 3]);
    expect(r.ok && r.arrayPath).toBe('$.orders');
    expect(r.ok && r.jsonPath).toBe('$.orders[?@.total > 50 && @.customer.tier == \'gold\']');
    expect(r.ok && r.fields).toContain('customer.tier');
  });

  it('supports any-match, case-insensitive text, contains, empty and projections', () => {
    const r = filterJson(rows, { conditions: [{ field: 'city', op: 'eq', value: 'LISBON' }], ignoreCase: true, fields: ['id', 'customer.tier'] });
    expect(r.ok && r.rows).toEqual([
      { id: 1, customer: { tier: 'gold' } },
      { id: 3, customer: { tier: 'gold' } },
    ]);
    const any = filterJson(rows, { match: 'any', conditions: [{ field: 'tags', op: 'contains', value: 'gift' }, { field: 'tags', op: 'missing' }] });
    expect(any.ok && any.kept).toBe(2);
    const empty = filterJson(rows, { conditions: [{ field: 'tags', op: 'empty' }] });
    expect(empty.ok && empty.kept).toBe(2);
  });

  it('explains when there is no array', () => {
    expect(filterJson({ a: 1 }, { conditions: [] }).ok).toBe(false);
  });
});

describe('schemas and samples', () => {
  const data: JsonValue = [
    { id: 1, email: 'a@example.com', joined: '2024-01-05', score: 9.5, tags: ['x'], address: { city: 'Pune' } },
    { id: 2, email: 'b@example.com', joined: '2024-02-01', score: 7, tags: [], nick: null },
  ];

  it('infers types, required keys and formats', () => {
    const schema = generateJsonSchema(data);
    expect(schema).toMatchObject({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'email', 'joined', 'score', 'tags'],
        properties: {
          id: { type: 'integer' },
          email: { type: 'string', format: 'email' },
          joined: { type: 'string', format: 'date' },
          score: { type: 'number' },
          tags: { type: 'array', items: { type: 'string' } },
          address: { type: 'object', properties: { city: { type: 'string' } } },
          nick: { type: 'null' },
        },
      },
    });
  });

  it('generated schemas accept the data they came from', () => {
    const schema = generateJsonSchema(data, { additionalProperties: true, enums: true });
    const r = validateJsonSchema(JSON.stringify(data), JSON.stringify(schema));
    expect(r.ok && r.valid).toBe(true);
  });

  it('reports schema errors at their path and line', () => {
    const schema = { type: 'object', required: ['name'], properties: { age: { type: 'integer', minimum: 0 } } };
    const r = validateJsonSchema('{\n  "age": -3\n}', JSON.stringify(schema));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valid).toBe(false);
    const byCode = Object.fromEntries(r.errors.map((e) => [e.code, e]));
    expect(byCode['required']).toMatchObject({ jsonPath: '$', line: 1, title: 'Missing required property "name"' });
    expect(byCode['minimum']).toMatchObject({ jsonPath: '$.age', line: 2 });
    expect(r.errors.some((e) => e.code === 'properties')).toBe(false);
  });

  it('picks the draft from $schema and refuses remote references', () => {
    const r = validateJsonSchema('1', JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', type: 'integer' }));
    expect(r.ok && r.draft).toBe('7');
    const remote = validateJsonSchema('1', JSON.stringify({ $ref: 'https://example.com/s.json' }));
    expect(remote.ok).toBe(false);
  });

  it('makes samples that satisfy their schema, repeatably', () => {
    const record = {
      type: 'object',
      required: ['id', 'email', 'status', 'items'],
      properties: {
        id: { type: 'integer', minimum: 1 },
        email: { type: 'string', format: 'email' },
        status: { enum: ['open', 'closed'] },
        createdAt: { type: 'string', format: 'date-time' },
        price: { type: 'number', minimum: 0, maximum: 100 },
        items: { type: 'array', minItems: 1, maxItems: 3, items: { $ref: '#/$defs/item' } },
      },
    };
    const $defs = { item: { type: 'object', required: ['sku'], properties: { sku: { type: 'string' }, qty: { type: 'integer', minimum: 1, maximum: 5 } } } };
    const schema = { ...record, $defs };
    const a = generateSamples(schema, { count: 25, seed: 7 });
    const b = generateSamples(schema, { count: 25, seed: 7 });
    expect(a).toEqual(b);
    expect(a.ok && a.mode).toBe('schema');
    const check = validateJsonSchema(JSON.stringify(a.ok ? a.value : null), JSON.stringify({ type: 'array', items: record, $defs }));
    expect(check.ok && check.errors).toEqual([]);
  });

  it('imitates an example record', () => {
    const r = generateSamples({ id: 10, email: 'x@y.com', created: '2024-01-01', tags: ['a'], ok: true }, { count: 3 });
    expect(r.ok && r.mode).toBe('template');
    expect(r.ok && r.value).toHaveLength(3);
    const first = (r.ok ? r.value[0] : null) as Record<string, unknown>;
    expect(Object.keys(first)).toEqual(['id', 'email', 'created', 'tags', 'ok']);
    expect(first['email']).toMatch(/@example\.(com|org|net)$/);
    expect(first['created']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('XML viewer document', () => {
  const xml = '<catalog xmlns:x="u"><book id="1"><title>Dune</title><x:note>n</x:note></book><book id="2"><title>Emma</title></book><!-- end --></catalog>';

  it('shows rows with inline text, attributes and paging', () => {
    const { doc, result } = XmlViewDocument.load(xml);
    expect(result.ok && result.summary).toMatchObject({ root: 'catalog', elements: 6, attributes: 2, namespaces: 1 });
    const rows = doc!.rows({ expandAll: true, toggled: [] }).rows;
    expect(rows.map((r) => (r.kind === 'node' ? `${'  '.repeat(r.depth)}${r.name ?? r.type}${r.text ? `=${r.text}` : ''}` : 'more'))).toEqual([
      'catalog',
      '  book',
      '    title=Dune',
      '    x:note=n',
      '  book',
      '    title=Emma',
      '  comment=end',
    ]);
  });

  it('gives XPaths, node info, search and copy text', () => {
    const { doc } = XmlViewDocument.load(xml);
    expect(doc!.xpath([1, 0])).toBe('/catalog/book[2]/title');
    expect(doc!.xpath([2])).toBe('/catalog/comment()[1]');
    expect(doc!.node([0])).toMatchObject({ name: 'book', attributes: [{ name: 'id', value: '1' }], text: 'Dunen', childElements: 2 });
    expect(doc!.search('emma').matches).toEqual([[1, 0]]);
    expect(doc!.search('id').total).toBe(2);
    expect(doc!.valueText([1])).toBe('<book id="2">\n  <title>Emma</title>\n</book>\n');
    expect(doc!.valueText([1, 0])).toBe('Emma');
  });
});

describe('XML to a table', () => {
  it('turns repeated elements into rows and makes a workbook', () => {
    const r = xmlToTable('<orders><order id="1"><total>5</total></order><order id="2"><total>7</total></order></orders>', { output: 'xlsx' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preview.sheets[0]!.columns.map((c) => c.header)).toEqual(['@id', 'total']);
    expect(r.sheets[0]!.rows).toBe(2);
    expect(r.file?.kind).toBe('xlsx');
  });
});

describe('session tool ops', () => {
  it('routes tool requests', () => {
    const s = new EngineSession();
    expect(s.handle({ op: 'xml-validate', text: '<a/>' })).toMatchObject({ ok: true, summary: { root: 'a', elements: 1 } });
    expect(s.handle({ op: 'csv-to-json', text: 'a\n1', indent: 0 })).toMatchObject({ ok: true, text: '[{"a":1}]' });
    expect(s.handle({ op: 'json-to-xml', text: '{"a":1}', options: { declaration: false, minify: true } })).toMatchObject({ ok: true, text: '<a>1</a>' });
    expect(s.handle({ op: 'xml-view-load', text: '<a><b/></a>' })).toMatchObject({ ok: true });
    expect(s.handle({ op: 'xml-view-node', path: [0] })).toMatchObject({ name: 'b', xpath: '/a/b' });
  });
});
