// Writes sitemap.xml from the prerendered pages, so it can never drift from the site.
// A page is listed when it has a canonical URL and is not marked noindex. The build
// fails if a canonical URL doesn't match the page's own location.
//
// Usage: node scripts/build-sitemap.mjs <dist/browser dir>
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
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

export function sitemapXml(urls) {
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = urls.map((u) => `  <url>\n    <loc>${escape(u)}</loc>\n  </url>`).join('\n');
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
  writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(urls));
  console.log(`Sitemap written: ${urls.length} pages.`);
}
