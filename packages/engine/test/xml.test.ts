import { describe, expect, it } from 'vitest';
import { applyEdits } from '../src/parse/explain';
import { jsonToXml, toXmlName, xmlToJson } from '../src/xml/convert';
import { formatXml } from '../src/xml/format';
import { diffXml } from '../src/xml/diff';
import { parseXml, xmlTextContent } from '../src/xml/parse';

function firstError(text: string) {
  const r = parseXml(text);
  if (r.ok) throw new Error('expected an error');
  return r.errors[0]!;
}

function fixed(text: string): string {
  const e = firstError(text);
  expect(e.fix).toBeDefined();
  return applyEdits(text, e.fix!.edits);
}

describe('parseXml', () => {
  it('parses a document with declaration, attributes, text, CDATA, comments and PIs', () => {
    const r = parseXml('<?xml version="1.0" encoding="UTF-8"?>\n<!-- top -->\n<a x="1" y=\'two\'><b>hi &amp; bye</b><![CDATA[<raw>]]><?php echo 1; ?></a>');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.document.declaration).toEqual({ version: '1.0', encoding: 'UTF-8' });
    expect(r.document.children.map((c) => c.type)).toEqual(['comment', 'element']);
    const root = r.document.root;
    expect(root.attributes).toEqual([
      { name: 'x', value: '1' },
      { name: 'y', value: 'two' },
    ]);
    expect(xmlTextContent(root)).toBe('hi & bye<raw>');
    expect(root.children[2]).toEqual({ type: 'pi', target: 'php', value: 'echo 1; ' });
  });

  it('decodes character references and normalizes line endings', () => {
    const r = parseXml('<a t="a&#10;b">x&#x41;&#66;\r\ny</a>');
    expect(r.ok && r.document.root.attributes[0]!.value).toBe('a\nb');
    expect(r.ok && xmlTextContent(r.document.root)).toBe('xAB\ny');
  });

  it('ignores a byte order mark with a note', () => {
    const r = parseXml('﻿<a/>');
    expect(r.ok && r.notes.map((n) => n.code)).toEqual(['byte-order-mark']);
  });

  it('handles very deep nesting without recursion', () => {
    const depth = 50_000;
    const r = parseXml('<a>'.repeat(depth) + '</a>'.repeat(depth));
    expect(r.ok).toBe(true);
  });

  it('keeps DTD-defined entities as written', () => {
    const r = parseXml('<!DOCTYPE a [<!ENTITY c "©">]><a>&c;</a>');
    expect(r.ok && xmlTextContent(r.document.root)).toBe('&c;');
    expect(r.ok && r.notes.map((n) => n.code)).toContain('kept-unknown-entities');
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['<!-- only -->', 'no-root'],
    ['<a></a><b/>', 'multiple-roots'],
    ['hello <a/>', 'text-outside-root'],
    ['<a/> trailing', 'text-outside-root'],
    ['<a><b></a>', 'unclosed-tag'],
    ['<a><b>', 'unclosed-tag'],
    ['<a></b>', 'mismatched-tag'],
    ['<a></A>', 'mismatched-tag'],
    ['</a>', 'unexpected-close-tag'],
    ['<a x="1" x="2"/>', 'duplicate-attribute'],
    ['<a x=1/>', 'unquoted-attribute'],
    ['<input checked/>', 'missing-attribute-value'],
    ['<a x="1"y="2"/>', 'missing-attribute-space'],
    ['<a x="<"/>', 'lt-in-attribute'],
    ['<a>Tom & Jerry</a>', 'unescaped-ampersand'],
    ['<a>&nbsp;</a>', 'unknown-entity'],
    ['<a>&#0;</a>', 'invalid-character-reference'],
    ['<a><!-- x </a>', 'unclosed-comment'],
    ['<a><!-- a -- b --></a>', 'double-hyphen-in-comment'],
    ['<a><![CDATA[x</a>', 'unclosed-cdata'],
    ['<a>1 < 2</a>', 'invalid-name'],
    ['<1a/>', 'invalid-name'],
    ['<x:a/>', 'unbound-prefix'],
    ['<a>\u0001</a>', 'invalid-character'],
    [' <?xml version="1.0"?><a/>', 'misplaced-declaration'],
    ['<a', 'unclosed-start-tag'],
  ])('reports %j as %s', (text, code) => {
    expect(firstError(text).code).toBe(code);
  });

  it('gives line and column of the problem', () => {
    const e = firstError('<a>\n  <b>\n  </c>\n</a>');
    expect(e).toMatchObject({ code: 'mismatched-tag', line: 3, column: 3 });
  });

  it('accepts declared namespace prefixes, including on the element itself', () => {
    expect(parseXml('<s:Envelope xmlns:s="urn:x"><s:Body s:id="1"/></s:Envelope>').ok).toBe(true);
    expect(parseXml('<a xml:lang="en"/>').ok).toBe(true);
  });

  it.each([
    ['<a>Tom & Jerry</a>', '<a>Tom &amp; Jerry</a>'],
    ['<a></b>', '<a></a>'],
    ['<a x=1/>', '<a x="1"/>'],
    ['<a><b></a>', '<a><b></b></a>'],
    ['<a><b>', '<a><b></b></a>'],
    ['<a>&nbsp;</a>', '<a>&#160;</a>'],
    ['<a>1 < 2</a>', '<a>1 &lt; 2</a>'],
    ['<input checked/>', '<input checked="checked"/>'],
  ])('fixes %j', (text, expected) => {
    expect(fixed(text)).toBe(expected);
    expect(parseXml(expected).ok).toBe(true);
  });
});

