// Renders design/og/og-image.html to apps/web/public/og-image.png (1200×630) in the
// installed Microsoft Edge. Run after changing the design: node scripts/og-image.mjs
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'apps/web/package.json'));
const { chromium } = require('@playwright/test');

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(join(root, 'design/og/og-image.html')).href);
  await page.evaluate(() => document.fonts.ready);
  const out = join(root, 'apps/web/public/og-image.png');
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`Wrote ${out}`);
} finally {
  await browser.close();
}
