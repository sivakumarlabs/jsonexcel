import { PGlite } from '@electric-sql/pglite';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonToSql, sqlName, type JsonToSqlOptions } from '../src/write/sql';

function generate(json: unknown, options?: JsonToSqlOptions): string {
  const r = jsonToSql(typeof json === 'string' ? json : JSON.stringify(json), options);
  if (!r.ok) throw new Error(r.errors[0]?.title);
  return r.text;
}

const ORDERS = {
  orders: [
    {
      id: 1041,
      status: 'paid',
      createdAt: '2024-05-01T09:30:00Z',
      day: '2024-05-01',
      total: 98.5,
      paid: true,
      customer: { name: "Ana O'Neil", 'e-mail': 'ana@example.com' },
      items: [
        { sku: 'A-100', qty: 2 },
        { sku: 'B-220', qty: 1 },
      ],
      tags: ['gift', 'express'],
    },
    {
      id: 1042,
      status: 'new',
      createdAt: '2024-05-02T10:00:00+05:30',
      day: '2024-05-02',
      total: 10,
      paid: false,
      customer: { name: 'Ben \\ Kim' },
      items: [],
      tags: [],
    },
  ],
};

describe('jsonToSql: PostgreSQL', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await db.waitReady;
  });
  afterAll(async () => {
    await db.close();
  });

  it('writes linked tables that PostgreSQL runs, and reads back the same data', async () => {
    const sql = generate(ORDERS);
    expect(sql).toContain('CREATE TABLE "orders" (\n  "id" INTEGER NOT NULL,\n  "status" TEXT,\n  "created_at" TIMESTAMPTZ,');
    expect(sql).toContain('  "total" DOUBLE PRECISION,\n  "paid" BOOLEAN,\n  "customer_name" TEXT,\n  "customer_e_mail" TEXT,\n  "tags" JSONB,\n  PRIMARY KEY ("id")\n);');
    expect(sql).toContain('CREATE TABLE "order_items" (\n  "order_id" INTEGER,\n  "sku" TEXT,\n  "qty" INTEGER,\n  FOREIGN KEY ("order_id") REFERENCES "orders" ("id")\n);');
    await db.exec(sql);
    const orders = await db.query<Record<string, unknown>>(
      `SELECT id, status, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS utc, day::text AS day, total, paid, customer_name, customer_e_mail, tags FROM orders ORDER BY id`,
    );
    expect(orders.rows).toEqual([
      { id: 1041, status: 'paid', utc: '2024-05-01 09:30', day: '2024-05-01', total: 98.5, paid: true, customer_name: "Ana O'Neil", customer_e_mail: 'ana@example.com', tags: ['gift', 'express'] },
      { id: 1042, status: 'new', utc: '2024-05-02 04:30', day: '2024-05-02', total: 10, paid: false, customer_name: 'Ben \\ Kim', customer_e_mail: null, tags: [] },
    ]);
    const items = await db.query('SELECT order_id, sku, qty FROM order_items ORDER BY sku');
    expect(items.rows).toEqual([
      { order_id: 1041, sku: 'A-100', qty: 2 },
      { order_id: 1041, sku: 'B-220', qty: 1 },
    ]);
  });

  it('keeps awkward text, reserved words and huge integers exact', async () => {
    const rows = [
      { user: 'x', order: 1, text: "it's \"quoted\"\nnew line\ttab \\ backslash 😀 ü", big: 12345678901234567890, nul: 'a\u0000b' },
      { user: 'y', order: 2, text: '', big: 1, nul: null },
    ];
    const r = jsonToSql(JSON.stringify(rows).replace('12345678901234567000', '12345678901234567890'), { tableName: 'select', dropTables: true });
    if (!r.ok) throw new Error('failed');
    expect(r.notes.join(' ')).toMatch(/too large to store exactly/);
    expect(r.notes.join(' ')).toMatch(/NUL characters/);
    await db.exec(r.text);
    const back = await db.query<Record<string, unknown>>('SELECT "user", "order", "text", big, nul FROM "select" ORDER BY "order"');
    expect(back.rows).toEqual([
      { user: 'x', order: 1, text: rows[0]!.text, big: '12345678901234567890', nul: 'ab' },
      { user: 'y', order: 2, text: '', big: '1', nul: null },
    ]);
  });

  it('runs random documents in PostgreSQL and SQLite, with every row', { timeout: 60_000 }, async () => {
    let seed = 11;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)] as T;
    const keys = ['id', 'name', 'Order', 'user', 'e-mail', 'createdAt', '2nd', 'items', 'tags', 'meta'];
    const scalar = () => pick<unknown>([null, true, false, 0, -7, 3.25, 2_500_000_000, 'x', "it's", 'a\\b', 'ü😀', '2024-05-01', '2024-05-01T09:30:00Z', '']);
    const record = (depth: number): Record<string, unknown> => {
      const obj: Record<string, unknown> = {};
      for (const k of keys) {
        const r = rand();
        if (r < 0.45) obj[k] = scalar();
        else if (r < 0.55 && depth < 2) obj[k] = Array.from({ length: Math.floor(rand() * 3) }, () => record(depth + 1));
        else if (r < 0.62) obj[k] = Array.from({ length: Math.floor(rand() * 3) }, scalar);
        else if (r < 0.68 && depth < 2) obj[k] = record(depth + 1);
      }
      return obj;
    };
    for (let i = 0; i < 40; i++) {
      const doc = Array.from({ length: 1 + Math.floor(rand() * 5) }, () => record(0));
      for (const dialect of ['postgresql', 'sqlite'] as const) {
        const r = jsonToSql(JSON.stringify(doc), { dialect, tableName: `fuzz_${i}` });
        if (!r.ok) throw new Error('failed');
        if (dialect === 'postgresql') {
          await db.exec(r.text);
          for (const t of r.tables) {
            const n = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM "${t.name}"`);
            expect(n.rows[0]!.n, JSON.stringify(doc)).toBe(t.rows);
          }
        } else {
          const lite = new DatabaseSync(':memory:');
          lite.exec(r.text);
          for (const t of r.tables) expect(lite.prepare(`SELECT count(*) AS n FROM "${t.name}"`).get()).toEqual({ n: t.rows });
          lite.close();
        }
      }
    }
  });

  it('runs one INSERT per row, and JSON columns for nested lists', async () => {
    const sql = generate(ORDERS, { nested: 'json', rowsPerInsert: 1, tableName: 'orders_json' });
    expect(sql).not.toContain('order_items');
    expect(sql.match(/^INSERT INTO/gm)).toHaveLength(2);
    await db.exec(sql);
    const back = await db.query<{ items: unknown }>('SELECT items FROM orders_json ORDER BY id');
    expect(back.rows[0]!.items).toEqual(ORDERS.orders[0]!.items);
  });
});

describe('jsonToSql: SQLite', () => {
  it('writes SQL that SQLite runs, and reads back the same data', () => {
    const sql = generate(ORDERS, { dialect: 'sqlite' });
    expect(sql).toContain('"paid" INTEGER');
    const db = new DatabaseSync(':memory:');
    db.exec(sql);
    expect(db.prepare('SELECT id, created_at, day, total, paid, customer_name, tags FROM orders ORDER BY id').all()).toEqual([
      { id: 1041, created_at: '2024-05-01T09:30:00Z', day: '2024-05-01', total: 98.5, paid: 1, customer_name: "Ana O'Neil", tags: '["gift","express"]' },
      { id: 1042, created_at: '2024-05-02T10:00:00+05:30', day: '2024-05-02', total: 10, paid: 0, customer_name: 'Ben \\ Kim', tags: '[]' },
    ]);
    expect(db.prepare('SELECT count(*) AS n FROM order_items WHERE order_id = 1041').get()).toEqual({ n: 2 });
    db.close();
  });

  it('handles a plain list of values, a single object and deeper nesting', () => {
    const db = new DatabaseSync(':memory:');
    db.exec(generate([1, 2, 3], { dialect: 'sqlite', tableName: 'numbers' }));
    expect(db.prepare('SELECT count(*) AS n FROM numbers').get()).toEqual({ n: 3 });
    const deep = { name: 'shop', departments: [{ name: 'tools', products: [{ sku: 'T1' }, { sku: 'T2' }] }, { name: 'toys', products: [] }] };
    const sql = generate(deep, { dialect: 'sqlite' });
    db.exec(sql);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((r) => (r as { name: string }).name);
    expect(tables).toHaveLength(3);
    db.close();
  });
});

describe('jsonToSql: MySQL and SQL Server', () => {
  it('uses MySQL quoting, escapes backslashes and converts zoned times to UTC', () => {
    const r = jsonToSql(JSON.stringify(ORDERS), { dialect: 'mysql' });
    if (!r.ok) throw new Error('failed');
    expect(r.text).toContain('CREATE TABLE `orders` (\n  `id` INTEGER NOT NULL,\n  `status` VARCHAR(255),\n  `created_at` DATETIME(6),');
    expect(r.text).toContain('`tags` JSON');
    expect(r.text).toContain("(1041, 'paid', '2024-05-01 09:30:00', '2024-05-01', 98.5, TRUE, 'Ana O''Neil'");
    expect(r.text).toContain("'2024-05-02 04:30:00'");
    expect(r.text).toContain("'Ben \\\\ Kim'");
    expect(r.notes.join(' ')).toMatch(/converted to UTC/);
  });

  it('uses SQL Server brackets, N strings, BIT and DATETIMEOFFSET', () => {
    const sql = generate(ORDERS, { dialect: 'sqlserver', rowsPerInsert: 5000 });
    expect(sql).toContain('CREATE TABLE [orders] (\n  [id] INT NOT NULL,\n  [status] NVARCHAR(255),\n  [created_at] DATETIMEOFFSET,');
    expect(sql).toContain('[paid] BIT');
    expect(sql).toContain("(1041, N'paid', '2024-05-01T09:30:00+00:00', '2024-05-01', 98.5, 1, N'Ana O''Neil'");
    expect(sql).toContain("'2024-05-02T10:00:00+05:30'");
  });

  it('caps SQL Server inserts at 1,000 rows', () => {
    const rows = Array.from({ length: 2500 }, (_, i) => ({ n: i }));
    const sql = generate(rows, { dialect: 'sqlserver', rowsPerInsert: 5000 });
    expect(sql.match(/^INSERT INTO/gm)).toHaveLength(3);
  });

  it('gives linked key columns the same type in both tables', () => {
    const big = { orders: [{ id: 3_000_000_000, items: [{ x: 1 }] }, { id: 1, items: [{ x: 2 }] }] };
    const sql = generate(big, { dialect: 'mysql' });
    expect(sql).toContain('`id` BIGINT NOT NULL');
    expect(sql).toContain('`order_id` BIGINT');
  });
});

describe('jsonToSql: problems', () => {
  it('reports invalid JSON', () => {
    const r = jsonToSql('{"a": 1,}');
    expect(r.ok).toBe(false);
  });

  it('makes names SQL-friendly', () => {
    expect(sqlName('createdAt', 'c')).toBe('created_at');
    expect(sqlName('customer.e-mail', 'c')).toBe('customer_e_mail');
    expect(sqlName('2fa', 'column')).toBe('column_2fa');
    expect(sqlName('!!!', 'column')).toBe('column');
  });
});
