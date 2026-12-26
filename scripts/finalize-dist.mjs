// Last build step: lays out the prerendered pages the way Cloudflare Pages serves them at our
// canonical URLs, and publishes the third-party licence notices.
// Pages serves /tools/index.html at /tools/ (redirecting /tools there), but our canonical URLs
// have no trailing slash. A file tools.html is served at /tools, and /tools/ redirects to it.
// /404/index.html becomes 404.html, which Pages returns with a 404 status for unknown paths.
// index.csr.html (the client-only shell) is unused once 404.html exists, so it is removed.
//
// The licences of the bundled packages (MIT, ISC, Apache-2.0, OFL…) require their notices to ship
// with the code. Angular writes them to ../3rdpartylicenses.txt, outside the deployed folder; they
// are copied to /third-party-licenses.txt, which the footer links to. A package published without
// a LICENSE file gets an empty entry there; its notice is kept in scripts/license-notices/
// ("@scope/name" saved as "@scope__name.txt", copied from the project's repository) and filled in.
// The build fails if a bundled package would still ship without its licence text.
//
// Usage: node scripts/finalize-dist.mjs <dist/browser dir>  (run after sitemap and headers)
import { existsSync, readFileSync, readdirSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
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

/**
 * Adds a preload for the Inter (Latin) font to every page, so it downloads alongside the
 * stylesheet instead of after it. Text then rarely has to switch fonts after it first
 * appears, which used to reflow option rows on slow phones (layout shift).
 * Returns the number of pages changed. Throws if the font file isn't exactly one match.
 */
export function preloadFont(dir) {
  const media = join(dir, 'media');
  const fonts = existsSync(media) ? readdirSync(media).filter((n) => /^inter-latin-wght-normal-[\w-]+\.woff2$/.test(n)) : [];
  if (fonts.length !== 1) throw new Error(`expected one Inter Latin font in media/, found ${fonts.length}`);
  const link = `<link rel="preload" href="/media/${fonts[0]}" as="font" type="font/woff2" crossorigin>`;
  let changed = 0;
  const pages = (folder) =>
    readdirSync(folder).flatMap((name) => {
      const full = join(folder, name);
      if (statSync(full).isDirectory()) return name === 'media' ? [] : pages(full);
      return name.endsWith('.html') ? [full] : [];
    });
  for (const file of pages(dir)) {
    const name = file.slice(dir.length + 1);
    const html = readFileSync(file, 'utf8');
    if (html.includes(link)) continue;
    const at = html.indexOf('<link rel="stylesheet"');
    if (at === -1) throw new Error(`${name}: no stylesheet link to put the font preload before`);
    writeFileSync(file, html.slice(0, at) + link + html.slice(at));
    changed++;
  }
  return changed;
}

const RULE = '-'.repeat(80);

/**
 * Fills in entries of Angular's licence file that have no text, from
 * `notices` (package name → notice). Throws if an entry stays empty.
 */
export function fillNotices(text, notices) {
  return text
    .split(RULE)
    .map((entry) => {
      const m = entry.match(/^(\s*Package: (.+)\nLicense: .+\n)([\s\S]*)$/);
      if (!m || m[3].trim()) return entry;
      const notice = notices[m[2].trim()];
      if (!notice) throw new Error(`no licence text for ${m[2].trim()}: add scripts/license-notices/${m[2].trim().replace('/', '__')}.txt`);
      return `${m[1]}\n${notice.trim()}\n\n`;
    })
    .join(RULE);
}

/** scripts/license-notices/*.txt as package name → notice. */
function noticeFiles() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'license-notices');
  const out = {};
  for (const name of existsSync(dir) ? readdirSync(dir) : []) {
    if (name.endsWith('.txt')) out[name.slice(0, -4).replace('__', '/')] = readFileSync(join(dir, name), 'utf8');
  }
  return out;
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
  writeFileSync(join(dir, 'third-party-licenses.txt'), fillNotices(readFileSync(notices, 'utf8'), noticeFiles()));
  const moved = flattenPages(dir);
  const preloaded = preloadFont(dir);
  console.log(`Pages flattened: ${moved.length} (including 404.html); font preload on ${preloaded} pages; third-party-licenses.txt copied.`);
}
