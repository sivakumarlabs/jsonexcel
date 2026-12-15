import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { flattenPages } from './finalize-dist.mjs';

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