describe('formatXml', () => {
  it('indents element-only content and keeps text and mixed content exact', () => {
    const r = formatXml('<?xml version="1.0"?><a><b>text</b><c x="1"/><p>Hello <i>there</i> you</p><!--c--></a>');
    expect(r).toEqual({
      ok: true,
      text: '<?xml version="1.0"?>\n<a>\n  <b>text</b>\n  <c x="1"/>\n  <p>Hello <i>there</i> you</p>\n  <!--c-->\n</a>\n',
    });
  });

  it('minifies, with options for comments and indentation', () => {
    expect(formatXml('<a>\n  <b> x </b>\n  <!-- c -->\n</a>', { minify: true, removeComments: true })).toEqual({ ok: true, text: '<a><b> x </b></a>' });
    expect(formatXml('<a><b/></a>', { indent: '\t' })).toEqual({ ok: true, text: '<a>\n\t<b/>\n</a>\n' });
  });

  it('respects xml:space="preserve"', () => {
    const src = '<a xml:space="preserve">\n <b/>\n</a>';
    expect(formatXml(src)).toEqual({ ok: true, text: `${src}\n` });
  });

  it('escapes text and attributes', () => {
    expect(formatXml('<a t="&quot;&lt;">&lt;&amp;&gt;</a>')).toEqual({ ok: true, text: '<a t="&quot;&lt;">&lt;&amp;&gt;</a>\n' });
  });

  it('returns parse errors', () => {
    expect(formatXml('<a>').ok).toBe(false);
  });
});

describe('xmlToJson', () => {
  const books = `<library>
    <book id="1" lang="en"><title>Dune</title><year>1965</year><zip>02134</zip></book>
    <book id="2"><title>Emma</title><year>1815</year><tag>classic</tag><tag>romance</tag></book>
    <shelf><book id="3"><title>Solo</title></book></shelf>
  </library>`;

  it('makes repeated elements arrays consistently, with typed values', () => {
    const r = xmlToJson(books);
    expect(r.ok && r.value).toEqual({
      library: {
        book: [
          { '@id': 1, '@lang': 'en', title: 'Dune', year: 1965, zip: '02134' },
          { '@id': 2, title: 'Emma', year: 1815, tag: ['classic', 'romance'] },
        ],
        shelf: { book: { '@id': 3, title: 'Solo' } },
      },
    });
  });

  it('supports options', () => {
    const r = xmlToJson('<a x="1">5<b/></a>', { inferTypes: false, attributePrefix: '_', textKey: 'value', includeRoot: false });
    expect(r.ok && r.value).toEqual({ _x: '1', b: '', value: '5' });
    const always = xmlToJson('<a><b>1</b></a>', { arrays: 'always' });
    expect(always.ok && always.value).toEqual({ a: [{ b: [1] }] });
    const ns = xmlToJson('<s:E xmlns:s="u"><s:B>x</s:B></s:E>', { stripPrefixes: true });
    expect(ns.ok && ns.value).toEqual({ E: { B: 'x' } });
  });

  it('keeps long numbers as text', () => {
    const r = xmlToJson('<a><id>12345678901234567890</id><p>3.50</p></a>');
    expect(r.ok && r.value).toEqual({ a: { id: '12345678901234567890', p: 3.5 } });
  });
});

