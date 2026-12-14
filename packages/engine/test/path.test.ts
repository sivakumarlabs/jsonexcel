import { describe, expect, it } from 'vitest';
import { getAt, toJavaScriptPath, toJqPath, toJsonPath, toPythonPath, type JsonValue } from '../src';

describe('path formatting', () => {
  const path = ['orders', 0, 'customer', 'first name'];

  it('renders JSONPath', () => {
    expect(toJsonPath(path)).toBe("$.orders[0].customer['first name']");
    expect(toJsonPath(['orders', null, 'items', null])).toBe('$.orders[*].items[*]');
    expect(toJsonPath([])).toBe('$');
    expect(toJsonPath(["it's"])).toBe("$['it\\'s']");
  });

  it('renders JavaScript, Python and jq', () => {
    expect(toJavaScriptPath(path)).toBe('data.orders[0].customer["first name"]');
    expect(toPythonPath(path)).toBe('data["orders"][0]["customer"]["first name"]');
    expect(toJqPath(path)).toBe('.orders[0].customer."first name"');
    expect(toJqPath([])).toBe('.');
    expect(toJqPath(['a', null, 'b'])).toBe('.a[].b');
  });
});

describe('getAt', () => {
  const doc: JsonValue = { a: [{ b: 1 }], 'x.y': 2 };

  it('follows keys and indexes', () => {
    expect(getAt(doc, ['a', 0, 'b'])).toBe(1);
    expect(getAt(doc, ['x.y'])).toBe(2);
    expect(getAt(doc, ['a', 5])).toBeUndefined();
    expect(getAt(doc, ['missing', 'deeper'])).toBeUndefined();
  });

  it('never reads inherited properties', () => {
    expect(getAt(doc, ['constructor'])).toBeUndefined();
    expect(getAt(doc, ['__proto__'])).toBeUndefined();
    expect(getAt(doc, ['a', 'length'])).toBeUndefined();
  });
});
