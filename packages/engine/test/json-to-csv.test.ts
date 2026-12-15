import { describe, expect, it } from 'vitest';
import { EngineSession, jsonToCsv, type JsonToCsvResult } from '../src';

function ok(r: JsonToCsvResult) {
  if (!r.ok) throw new Error('expected success');
  return r;
}

const PEOPLE = JSON.stringify([
  { name: 'Ada Lovelace', team: { id: 7, label: 'Research' }, remote: true },
  { name: 'Alan Turing', team: { id: 3, label: 'Platform' }, remote: false },
  { name: 'Grace Hopper', team: { id: 7, label: 'Research' }, remote: true },
]);

describe('jsonToCsv (JSON to CSV page claims)', () => {
  it('turns the mockup example into the mockup CSV', () => {
    const r = ok(jsonToCsv(PEOPLE));
    expect(r.text).toBe(
      'name,team.id,team.label,remote\r\nAda Lovelace,7,Research,true\r\nAlan Turing,3,Platform,false\r\nGrace Hopper,7,Research,true\r\n',
    );
    expect(r.rows).toBe(3);
    expect(r.columns).toEqual(['name', 'team.id', 'team.label', 'remote']);
    expect(r.table).toBeNull();
  });

  it('joins arrays of values with "; " by default', () => {
    expect(ok(jsonToCsv('[{"id":1,"tags":["a","b"]}]')).text).toBe('id,tags\r\n1,a; b\r\n');
  });

  it('gives each item of an array of objects its own row, repeating parent values', () => {
    const r = ok(jsonToCsv('[{"id":1,"items":[{"sku":"A"},{"sku":"B"}]},{"id":2,"items":[{"sku":"C"}]}]'));
    expect(r.text).toBe('id,items.sku\r\n1,A\r\n1,B\r\n2,C\r\n');
  });

  it('leaves missing keys as empty cells', () => {
    expect(ok(jsonToCsv('[{"a":1,"email":"x@y.z"},{"a":2}]')).text).toBe('a,email\r\n1,x@y.z\r\n2,\r\n');
  });

  it('lets each rule be changed', () => {
    const doc = '[{"id":1,"tags":["a","b"],"items":[{"sku":"A"},{"sku":"B"}]}]';
    expect(ok(jsonToCsv(doc, { valueArrays: 'columns', objectArrays: 'json' })).text).toBe(
      'id,tags[0],tags[1],items\r\n1,a,b,"[{""sku"":""A""},{""sku"":""B""}]"\r\n',
    );
    expect(ok(jsonToCsv(doc, { valueArrays: 'json', objectArrays: 'join' })).columns).toEqual(['id', 'tags', 'items']);
  });

  it('uses the chosen delimiter and quotes fields that need it', () => {
    expect(ok(jsonToCsv('[{"a":"x;y","b":"say \\"hi\\""}]', { delimiter: ';' })).text).toBe('a;b\r\n"x;y";"say ""hi"""\r\n');
    expect(ok(jsonToCsv('[{"a":1,"b":2}]', { delimiter: '\t' })).text).toBe('a\tb\r\n1\t2\r\n');
  });

  it('adds a UTF-8 byte order mark only when asked, and keeps Unicode intact', () => {
    expect(ok(jsonToCsv('[{"city":"São Paulo"}]')).text).toBe('city\r\nSão Paulo\r\n');
    expect(ok(jsonToCsv('[{"city":"São Paulo"}]', { bom: true })).text.charCodeAt(0)).toBe(0xfeff);
  });

  it('protects against formulas and keeps big integers exact', () => {
    const r = ok(jsonToCsv('[{"f":"=1+1","id":12345678901234567890,"n":-5}]'));
    expect(r.text).toBe("f,id,n\r\n'=1+1,12345678901234567890,-5\r\n");
  });

  it('reads JSON Lines and says which list it converted', () => {
    expect(ok(jsonToCsv('{"a":1}\n{"a":2}\n')).rows).toBe(2);
    const r = ok(jsonToCsv('{"meta":{"v":1},"orders":[{"id":1},{"id":2}]}'));
    expect(r.table).toBe('$.orders');
    expect(r.notes.join(' ')).toContain('Converted the list at $.orders');
    expect(r.text).toBe('id\r\n1\r\n2\r\n');
  });

  it('reports syntax errors', () => {
    const r = jsonToCsv('[{"a":1},]');
    expect(r.ok).toBe(false);
  });

  it('is available as a stateless worker operation', () => {
    const session = new EngineSession();
    const r = session.handle({ op: 'json-to-csv', text: PEOPLE, options: { delimiter: ';' } }) as JsonToCsvResult;
    expect(r.ok && r.text.split('\r\n')[0]).toBe('name;team.id;team.label;remote');
    expect(session.hasDocument).toBe(false);
  });
});
