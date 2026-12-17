import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fillNotices, flattenPages } from './finalize-dist.mjs';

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
