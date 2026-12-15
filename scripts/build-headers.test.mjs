import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { contentSecurityPolicy, headersFile, inlineHandlers, inlineScriptHashes } from './build-headers.mjs';

const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;

test('hashes inline executable scripts only', () => {
  const html = [
    '<script>var a = 1;</script>',
    '<script type="text/javascript" id="x">b()</script>',
    '<script type="module" src="main.js"></script>',
    '<script type="application/ld+json">{"@type":"Thing"}</script>',
    '<script id="ng-state" type="application/json">{}</script>',
  ].join('');
  assert.deepEqual(inlineScriptHashes(html), [sha('var a = 1;'), sha('b()')]);
});

test('finds inline event handlers', () => {
  assert.deepEqual(inlineHandlers(`<link rel="stylesheet" href="a.css" media="print" onload="this.media='all'">`), ['onload']);
  assert.deepEqual(inlineHandlers('<a href="/" data-online="1">x</a>'), []);
});

test('allows connections only to the site itself', () => {
  const csp = contentSecurityPolicy(["'sha256-abc'"]);
  assert.match(csp, /(^|; )connect-src 'self'(;|$)/);
  assert.match(csp, /script-src 'self' 'sha256-abc'/);
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /unsafe-eval/);
});

test('caches hashed files and keeps pages.dev out of search', () => {
  const file = headersFile("default-src 'self'");
  assert.match(file, /\/chunk-\*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable, no-transform/);
  assert.match(file, /https:\/\/:version\.:project\.pages\.dev\/\*\n  X-Robots-Tag: noindex/);
});

test('forbids Cloudflare from rewriting pages (no injected analytics beacon)', () => {
  const file = headersFile("default-src 'self'");
  assert.match(file, /^\/\*\n(?:  .*\n)*  Cache-Control: public, max-age=0, must-revalidate, no-transform\n/m);
});
