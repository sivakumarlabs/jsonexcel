// Last build step: lays out the prerendered pages the way Cloudflare Pages serves them at our
// canonical URLs, and publishes the third-party licence notices.
// Pages serves /tools/index.html at /tools/ (redirecting /tools there), but our canonical URLs
// have no trailing slash. A file tools.html is served at /tools, and /tools/ redirects to it.
// /404/index.html becomes 404.html, which Pages returns with a 404 status for unknown paths.
// index.csr.html (the client-only shell) is unused once 404.html exists, so it is removed.
//
// The licences of the bundled packages (MIT, ISC, Apache-2.0, OFL…) require their notices to ship
// with the code. Angular writes them to ../3rdpartylicenses.txt, outside the deployed folder; they
// are copied to /third-party-licenses.txt, which the footer links to.
//
// Usage: node scripts/finalize-dist.mjs <dist/browser dir>  (run after sitemap and headers)
import { copyFileSync, existsSync, readdirSync, renameSync, rmdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Moves every <name>/index.html below the root to <name>.html. Returns the pages moved. */
export function flattenPages(dir) {
  const moved = [];
  const walk = (folder) => {
    for (const name of readdirSync(folder)) {
      const full = join(folder, name);
      if (!statSync(full).isDirectory()) continue;
      walk(full);
      const page = join(full, 'index.html');
      if (!existsSync(page)) continue;
      const target = `${full}.html`;
      if (existsSync(target)) throw new Error(`${target} already exists`);
      renameSync(page, target);
      moved.push(target);
      if (readdirSync(full).length === 0) rmdirSync(full);
    }
  };
  walk(dir);
  rmSync(join(dir, 'index.csr.html'), { force: true });
  return moved;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('Usage: node scripts/finalize-dist.mjs <dist/browser dir>');
    process.exit(2);
  }
  if (!existsSync(join(dir, '404', 'index.html'))) {
    console.error('finalize-dist: no prerendered 404 page (404/index.html).');
    process.exit(1);
  }
  const notices = join(dirname(dir), '3rdpartylicenses.txt');
  if (!existsSync(notices)) {
    console.error('finalize-dist: no 3rdpartylicenses.txt next to the browser folder (is extractLicenses on?).');
    process.exit(1);
  }
  copyFileSync(notices, join(dir, 'third-party-licenses.txt'));
  const moved = flattenPages(dir);
  console.log(`Pages flattened: ${moved.length} (including 404.html); third-party-licenses.txt copied.`);
}
