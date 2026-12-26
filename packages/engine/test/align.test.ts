import { describe, expect, it } from 'vitest';
import { alignJson, changedSpan, diffAnchor } from '../src/transform/align';
import { diffJson } from '../src/transform/diff';
import { xmlAnchor } from '../src/xml/align';
import { diffXml } from '../src/xml/diff';
import { parseXml } from '../src/xml/parse';
import type { AlignedView } from '../src/transform/align';

const side = (view: AlignedView, s: 'left' | 'right') =>
  view.rows.flatMap((r) => (r[s] ? [r[s]!.text] : [])).join('\n');

/** Deep equality with object key order ignored. */
const canon = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v;

function checkNumbers(view: AlignedView) {
  let l = 0;
  let r = 0;
  for (const row of view.rows) {
    if (row.left) expect(row.leftNo).toBe(++l);
    else expect(row.leftNo).toBeUndefined();
    if (row.right) expect(row.rightNo).toBe(++r);
    else expect(row.rightNo).toBeUndefined();
  }
}

const LEFT = `{"order":"ORD-1043","status":"paid","customer":{"name":"Daniel","email":"d@x.com"},"items":[{"sku":"A100","qty":1},{"sku":"B220","qty":2}],"coupon":"W10"}`;
const RIGHT = `{"order":"ORD-1043","status":"shipped","customer":{"name":"Daniel","email":"dd@x.com"},"items":[{"sku":"B220","qty":3},{"sku":"A100","qty":1},{"sku":"C310","qty":1}],"trackingId":"1Z"}`;

describe('alignJson', () => {
  it('lines both documents up, with each difference highlighted where it is', () => {
    const r = diffJson(LEFT, RIGHT, { aligned: true });
    if (!r.ok) throw new Error('parse');
    const view = r.view!;
    const row = (kind: string, text: string) => view.rows.find((x) => x.kind === kind && (x.left?.text ?? x.right?.text)!.trim() === text);
    expect(row('changed', '"status": "paid",')!.right!.text).toBe('  "status": "shipped",');
    expect(row('changed', '"status": "paid",')!.left!.mark).toEqual([13, 16]);
    expect(row('removed', '"coupon": "W10"')!.right).toBeUndefined();
    expect(row('added', '"trackingId": "1Z"')!.left).toBeUndefined();
    // Items matched by sku sit side by side, though B220 moved on the right.
    expect(row('changed', '"qty": 2')!.right!.text.trim()).toBe('"qty": 3');
    for (const c of r.changes) {
      const at = view.anchors[diffAnchor(c.kind, c.jsonPath)];
      expect(at, c.jsonPath).toBeDefined();
      expect(view.rows[at!]!.kind).toBe(c.kind);
    }
    expect(JSON.parse(side(view, 'left'))).toEqual(JSON.parse(LEFT));
    // The right side follows the left's order for matched items, then lists the new ones.
    expect(canon(JSON.parse(side(view, 'right')))).toEqual(canon({ ...JSON.parse(RIGHT), items: [{ sku: 'A100', qty: 1 }, { sku: 'B220', qty: 3 }, { sku: 'C310', qty: 1 }] }));
    checkNumbers(view);
  });

  it('shows identical documents as unchanged rows only', () => {
    const r = diffJson('{"a":[1,{"b":null}],"c":{}}', '{"c":{},"a":[1,{"b":null}]}', { aligned: true });
    if (!r.ok) throw new Error('parse');
    expect(r.view!.rows.every((x) => x.kind === 'same')).toBe(true);
  });

  it('puts a value replaced by another kind side by side', () => {
    const r = diffJson('{"a":{"x":1,"y":2}}', '{"a":[1]}', { aligned: true });
    if (!r.ok) throw new Error('parse');
    const changed = r.view!.rows.filter((x) => x.kind === 'changed');
    expect(changed.map((x) => [x.left?.text, x.right?.text])).toEqual([
      ['  "a": {', '  "a": ['],
      ['    "x": 1,', '    1'],
      ['    "y": 2', '  ]'],
      ['  }', undefined],
    ]);
  });

  it('keeps every row valid JSON on each side, for random documents', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)] as T;
    const value = (depth: number): unknown => {
      const r = rand();
      if (depth < 3 && r < 0.25) return Object.fromEntries(Array.from({ length: Math.floor(rand() * 4) }, () => [pick(['a', 'b', 'c', 'id', 'x y']), value(depth + 1)]));
      if (depth < 3 && r < 0.45) return Array.from({ length: Math.floor(rand() * 4) }, () => (rand() < 0.5 ? { id: Math.floor(rand() * 4), v: value(depth + 1) } : value(depth + 1)));
      return pick([null, true, 1, 2.5, 'x', 'X', '"q"', '']);
    };
    for (let i = 0; i < 300; i++) {
      const a = value(0);
      const b = rand() < 0.3 ? a : value(0);
      for (const arrays of ['index', 'auto'] as const) {
        const r = diffJson(JSON.stringify(a), JSON.stringify(b), { aligned: true, arrays, ignoreCase: rand() < 0.2 });
        if (!r.ok) throw new Error('parse');
        const view = r.view!;
        expect(JSON.parse(side(view, 'left'))).toEqual(a);
        const right = JSON.parse(side(view, 'right'));
        if (arrays === 'index') expect(canon(right)).toEqual(canon(b));
        for (const c of r.changes) expect(view.anchors[diffAnchor(c.kind, c.jsonPath)], `${JSON.stringify([a, b])} ${c.jsonPath}`).toBeDefined();
        if (r.equal) expect(view.rows.every((x) => x.kind === 'same')).toBe(true);
        checkNumbers(view);
      }
    }
  });

  it('stops at the row limit, and handles very deep documents', () => {
    const big = JSON.stringify(Array.from({ length: 30_000 }, (_, i) => i));
    const r = diffJson(big, '[]', { aligned: true });
    if (!r.ok) throw new Error('parse');
    expect(r.view!.rows.length).toBe(20_000);
    expect(r.view!.truncated).toBe(true);
    // Built directly: the parser has its own depth limit; the view must not.
    const deep = (leaf: number) => {
      let v: unknown = leaf;
      for (let i = 0; i < 5000; i++) v = [v];
      return v as never;
    };
    expect(alignJson(deep(1), deep(2)).rows.filter((x) => x.kind === 'changed')).toHaveLength(1);
  });

  it('marks only the part of a value that changed', () => {
    // The shared start and end (here the quotes and the final d) are left unmarked.
    expect(changedSpan('"paid"', '"shipped"')).toEqual([1, 4, 7]);
    expect(changedSpan('1200', '1300')).toEqual([1, 2, 2]);
    // A pure insertion marks the whole value on both sides.
    expect(changedSpan('"ab"', '"abc"')).toEqual([0, 4, 5]);
  });
});

