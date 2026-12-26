// Writes sitemap.xml from the prerendered pages, so it can never drift from the site.
// A page is listed when it has a canonical URL and is not marked noindex. The build
// fails if a canonical URL doesn't match the page's own location.
//
// Usage: node scripts/build-sitemap.mjs <dist/browser dir>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'https://jsonexcel.com';

/** Every prerendered index.html under `dir`, with the URL path it is served at. */
function findPages(dir, root = dir) {
  const pages = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) pages.push(...findPages(full, root));
    else if (name === 'index.html') {
      const folder = relative(root, dir).split(sep).filter(Boolean).join('/');
      pages.push({ file: full, path: folder ? `/${folder}` : '/' });
    }
  }
  return pages;
}

function attr(html, pattern) {
  return html.match(pattern)?.[1] ?? null;
}

export function collectUrls(dir) {
  const urls = [];
  const problems = [];
  for (const page of findPages(dir)) {
    const html = readFileSync(page.file, 'utf8');
    const robots = attr(html, /<meta name="robots" content="([^"]*)"/) ?? '';
    if (/noindex/i.test(robots)) continue;
    const canonical = attr(html, /<link rel="canonical" href="([^"]*)"/);
    if (!canonical) {
      problems.push(`${page.path}: no canonical link`);
      continue;
    }
    if (canonical !== ORIGIN + page.path) {
      problems.push(`${page.path}: canonical is ${canonical}, expected ${ORIGIN + page.path}`);
      continue;
    }
    urls.push(canonical);
  }
  urls.sort((a, b) => (a === `${ORIGIN}/` ? -1 : b === `${ORIGIN}/` ? 1 : a.localeCompare(b)));
  return { urls, problems };
}

/**
 * Each page's source folder, read from the routes file: the folder its
 * loadComponent imports from (e.g. '/json-formatter' → 'pages/formatter').
 */
export function pageFolders(routesSource) {
  const folders = new Map();
  for (const m of routesSource.matchAll(/path: '([^']*)',\s*loadComponent: \(\) =>\s*import\('\.\/pages\/([^/']+)\//g)) {
    folders.set(`${ORIGIN}/${m[1]}`, `pages/${m[2]}`);
  }
  // A lazy route list (the guides) covers its own path and everything below it.
  for (const m of routesSource.matchAll(/path: '([^']*)',\s*loadChildren: \(\) =>\s*import\('\.\/pages\/([^/']+)\//g)) {
    folders.set(`${ORIGIN}/${m[1]}`, `pages/${m[2]}`);
    folders.set(`${ORIGIN}/${m[1]}/*`, `pages/${m[2]}`);
  }
  return folders;
}

/** Pages whose visible content also lives outside their folder. */
const EXTRA_FOLDERS = new Map([[`${ORIGIN}/`, ['features/converter']]]);

/**
 * lastmod for each URL: the date of the last commit that changed the page's own
 * folder (its text, guide and FAQ), so the date only moves when the page does.
 * URLs without a known folder, or without git, get no lastmod.
 */
export function lastModified(urls, appDir) {
  const routes = join(appDir, 'app.routes.ts');
  if (!existsSync(routes)) return new Map();
  const folders = pageFolders(readFileSync(routes, 'utf8'));
  const dates = new Map();
  for (const url of urls) {
    const folder = folders.get(url) ?? folders.get(`${url.slice(0, url.lastIndexOf('/'))}/*`);
    if (!folder) continue;
    try {
      const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...[folder, ...(EXTRA_FOLDERS.get(url) ?? [])].map((p) => join(appDir, p))], {
        cwd: appDir,
        encoding: 'utf8',
      }).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) dates.set(url, date);
    } catch {
      // No git (e.g. a source archive): leave lastmod out rather than guess.
    }
  }
  return dates;
}

export function sitemapXml(urls, lastmod = new Map()) {
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = urls
    .map((u) => {
      const date = lastmod.get(u);
      return `  <url>\n    <loc>${escape(u)}</loc>\n${date ? `    <lastmod>${date}</lastmod>\n` : ''}  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('Usage: node scripts/build-sitemap.mjs <dist/browser dir>');
    process.exit(2);
  }
  const { urls, problems } = collectUrls(dir);
  if (problems.length || urls.length === 0) {
    console.error(`Sitemap not written:\n  ${problems.join('\n  ') || 'no indexable pages found'}`);
    process.exit(1);
  }
  const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'apps', 'web', 'src', 'app');
  const dates = lastModified(urls, appDir);
  writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(urls, dates));
  console.log(`Sitemap written: ${urls.length} pages, ${dates.size} with lastmod.`);
}