describe('jsonToXml', () => {
  it('converts objects, arrays, attributes and text', () => {
    const r = jsonToXml('{"order":{"@id":7,"customer":"Ana & Co","items":[{"sku":"A"},{"sku":"B"}],"note":null}}');
    expect(r).toEqual({
      ok: true,
      notes: [],
      text: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<order id="7">',
        '  <customer>Ana &amp; Co</customer>',
        '  <items>',
        '    <sku>A</sku>',
        '  </items>',
        '  <items>',
        '    <sku>B</sku>',
        '  </items>',
        '  <note/>',
        '</order>',
        '',
      ].join('\n'),
    });
  });

  it('writes #text next to child elements as mixed content, unchanged', () => {
    const r = jsonToXml('{"p":{"#text":"Hi","b":"there"}}', { declaration: false });
    expect(r.ok && r.text).toBe('<p>Hi<b>there</b></p>\n');
  });

  it('wraps top-level arrays and renames invalid keys', () => {
    const r = jsonToXml('[{"first name":1,"2x":2}]', { declaration: false, minify: true });
    expect(r.ok && r.text).toBe('<root><item><first_name>1</first_name><_2x>2</_2x></item></root>');
    expect(r.ok && r.notes).toHaveLength(1);
  });

  it('round-trips through xmlToJson', () => {
    const json = { catalog: { product: [{ '@id': 1, name: 'A' }, { '@id': 2, name: 'B' }] } };
    const xml = jsonToXml(JSON.stringify(json));
    const back = xml.ok ? xmlToJson(xml.text) : null;
    expect(back?.ok && back.value).toEqual(json);
  });

  it('makes valid names', () => {
    expect(toXmlName('a b')).toBe('a_b');
    expect(toXmlName('1')).toBe('_1');
    expect(toXmlName('xmlFoo')).toBe('_xmlFoo');
    expect(toXmlName('')).toBe('_');
  });

  it('reports JSON errors', () => {
    expect(jsonToXml('{').ok).toBe(false);
  });
});