const XL = `<order id="1" status="paid"><items><item sku="A100" qty="1"/><item sku="B220" qty="2"/></items><coupon>W10</coupon><note>hi &amp; bye</note></order>`;
const XR = `<order status="shipped" id="1"><items><item qty="3" sku="B220"/><item sku="A100" qty="1"/><item sku="C310" qty="1"/></items><note>hello &amp; bye</note></order>`;

describe('alignXml', () => {
  it('lines both documents up, with each difference reachable from the list', () => {
    const r = diffXml(XL, XR, { aligned: true });
    if (!r.ok) throw new Error('parse');
    const view = r.view!;
    const texts = view.rows.map((x) => `${x.kind} ${x.left?.text.trim() ?? '-'} | ${x.right?.text.trim() ?? '-'}`);
    expect(texts).toEqual([
      'changed <order id="1" status="paid"> | <order id="1" status="shipped">',
      'same <items> | <items>',
      'same <item sku="A100" qty="1"/> | <item sku="A100" qty="1"/>',
      'changed <item sku="B220" qty="2"/> | <item sku="B220" qty="3"/>',
      'added - | <item sku="C310" qty="1"/>',
      'same </items> | </items>',
      'removed <coupon>W10</coupon> | -',
      'changed <note>hi &amp; bye</note> | <note>hello &amp; bye</note>',
      'same </order> | </order>',
    ]);
    // Attribute order is ignored, so only the changed value is marked.
    const [start, end] = view.rows[0]!.left!.mark!;
    expect(view.rows[0]!.left!.text.slice(start, end)).toBe('pai');
    for (const c of r.changes) expect(view.anchors[xmlAnchor(c)], c.xpath).toBeDefined();
    expect(parseXml(side(view, 'left')).ok).toBe(true);
    expect(parseXml(side(view, 'right')).ok).toBe(true);
    checkNumbers(view);
  });

  it('shows mixed text, comments and whole-element changes', () => {
    const r = diffXml('<a>lead<b/><!--x--></a>', '<a><b/><c><d/></c><!--y--></a>', { aligned: true, ignoreComments: false });
    if (!r.ok) throw new Error('parse');
    const view = r.view!;
    expect(view.rows.map((x) => x.kind)).toEqual(['same', 'removed', 'changed', 'same', 'added', 'added', 'added', 'same']);
    for (const c of r.changes) expect(view.anchors[xmlAnchor(c)], c.xpath).toBeDefined();
    const roots = diffXml('<a/>', '<b/>', { aligned: true });
    if (!roots.ok) throw new Error('parse');
    expect(roots.view!.rows.map((x) => x.kind)).toEqual(['removed', 'added']);
  });

  it('handles very deep documents', () => {
    const deep = (leaf: string) => '<e>'.repeat(3000) + leaf + '</e>'.repeat(3000);
    const r = diffXml(deep('1'), deep('2'), { aligned: true });
    if (!r.ok) throw new Error('parse');
    expect(r.view!.rows.filter((x) => x.kind === 'changed')).toHaveLength(1);
  });
});
