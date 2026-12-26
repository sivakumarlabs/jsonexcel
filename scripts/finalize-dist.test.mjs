import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fillNotices, flattenPages, preloadFont } from './finalize-dist.mjs';

test('moves folder pages to .html files and keeps the root page', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jx-finalize-'));
  try {
    for (const f of ['tools', '404', 'media']) mkdirSync(join(dir, f));
    writeFileSync(join(dir, 'index.html'), 'home');
    writeFileSync(join(dir, 'index.csr.html'), 'shell');
    writeFileSync(join(dir, 'tools', 'index.html'), 'tools');
    writeFileSync(join(dir, '404', 'index.html'), '404');
    writeFileSync(join(dir, 'media', 'font.woff2'), 'font');
    flattenPages(dir);
    assert.ok(existsSync(join(dir, 'index.html')));
    assert.ok(existsSync(join(dir, 'tools.html')));
    assert.ok(existsSync(join(dir, '404.html')));
    assert.ok(!existsSync(join(dir, 'tools')));
    assert.ok(!existsSync(join(dir, 'index.csr.html')));
    assert.ok(existsSync(join(dir, 'media', 'font.woff2')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('fills licence entries that have no text, and refuses to ship one without', () => {
  const rule = '-'.repeat(80);
  const text = `\nPackage: a\nLicense: "MIT"\n\nCopyright A\n\n${rule}\nPackage: @s/b\nLicense: "MIT"\n\n\n${rule}\n`;
  const out = fillNotices(text, { '@s/b': 'Copyright B\n' });
  assert.match(out, /Package: a\nLicense: "MIT"\n\nCopyright A/);
  assert.match(out, /Package: @s\/b\nLicense: "MIT"\n\nCopyright B/);
  assert.throws(() => fillNotices(text, {}), /@s\/b/);
});

test('preloads the Inter font on every page, once', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  try {
    mkdirSync(join(dir, 'media'));
    writeFileSync(join(dir, 'media', 'inter-latin-wght-normal-ABC123.woff2'), '');
    writeFileSync(join(dir, 'media', 'inter-latin-ext-wght-normal-XYZ.woff2'), '');
    const html = '<html><head><link rel="stylesheet" href="styles-1.css"></head></html>';
    writeFileSync(join(dir, 'index.html'), html);
    writeFileSync(join(dir, 'tools.html'), html);
    mkdirSync(join(dir, 'guides'));
    writeFileSync(join(dir, 'guides', 'a.html'), html);
    assert.equal(preloadFont(dir), 3);
    assert.equal(preloadFont(dir), 0);
    assert.equal(
      readFileSync(join(dir, 'tools.html'), 'utf8'),
      '<html><head><link rel="preload" href="/media/inter-latin-wght-normal-ABC123.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="styles-1.css"></head></html>',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('refuses to guess when the font file is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  try {
    assert.throws(() => preloadFont(dir), /expected one Inter Latin font/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