describe('diffXml', () => {
  const kinds = (r: ReturnType<typeof diffXml>) => (r.ok ? r.changes.map((c) => `${c.kind} ${c.xpath}${c.before !== undefined ? ` ${c.before}` : ''}${c.after !== undefined ? ` → ${c.after}` : ''}`) : r);

  it('finds identical documents equal, whatever the formatting and attribute order', () => {
    const r = diffXml('<a x="1" y="2"><b>hi</b></a>', '<a y="2"  x="1">\n  <b> hi </b>\n</a>\n');
    expect(r).toMatchObject({ ok: true, equal: true, changes: [] });
  });

  it('lists attribute, text and element changes with XPaths and lines', () => {
    const r = diffXml('<order id="7" status="paid">\n  <note>Leave at door</note>\n  <gift/>\n</order>', '<order id="7" status="shipped" carrier="DHL">\n  <note>Ring the bell</note>\n  <track>1Z9</track>\n</order>');
    expect(kinds(r)).toEqual([
      'changed /order/@status paid → shipped',
      'added /order/@carrier → DHL',
      'changed /order/note/text() Leave at door → Ring the bell',
      'removed /order/gift <gift/>',
      'added /order/track → <track>1Z9</track>',
    ]);
    if (!r.ok) throw new Error();
    expect(r.counts).toEqual({ added: 2, removed: 1, changed: 2 });
    expect(r.changes.find((c) => c.xpath === '/order/note/text()')).toMatchObject({ leftLine: 2, rightLine: 2 });
    expect(r.changes.find((c) => c.xpath === '/order/track')).toMatchObject({ rightLine: 3 });
  });

  it('matches repeated elements by an id-like attribute, so reordering is not a change', () => {
    const left = '<items><item sku="A1"><qty>1</qty></item><item sku="B2"><qty>2</qty></item></items>';
    const right = '<items><item sku="B2"><qty>3</qty></item><item sku="A1"><qty>1</qty></item><item sku="C3"/></items>';
    const r = diffXml(left, right);
    expect(kinds(r)).toEqual(["changed /items/item[@sku='B2']/qty/text() 2 → 3", "added /items/item[@sku='C3'] → <item sku=\"C3\"/>"]);
    if (r.ok) expect(r.matchedBy).toEqual({ '/items/item': 'sku' });
    // By position, the same edit reads as changes to item 1 and 2.
    expect(kinds(diffXml(left, right, { elements: 'index' }))).toContain('changed /items/item[1]/@sku A1 → B2');
  });

  it('quotes XPath literals that contain quotes', () => {
    const r = diffXml(`<r><p id="it's"/><p id='say "hi"'/></r>`, `<r><p id="it's" v="1"/><p id='say "hi"'/></r>`);
    expect(kinds(r)).toEqual([`added /r/p[@id="it's"]/@v → 1`]);
    const both = `<r><p id="a'b&quot;c" v="1"/><p id="x"/></r>`;
    expect(kinds(diffXml(both, both.replace('v="1"', 'v="2"')))).toEqual([`changed /r/p[@id=concat('a', "'", 'b"c')]/@v 1 → 2`]);
  });

  it('follows the whitespace, case and comment options', () => {
    expect(kinds(diffXml('<a>x  y</a>', '<a>x y</a>', { ignoreWhitespace: false }))).toEqual(['changed /a/text() x  y → x y']);
    expect(diffXml('<a k="Yes">Hi</a>', '<a k="yes">hi</a>', { ignoreCase: true })).toMatchObject({ equal: true });
    expect(diffXml('<a><!-- v1 --></a>', '<a><!-- v2 --></a>')).toMatchObject({ equal: true });
    expect(kinds(diffXml('<a><!-- v1 --></a>', '<a><!-- v2 --></a>', { ignoreComments: false }))).toEqual(['changed /a/comment() v1 → v2']);
  });

  it('reports a different root, and parse errors by side', () => {
    expect(kinds(diffXml('<a/>', '<b/>'))).toEqual(['removed /a <a/>', 'added /b → <b/>']);
    expect(diffXml('<a>', '<a/>')).toMatchObject({ ok: false, side: 'left' });
    expect(diffXml('<a/>', '<a></b>')).toMatchObject({ ok: false, side: 'right' });
  });

  it('handles deep nesting and caps the list but not the counts', () => {
    const deep = (leaf: string) => '<n>'.repeat(20000) + leaf + '</n>'.repeat(20000);
    const r = diffXml(deep('a'), deep('b'));
    expect(r.ok && r.counts.changed).toBe(1);
    // A different root that is too deep to write out still gets a preview.
    const roots = diffXml(deep('a'), '<other/>');
    expect(roots.ok && roots.changes[0]!.before).toBe('<n>…');
    const many = (v: number) => `<r>${Array.from({ length: 50 }, (_, i) => `<i v="${i * v}"/>`).join('')}</r>`;
    const capped = diffXml(many(1), many(2), { limit: 10 });
    expect(capped).toMatchObject({ ok: true, truncated: true, counts: { changed: 49 } });
    expect(capped.ok && capped.changes.length).toBe(10);
  });
});
