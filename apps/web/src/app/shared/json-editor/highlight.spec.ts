import { LineStates, State, type Syntax, type Token, detectSyntax, lineStarts, tokenizeLine } from './highlight';

/** "class:text" pairs, leaving plain text out, to keep expectations short. */
function colored(syntax: Syntax, line: string, state = State.Text): string[] {
  return tokenizeLine(syntax, line, state)
    .tokens.filter((t) => t.c)
    .map((t) => `${t.c}:${t.t}`);
}

function tokens(syntax: Syntax, text: string): Token[][] {
  const { starts } = lineStarts(text);
  const doc = new LineStates(syntax, text, starts);
  const out: Token[][] = [];
  for (let i = 0; i < doc.count; i++) out.push(tokenizeLine(syntax, doc.line(i), doc.at(i)).tokens);
  return out;
}

describe('syntax colouring', () => {
  it('guesses JSON or XML from the first character', () => {
    expect(detectSyntax('  \n{"a": 1}')).toBe('json');
    expect(detectSyntax('[1]')).toBe('json');
    expect(detectSyntax('\uFEFF<root/>'.slice(1))).toBe('xml');
    expect(detectSyntax('name,team\nAda,7')).toBeNull();
    expect(detectSyntax('CREATE TABLE "t" ();')).toBeNull();
    expect(detectSyntax('export interface Root {}')).toBeNull();
    expect(detectSyntax('   ')).toBeNull();
  });

  it('colours JSON keys, strings, numbers, literals and punctuation', () => {
    expect(colored('json', '  "id": 1041, "paid": true, "note": null, "tags": ["a\\"b", -1.5e3],')).toEqual([
      'k:"id"', 'p::', 'n:1041', 'p:,',
      'k:"paid"', 'p::', 'b:true', 'p:,',
      'k:"note"', 'p::', 'b:null', 'p:,',
      'k:"tags"', 'p::', 'p:[', 's:"a\\"b"', 'p:,', 'n:-1.5e3', 'p:]', 'p:,',
    ]);
  });

  it('colours what Repair accepts: comments, single quotes and bare keys', () => {
    expect(colored('json', "{name: 'Ada', // who")).toEqual(['p:{', 'k:name', 'p::', "s:'Ada'", 'p:,', 'c:// who']);
    const doc = tokens('json', '{ /* one\ntwo */ "a": 1 }');
    expect(doc[0].filter((t) => t.c === 'c').map((t) => t.t)).toEqual(['/* one']);
    expect(doc[1].filter((t) => t.c).map((t) => `${t.c}:${t.t}`)).toEqual(['c:two */', 'k:"a"', 'p::', 'n:1', 'p:}']);
  });

  it('never fails on broken JSON: an unclosed string runs to the end of the line', () => {
    expect(colored('json', '{"a": "open')).toEqual(['p:{', 'k:"a"', 'p::', 's:"open']);
    expect(colored('json', '"trail\\')).toEqual(['s:"trail\\']);
  });

  it('colours XML tags, attributes, values, entities and comments', () => {
    expect(colored('xml', '<?xml version="1.0"?><a:order id="1" note=\'x &amp; y\'>Ana &lt;3<!-- c --><b/></a:order>')).toEqual([
      'p:<?xml version="1.0"?>',
      'p:<', 't:a:order', 'a:id', 'p:=', 's:"', 's:1"', 'a:note', 'p:=', "s:'", "s:x &amp; y'", 'p:>',
      'e:&lt;',
      'c:<!-- c -->',
      'p:<', 't:b', 'p:/>',
      'p:</', 't:a:order', 'p:>',
    ]);
  });

  it('carries XML comments, CDATA, tags and attribute values across lines', () => {
    const doc = tokens('xml', '<!-- a\nb -->\n<item\n  id="1\n2"\n>\n<![CDATA[x\n<y>]]>');
    const classes = doc.map((line) => line.filter((t) => t.c).map((t) => `${t.c}:${t.t}`));
    expect(classes).toEqual([
      ['c:<!-- a'],
      ['c:b -->'],
      ['p:<', 't:item'],
      ['a:id', 'p:=', 's:"', 's:1'],
      ['s:2"'],
      ['p:>'],
      ['p:<![CDATA['],
      ['p:]]>'],
    ]);
  });

  it('keeps every character: tokens always join back into the line', () => {
    let seed = 7;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) % n);
    const alphabet = ['{', '}', '[', ']', '"', "'", ':', ',', '\\', '/', '*', '<', '>', '!', '-', '?', '=', '&', ';', '#', 'a', 'Z', '1', '.', 'e', 'é', '😀', '\t', ' ', '\n', 'true', 'null', '<!--', '-->', '<![CDATA[', ']]>'];
    for (const syntax of ['json', 'xml'] as const) {
      for (let run = 0; run < 300; run++) {
        let text = '';
        for (let i = rand(80); i > 0; i--) text += alphabet[rand(alphabet.length)];
        const lines = tokens(syntax, text);
        expect(lines.map((line) => line.map((t) => t.t).join('')).join('\n')).toBe(text);
        for (const line of lines) for (const t of line) expect(t.t.length).toBeGreaterThan(0);
      }
    }
  });

  it('finds line starts and the longest line', () => {
    const { starts, longest } = lineStarts('ab\n\ncdef');
    expect([...starts]).toEqual([0, 3, 4]);
    expect(longest).toBe(4);
  });
});
