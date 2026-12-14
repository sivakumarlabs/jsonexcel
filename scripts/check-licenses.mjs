#!/usr/bin/env node
/**
 * Fails when any installed package has a license that would block an
 * open-source project from later offering paid features.
 *
 * Shipped (production) packages must be permissive. Development-only tools
 * may also use weak copyleft (MPL-2.0), because they never ship to users.
 * Reads package-lock.json, so transitive dependencies are covered.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PERMISSIVE = new Set([
  'MIT',
  'MIT-0',
  'ISC',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'CC0-1.0',
  'CC-BY-3.0',
  'CC-BY-4.0',
  'Unlicense',
  'BlueOak-1.0.0',
  'OFL-1.1',
  'Python-2.0',
  'Zlib',
]);
const DEV_ONLY_EXTRA = new Set(['MPL-2.0']);

const root = process.cwd();
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));

/** Checks an SPDX expression: "A OR B" passes if either side passes; "A AND B" needs both. */
function allowed(expression, permitted) {
  const clean = expression.replace(/[()]/g, '').trim();
  if (/ OR /i.test(clean)) return clean.split(/ OR /i).some((part) => allowed(part, permitted));
  if (/ AND /i.test(clean)) return clean.split(/ AND /i).every((part) => allowed(part, permitted));
  return permitted.has(clean);
}

const problems = [];
let checked = 0;

for (const [path, info] of Object.entries(lock.packages ?? {})) {
  if (path === '' || !path.includes('node_modules/') || info.link) continue;
  checked++;
  let license = info.license;
  if (!license) {
    try {
      const pkg = JSON.parse(readFileSync(join(root, path, 'package.json'), 'utf8'));
      license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type;
    } catch {
      // Optional dependency not installed on this platform.
      continue;
    }
  }
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const permitted = info.dev ? new Set([...PERMISSIVE, ...DEV_ONLY_EXTRA]) : PERMISSIVE;
  if (!license || !allowed(license, permitted)) {
    problems.push(`${name}@${info.version ?? '?'}: ${license ?? 'no license field'}${info.dev ? ' (dev only)' : ''}`);
  }
}

if (problems.length > 0) {
  console.error(`License check failed for ${problems.length} of ${checked} packages:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`License check passed: ${checked} packages, all commercial-friendly.`);
