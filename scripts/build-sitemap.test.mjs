import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collectUrls, sitemapXml } from './build-sitemap.mjs';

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
