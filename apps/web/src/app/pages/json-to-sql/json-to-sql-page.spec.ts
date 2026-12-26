import { renderTool } from '../../testing/render-tool';
import { JsonToSqlPage } from './json-to-sql-page';

describe('JsonToSqlPage', () => {
  it('converts the sample into linked tables', async () => {
    const { output, stats } = await renderTool(JsonToSqlPage);
    expect(output()).toContain('CREATE TABLE "orders" (\n  "id" INTEGER NOT NULL,');
    expect(output()).toContain('CREATE TABLE "order_items" (');
    expect(output()).toContain('FOREIGN KEY ("order_id") REFERENCES "orders" ("id")');
    expect(output()).toContain("'Ana O''Neil'");
    expect(stats()).toBe('2 tables · 5 rows');
  });

  it('applies the options', async () => {
    const { output, el, choose } = await renderTool(JsonToSqlPage, { text: '[{"id":1,"tags":["a"]},{"id":2,"tags":[]}]' });
    await choose(el.querySelector<HTMLSelectElement>('.out select')!, 'mysql');
    expect(output()).toContain('CREATE TABLE `data`');
    await choose(el.querySelector<HTMLInputElement>('.bar input[type=text]')!, 'People');
    expect(output()).toContain('CREATE TABLE `people`');
    const [nested, rows] = Array.from(el.querySelectorAll<HTMLSelectElement>('.bar select'));
    await choose(rows!, '1');
    expect(output()!.match(/^INSERT INTO/gm)).toHaveLength(2);
    await choose(nested!, 'json');
    const [create, drop] = Array.from(el.querySelectorAll<HTMLInputElement>('.bar input[type=checkbox]'));
    await choose(drop!, true);
    expect(output()).toMatch(/^DROP TABLE IF EXISTS `people`;/);
    await choose(create!, false);
    expect(output()).not.toContain('CREATE TABLE');
    // Eight option changes, each waiting for the engine: slower than the default 5 s on a busy machine.
  }, 15_000);

  it('shows problems in invalid JSON', async () => {
    const { el } = await renderTool(JsonToSqlPage, { text: '{"a": 1,}' });
    expect(el.querySelector('app-problems-list')?.textContent).toContain('Ln 1');
  });
});
