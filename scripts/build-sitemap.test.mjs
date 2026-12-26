import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collectUrls, pageFolders, sitemapXml } from './build-sitemap.mjs';

function page(dir, path, head) {
  const folder = join(dir, ...path.split('/').filter(Boolean));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'index.html'), `<html><head>${head}</head><body></body></html>`);
}

const indexable = (path) =>
  `<meta name="robots" content="index, follow"><link rel="canonical" href="https://jsonexcel.com${path}">`;

test('lists indexable pages, home first, and skips noindex pages', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sitemap-'));
  try {
    page(dir, '/', indexable('/'));
    page(dir, '/tools', indexable('/tools'));
    page(dir, '/json-viewer', indexable('/json-viewer'));
    page(dir, '/missing', '<meta name="robots" content="noindex, follow">');
    const { urls, problems } = collectUrls(dir);
    assert.deepEqual(problems, []);
    assert.deepEqual(urls, ['https://jsonexcel.com/', 'https://jsonexcel.com/json-viewer', 'https://jsonexcel.com/tools']);
    assert.equal(
      sitemapXml(urls.slice(0, 1)),
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://jsonexcel.com/</loc>\n  </url>\n</urlset>\n',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('reports pages whose canonical is missing or points elsewhere', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sitemap-'));
  try {
    page(dir, '/a', indexable('/b'));
    page(dir, '/c', '<meta name="robots" content="index, follow">');
    const { urls, problems } = collectUrls(dir);
    assert.deepEqual(urls, []);
    assert.equal(problems.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('adds lastmod where a date is known', () => {
  const xml = sitemapXml(
    ['https://jsonexcel.com/', 'https://jsonexcel.com/tools'],
    new Map([['https://jsonexcel.com/tools', '2026-12-20']]),
  );
  assert.match(xml, /<loc>https:\/\/jsonexcel.com\/<\/loc>\n  <\/url>/);
  assert.match(xml, /<loc>https:\/\/jsonexcel.com\/tools<\/loc>\n    <lastmod>2026-12-20<\/lastmod>\n  <\/url>/);
});

test('maps generated guide routes to the guides folder', () => {
  const folders = pageFolders(`
    { path: 'guides', loadComponent: () => import('./pages/guides/guides-page').then((m) => m.GuidesPage) },
    ...GUIDES.map((g) => ({ path: \`guides/\${g.slug}\`, loadComponent: () => import('./pages/guides/guide-page').then((m) => m.GuidePage) })),`);
  assert.equal(folders.get('https://jsonexcel.com/guides'), 'pages/guides');
  assert.equal(folders.get('https://jsonexcel.com/guides/*'), 'pages/guides');
});

test('maps each route to the page folder it loads', () => {
  const folders = pageFolders(`
    { path: '', loadComponent: () => import('./pages/home/home-page').then((m) => m.HomePage) },
    {
      path: 'json-formatter',
      loadComponent: () =>
        import('./pages/formatter/formatter-page').then((m) => m.FormatterPage),
    },
    { path: '404', loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage) },`);
  assert.deepEqual(
    [...folders],
    [
      ['https://jsonexcel.com/', 'pages/home'],
      ['https://jsonexcel.com/json-formatter', 'pages/formatter'],
    ],
  );
});
