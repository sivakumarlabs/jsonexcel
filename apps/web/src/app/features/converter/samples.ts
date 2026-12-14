/**
 * Built-in sample files. Generated from small fixed lists so they add little
 * to the bundle. All names and values are made up.
 */
export interface Sample {
  id: 'orders' | 'repos' | 'employees' | 'logs';
  label: string;
  kind: string;
  fileName: string;
  build: () => string;
}

const FIRST = ['Priya', 'Daniel', 'Lena', 'Mateo', 'Aiko', 'Sofia', 'Omar', 'Chloe', 'Ravi', 'Ingrid', 'Kwame', 'Mei'];
const LAST = ['Raman', 'Okafor', 'Fischer', 'Silva', 'Tanaka', 'Rossi', 'Haddad', 'Martin', 'Iyer', 'Berg', 'Mensah', 'Chen'];
const PLACES: [string, string][] = [
  ['Chennai', 'IN'],
  ['Lagos', 'NG'],
  ['Berlin', 'DE'],
  ['São Paulo', 'BR'],
  ['Osaka', 'JP'],
  ['Milan', 'IT'],
  ['Dubai', 'AE'],
  ['Lyon', 'FR'],
];
const PRODUCTS: [string, string, number][] = [
  ['KB-201', 'Mechanical keyboard', 79],
  ['CB-010', 'USB-C cable', 9.5],
  ['MN-270', '27-inch monitor', 249],
  ['MS-120', 'Wireless mouse', 29.99],
  ['HD-300', 'Noise-cancelling headphones', 149],
  ['DK-050', 'Laptop stand', 39],
];
const STATUSES = ['shipped', 'processing', 'delivered', 'cancelled', 'shipped', 'refunded'];
const TAGS = [['priority', 'gift'], [], ['repeat'], [], ['gift'], ['priority']];

/** Deterministic pseudo-random numbers, so a sample is the same every time. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

function orders(): string {
  const r = rng(7);
  const list = Array.from({ length: 120 }, (_, i) => {
    const [city, country] = PLACES[i % PLACES.length]!;
    const first = FIRST[i % FIRST.length]!;
    const last = LAST[(i * 5) % LAST.length]!;
    const items = Array.from({ length: 1 + (i % 3) }, (_, j) => {
      const [sku, name, price] = PRODUCTS[(i + j * 2) % PRODUCTS.length]!;
      return { sku, name, qty: 1 + Math.floor(r() * 3), price };
    });
    const total = Math.round(items.reduce((sum, it) => sum + it.qty * it.price, 0) * 100) / 100;
    const day = 2 + Math.floor(i / 6);
    const customer: Record<string, unknown> = { name: `${first} ${last}` };
    if (i % 7 !== 2) customer['email'] = `${first.toLowerCase()}@example.com`;
    customer['address'] = { city, country };
    return {
      id: `ORD-${1042 + i}`,
      createdAt: `2026-11-${pad(Math.min(day, 30))}T${pad(8 + (i % 10))}:${pad((i * 13) % 60)}:00Z`,
      status: STATUSES[i % STATUSES.length],
      paid: i % 6 !== 3,
      customer,
      items,
      total,
      tags: TAGS[i % TAGS.length],
      coupon: i % 4 === 1 ? 'WELCOME10' : null,
    };
  });
  return JSON.stringify({ meta: { page: 1, perPage: 120, source: 'shop-api/v2' }, orders: list }, null, 2);
}

function repos(): string {
  const names = ['tidy-tables', 'parse-kit', 'lumen-ui', 'queue-lite', 'geo-utils', 'tiny-cache', 'docs-site', 'cli-tools'];
  const langs = ['TypeScript', 'Rust', 'Go', 'Python', null];
  const r = rng(11);
  const items = names.map((name, i) => ({
    id: 400100 + i * 37,
    name,
    full_name: `example-org/${name}`,
    private: false,
    owner: { login: 'example-org', id: 9001, type: 'Organization' },
    description: i === 6 ? null : `A small ${name.replace('-', ' ')} library`,
    fork: i === 4,
    language: langs[i % langs.length],
    stargazers_count: Math.floor(r() * 5000),
    open_issues_count: Math.floor(r() * 40),
    topics: i % 3 === 0 ? ['json', 'tools'] : i % 3 === 1 ? ['cli'] : [],
    license: i === 7 ? null : { key: 'mit', name: 'MIT License', spdx_id: 'MIT' },
    created_at: `2024-0${1 + (i % 9)}-1${i % 9}T10:00:00Z`,
    updated_at: `2026-1${i % 3}-0${1 + (i % 9)}T08:30:00Z`,
  }));
  return JSON.stringify({ total_count: items.length, incomplete_results: false, items }, null, 2);
}

function employees(): string {
  const depts = ['Engineering', 'Sales', 'Design', 'Finance', 'Support'];
  const list = Array.from({ length: 40 }, (_, i) => ({
    employeeId: 1001 + i,
    firstName: FIRST[i % FIRST.length],
    lastName: LAST[(i * 7) % LAST.length],
    department: depts[i % depts.length],
    title: i % 5 === 0 ? 'Team lead' : 'Specialist',
    startDate: `20${18 + (i % 8)}-${pad(1 + (i % 12))}-${pad(1 + (i % 27))}`,
    salary: 52000 + ((i * 3797) % 61000),
    remote: i % 3 === 0,
    office: PLACES[i % PLACES.length]![0],
  }));
  return JSON.stringify(list, null, 2);
}

function logs(): string {
  const levels = ['info', 'info', 'warn', 'info', 'error'];
  const paths = ['/api/orders', '/api/users/42', '/health', '/api/search?q=keyboard', '/login'];
  const lines = Array.from({ length: 60 }, (_, i) => {
    const level = levels[i % levels.length];
    const entry: Record<string, unknown> = {
      ts: `2026-12-01T09:${pad(Math.floor(i / 2))}:${pad((i * 17) % 60)}.${String((i * 137) % 1000).padStart(3, '0')}Z`,
      level,
      method: i % 4 === 0 ? 'POST' : 'GET',
      path: paths[i % paths.length],
      status: level === 'error' ? 500 : level === 'warn' ? 429 : 200,
      durationMs: 12 + ((i * 31) % 480),
    };
    if (level === 'error') entry['error'] = { code: 'UPSTREAM_TIMEOUT', retryable: true };
    return JSON.stringify(entry);
  });
  return lines.join('\n') + '\n';
}

export const SAMPLES: readonly Sample[] = [
  { id: 'orders', label: 'E-commerce orders', kind: 'nested', fileName: 'orders-api.json', build: orders },
  { id: 'repos', label: 'GitHub repositories', kind: 'API response', fileName: 'repositories.json', build: repos },
  { id: 'employees', label: 'Employee directory', kind: 'flat array', fileName: 'employees.json', build: employees },
  { id: 'logs', label: 'Server logs', kind: 'NDJSON', fileName: 'server-logs.ndjson', build: logs },
];

export function sampleById(id: Sample['id']): Sample {
  return SAMPLES.find((s) => s.id === id)!;
}
