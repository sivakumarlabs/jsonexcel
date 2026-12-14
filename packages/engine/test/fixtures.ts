import type { JsonValue } from '../src';

/** Mirrors the orders API response in mockups 03–05, with a few deliberate irregularities. */
export function ordersDocument(): JsonValue {
  return {
    meta: { page: 1, perPage: 120, source: 'shop-api/v2' },
    orders: [
      {
        id: 'ORD-1042',
        createdAt: '2026-11-02T09:14:00Z',
        status: 'shipped',
        paid: true,
        customer: { name: 'Priya Raman', email: 'priya@example.com', address: { city: 'Chennai', country: 'IN' } },
        items: [
          { sku: 'KB-201', name: 'Mechanical keyboard', qty: 1, price: 79.0 },
          { sku: 'CB-010', name: 'USB-C cable', qty: 2, price: 9.5 },
        ],
        total: 98.0,
        tags: ['priority', 'gift'],
        coupon: null,
      },
      {
        id: 'ORD-1043',
        createdAt: '2026-11-02T11:40:12Z',
        status: 'processing',
        paid: true,
        customer: { name: 'Daniel Okafor', email: 'daniel@example.com', address: { city: 'Lagos', country: 'NG' } },
        items: [{ sku: 'MN-270', name: '27-inch monitor', qty: 1, price: 249.0 }],
        total: 249.0,
        tags: [],
        coupon: 'WELCOME10',
      },
      {
        id: 'ORD-1044',
        createdAt: '2026-11-03T08:02:00Z',
        status: 'delivered',
        paid: true,
        // email missing on purpose
        customer: { name: 'Lena Fischer', address: { city: 'Berlin', country: 'DE' } },
        items: [{ sku: 'KB-201', name: 'Mechanical keyboard', qty: 1, price: 61.5 }],
        // a number stored as text on purpose
        total: '61.50',
        tags: ['repeat'],
        coupon: null,
      },
      {
        id: 'ORD-1045',
        createdAt: '2026-11-03T14:27:00Z',
        status: 'cancelled',
        paid: false,
        customer: { name: 'Mateo Silva', email: 'mateo@example.com', address: { city: 'São Paulo', country: 'BR' } },
        items: [],
        total: 15.99,
        tags: ['priority'],
        coupon: null,
      },
    ],
  };
}

/** The broken document from the validator mockup (07): missing comma, single quotes, trailing comma. */
export const BROKEN_USER = `{
  "user": {
    "id": 5521,
    "name": "Ana Costa",
    "roles": ["admin", "billing"],
    "settings": {
      "theme": "dark",
      "notifications": true
      "language": "pt-BR"
    },
    "lastLogin": '2026-12-01',
    "active": true,
  }
}`;

/** 1-based line/column of the first occurrence of `needle`, plus `extra` characters. */
export function positionOf(text: string, needle: string, extra = 0): { line: number; column: number; offset: number } {
  const offset = text.indexOf(needle) + extra;
  const before = text.slice(0, offset);
  const line = before.split('\n').length;
  const column = offset - before.lastIndexOf('\n');
  return { line, column, offset };
}

export function makeRecords(count: number): JsonValue[] {
  const records: JsonValue[] = [];
  for (let i = 0; i < count; i++) {
    records.push({
      id: i + 1,
      name: `Customer ${i}`,
      email: `user${i}@example.com`,
      createdAt: '2026-01-15T10:30:00Z',
      active: i % 3 !== 0,
      score: i * 1.5,
      address: { city: 'Chennai', country: 'IN', zip: String(600000 + (i % 100)) },
      tags: ['a', 'b'],
      orders: [
        { sku: 'X1', qty: 1 },
        { sku: 'X2', qty: 2 },
      ],
    });
  }
  return records;
}
