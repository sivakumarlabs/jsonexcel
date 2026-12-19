# JsonExcel

Privacy-first JSON and XML tools that run entirely in the browser, live at jsonexcel.com. The primary product is the JSON to Excel converter; every other tool (formatter, validator, viewer, compare, XML tools…) shares the same engine.

## Non-negotiable rules

- **No user data leaves the browser.** No uploads, no backend processing, no sending JSON (or file names, field names, values) to analytics, logs, error reports or any API. Engine errors may only carry our own messages, never document content.
- **Never render user JSON as HTML.** Interpolate as text only; no `innerHTML`, no `bypassSecurityTrust*`.
- **Licences:** only permissive licences (MIT, ISC, BSD, Apache-2.0, OFL, CC-BY…) so the project can be open source and later sold. Check a package's licence before adding it; `npm run licenses` must pass (MPL-2.0 allowed for dev-only tools; no GPL/LGPL/AGPL/non-commercial).
- **Ask before** production deploys, DNS changes, pushing, or adding dependencies outside the approved list. Commit only when asked; commits use the repo-local identity already configured.
- **Follow the approved mockups** in `design/prototype/*.png` and `design/design-system.md.md`. Don't redesign; if something is unclear, propose before changing it.
- **Owner:** the site is run by Siva Kumar, an individual in India (not a company). "EvolveEagle" is his unregistered trading name: use it as the brand ("An EvolveEagle product"), but the Terms, LICENSE and copyright name him. Source repo: `github.com/sivakumarlabs/jsonexcel` (`SITE` in `core/site.ts`). Change `PRIVACY_UPDATED` / `TERMS_UPDATED` whenever that text changes.
- **Analytics are anonymous counts only.** Every event is one of the fixed shapes in `core/analytics/events.ts` (page, use, problem, download, copy, handoff, feedback, with fixed values: tool, paste/type/file, size bucket, file extension, feedback answer). Never add free text, names, error messages or anything from a document. A new event or value needs the Privacy page updated first. No cookies, storage or visitor IDs; Do Not Track and Global Privacy Control send nothing.
- Keep copy truthful: don't claim features that aren't built (e.g. offline/PWA). Say "your data is never sent", not "nothing is sent": the page does send anonymous counts.

## Commands

Run from the repo root unless noted.

```sh
npm test                               # engine (Vitest) + web (ng test) tests
npm run typecheck                      # all workspaces, incl. the worker tsconfig
npm run licenses                       # licence gate for every installed package
npm test -w @jsonexcel/engine          # engine only
cd apps/web && npx ng serve            # dev server on http://localhost:4200
npm run build                          # static prerender to apps/web/dist/web/browser + sitemap.xml, _headers, flat pages
npm run deploy:staging                 # from branch staging → staging.jsonexcel.pages.dev (needs wrangler login)
npm run deploy:production              # from branch main → jsonexcel.pages.dev / jsonexcel.com (ask first)
```

- The project uses **Node 24 LTS** (24.24.0 here; CI also runs 24), with **Angular 21**, TypeScript ~5.9 and Vitest 4; Angular 21 supports Node 20.19+, 22.12+ and 24, not 26. Don't upgrade Angular unless the owner asks. The machine's system Node is 26 (for other projects), so Node 24 is a portable install in `%LOCALAPPDATA%\Programs\node-v24.24.0-win-x64`, put first on PATH for this workspace's VS Code terminals by `.vscode/settings.json` (`terminal.integrated.env.windows`; git-ignored, machine-specific). Agent shells don't read that file: prefix PATH with that folder (Git Bash: `/c/Users/siva kumar/AppData/Local/Programs/node-v24.24.0-win-x64`) before running npm or ng. The web `test` script runs `scripts/run-web-tests.mjs`, which adds `--no-experimental-webstorage` to `NODE_OPTIONS` when Node knows the flag, because Node 25+ has its own empty `localStorage` that hides jsdom's.
- npm is 11.21.3 with both Nodes, the version the old `npx -y npm@11 install` workaround (for npm 10.9.2's `edgesOut` crash) pinned, so plain `npm install` should work; not tried yet on this setup. The lockfile works with `npm ci`.
- `JSONEXCEL_SAMPLES_DIR=<dir> npm test -w @jsonexcel/engine` writes sample .xlsx files to open in Excel.

## Layout

| Path | Purpose |
| --- | --- |
| `packages/engine` | Framework-free TS engine (no DOM, no network): `parse/` (errors with line, column, explanation, quick fix), `analyze/` (JSON Intelligence), `plan/` (sheets, columns, array strategies), `materialize`, `write/` (own XLSX writer on fflate, CSV), `format/`, `view/` (viewer document: rows, search, node info, table), `xml/` (own XML parser with explained errors, formatter, XML↔JSON, XML compare by XPath, XML viewer document), `read/` (CSV reader, XLSX reader on fflate), `transform/` (flatten, diff, filter), `query/` (RFC 9535 JSONPath, no eval), `validate/` (JSON Schema via @cfworker/json-schema), `generate/` (seeded sample data), `tools.ts` (text-in, text-out helpers behind the single-tool ops), `session.ts` (worker request handler; the viewer has its own document slot, `view-*` ops, separate from the converter's). Exported from `src/index.ts`; consumed as TS source. |
| `apps/web` | Angular 21 app: standalone, zoneless, signals, OnPush, static prerender (`outputMode: static`). |
| `apps/web/src/app/core` | `SeoService` (per-route `data.seo`), `ThemeService` (`jx-theme`), `engine/` (Web Worker + `EngineClient`), `analytics/` (event allowlist, `Analytics` service, server-side `collect`). |
| `functions/api/event.ts` | Cloudflare Pages Function for anonymous analytics counts (wraps `core/analytics/collect.ts`). |
| `apps/web/src/app/features/converter` | `ConverterStore` (state; shared by hero and full converter) and the screens. |
| `apps/web/src/app/shared` | `tool/` (`ToolPage`/`TransformPage` base classes, `ToolBand`, `InputPane`, `OutputPane`, `tool-page.css`: the shared mockup-10 layout every single-purpose tool uses; XML samples), `JsonEditor` (textarea + gutter, also used for XML and CSV), `DataGrid`, `JsonTree`, `XmlTree` (same styles and keyboard), `ProblemsList`, `ToolGuide` (below-the-tool content + FAQ JSON-LD), `JsonHandoff` (a document and its kind, json/xml/csv/json-schema, carried between tools in memory), `Icon`, `Logo`. |
| `apps/web/src/styles` | `tokens.css` (exact design tokens, light/dark), `base.css`, `components.css`. |
| `design/` | Approved mockups and spec. |
| `scripts/check-licenses.mjs` | Licence gate (also in CI). |
| `scripts/license-notices/` | Licence texts for bundled packages published without a LICENSE file; `finalize-dist` fills them into /third-party-licenses.txt and fails the build if one is missing. |

## Architecture notes

- **Engine runs in a Web Worker.** The parsed document stays in the worker; the page gets analysis, preview rows (max 100 per sheet) and finished file bytes (transferred). Falls back to an in-page engine if workers are unavailable. Add new engine operations to `EngineOps` in `session.ts` and handle them in `EngineSession.handle`.
- **Converter = states of `/`**, not separate URLs: `?app=start|edit|settings|done` (screens 02–05). `/json-to-excel`, `/json-explorer`, `/about` and `/json-diff` (renamed to `/json-compare`) are 301s in `public/_redirects` (Cloudflare Pages; they don't work on `ng serve`).
- **Hydration:** prerendered HTML is always the plain page. Anything that differs in the browser (converter states, samples, engine calls) must start after `afterNextRender`, or hydration breaks. The hero sample loads only in the browser and never on `?app=` URLs.
- **Sitemap:** `scripts/build-sitemap.mjs` writes `sitemap.xml` after the build from each prerendered page's canonical link (noindex pages skipped) and fails on a canonical that doesn't match its path. Always build with `npm run build`, not bare `ng build`. `robots.txt` is in `apps/web/public`.
- **CSP and security headers:** `scripts/build-headers.mjs` writes the Cloudflare `_headers` file after the build, allowing inline scripts by SHA-256 hash computed from the built pages; `connect-src 'self'` enforces the privacy promise. It refuses to write if a page has an inline event handler (so `inlineCritical` is off in production). Never add third-party origins without approval.
- **Analytics:** hook points call `track()` from `core/analytics/events.ts` (editor input, `checkFile`, `saveFile`, `copyText`, the converter's download and copy, `JsonHandoff`, `ProblemsList`); `Analytics` (started in `app.config.ts`) adds the tool from the current page, dedupes typing, pasting and problems per page view and sends batches with `sendBeacon` to `/api/event`. It counts only on jsonexcel.com and `*.jsonexcel.pages.dev`, never on localhost or in tests. The Pages Function `functions/api/event.ts` (deployed by wrangler from the repo root) calls `core/analytics/collect.ts`: POST only, same origin, 4 KB, 20 events, each re-checked with `checkEvent`; stores fixed values in the `ANALYTICS` Analytics Engine binding (none stored without it). Blobs: site (production/preview), event, then its fields; index: event. A test keeps `PAGES` in step with `app.routes.server.ts`. Local check: `npx wrangler pages dev apps/web/dist/web/browser --compatibility-date 2026-07-01` (the local runtime refuses newer dates) and map https://jsonexcel.com to it in Playwright (analytics are off on localhost). It also sets a one-year immutable cache on content-hashed files and `X-Robots-Tag: noindex` on every `*.pages.dev` host.
- **Hosting (Cloudflare Pages, direct upload with wrangler):** `scripts/finalize-dist.mjs` runs last in the build: copies the licence notices to `/third-party-licenses.txt` (linked in the footer; the bundled packages' licences require it); `tools/index.html` → `tools.html`, because Pages serves folders only with a trailing slash and our canonicals have none; `/404` is prerendered to `404.html`, which Pages returns with status 404 for unknown URLs (this disables the SPA fallback, by design); `index.csr.html` is deleted. Check locally with `wrangler pages dev apps/web/dist/web/browser` (add `--compatibility-date` if it complains). Branches: work lands on `staging` first (pushed to GitHub, deployed to staging, reviewed), then is merged into `main` and deployed to production. `scripts/deploy.mjs` refuses the wrong branch, uncommitted changes or unpushed commits, so GitHub always matches what is deployed. Attaching jsonexcel.com, DNS and production deploys need approval. Share image: `design/og/og-image.html` → `node scripts/og-image.mjs` → `apps/web/public/og-image.png`.
- **SEO:** each route sets `data.seo` (unique title ≤70 chars, description 70–160, canonical path, optional JSON-LD). Tool pages get their FAQ JSON-LD from a lazy `resolve: { faqLd }` so guide text stays out of the initial bundle (budget 350 kB). Add every new page to `app.routes.server.ts` as Prerender. A test enforces uniqueness and lengths.
- **Download names** come from the document's source name (`baseName`, fallback `data`). Editing an opened file keeps its name; editing a sample drops the sample's name (`ConverterStore.setText`), so the user's own data never downloads as `orders-api.xlsx`.
- `ConversionConfig` is plain JSON (options, `arrayStrategies`, per-sheet column overrides); presets save only general options to `localStorage` (`jx-preset`).
- Size limits: editor goes read-only above 5 MB, warning above 50 MB, refused above 300 MB. Read-only output over 5 MB shows the first 1,000 lines with a note (copy and download keep everything). Excel caps (1,048,576 rows) are reported, never silently hit. Result lists are capped and say so: JSONPath and XPath 10,000/1,000 matches, compare tools 5,000 differences (counts include all), sample data 10,000 records.
- **Editor paste:** browsers paste many lines over a selection in quadratic time (50,000 lines took 25 s). `JsonEditor.onPaste` deletes the selection first for pastes of 1,000+ lines (undo then takes two steps).
- **Errors shown to users:** `plainMessage` in `EngineClient` turns a stack overflow (documents nested thousands of levels deep) into a plain sentence. Engine code that walks documents should be iterative (the XML parser and XML compare are); keep parsers linear (an `indexOf` to the end of the text per node once made XML parsing quadratic).
- **Hostile input:** nothing is ever fetched: XML external entities, DTDs, stylesheets and XInclude are kept, not resolved or expanded; schema `$ref` to URLs or files is refused with a message.

## Conventions and gotchas

- Global classes in `components.css` include `.input`, `.select`, `.path`, `.card`, `.btn`, `.badge`, `.alert`. **Don't reuse these names for layout in components**: it caused stray borders and backgrounds twice.
- Breakpoints: phones `max-width: 767.98px`, tablet `1023.98px`. Mobile layouts follow mockups 13–14 (bottom action bar, 48 px targets). The header nav (7 links incl. Compare) collapses to the menu below 1024 px; it needs about 960 px, so check the header when adding a link.
- Accessibility: WAI-ARIA tabs with arrow keys, labelled controls, keyboard alternatives for drag (Alt+↑/↓), status changes in `role=status`. Never rely on colour alone.
- Files keep LF line endings (`.gitattributes`); generated Angular files may arrive as CRLF.
- The `prebundle.exclude` for `@jsonexcel/engine` in `angular.json` is required: the dev server can't prebundle the TS-source package.
- After changes to the web app, check in a real browser, not just unit tests: Playwright drives the installed Edge (`chromium.launch({ channel: 'msedge' })`, no browser download). Also confirm no request carries data (all same-origin GETs). To check the CSP, serve `dist/web/browser` with the `/*` headers from `_headers` (minus `upgrade-insecure-requests` on http).
- Browser-test gotchas: Playwright `fill()` is quadratic on line breaks (use a clipboard paste for big inputs); the Windows clipboard returns CRLF; focus and toggles in trees update after a render, so wait before reading them.
- Excel is installed: real .xlsx/.xls/.ods test files can be made through its COM automation from PowerShell (invisible; quit it afterwards). The engine's own tests use SheetJS-written files.
- Windows shell gotchas: Git Bash rewrites arguments starting with `/` into Windows paths (pass `csv-to-json`, not `/csv-to-json`); stopping a background `ng serve` task can leave its node process holding port 4200, so check the port and stop that process.

## Status

**Live** on jsonexcel.com (production = branch `main`), with staging at staging.jsonexcel.pages.dev (branch `staging`, `noindex`). As of 19 December 2026 both run the same version (`422f791`).

Done: engine, app shell, converter screens 01–05 and 13–14 with the Analysis tab (JSON Intelligence), Formatter (08), Validator (07), Viewer (06), JSON to CSV (10), every roadmap tool (CSV to JSON, Excel to JSON, JSON Compare, Flatten, Schema Generator and Validator, JSONPath, Filter, Sample Data) and the XML tools (Viewer, Formatter, Validator, XML Compare, XML↔JSON, XML to Excel, XPath tester; XPath runs in the page with the browser's own engine), Tools directory (09, with an XML group), About and Privacy (11) and Terms of Use (`/terms`, no mockup; follows the Privacy layout): 25 indexable pages, every one real. Sitemap, robots.txt, og:image, CSP/security headers, the Cloudflare Pages build layout (404.html, clean URLs, caching, www/http redirects to https://jsonexcel.com). An edge-case pass in Edge covered large files, odd and hostile input, deep nesting, real Excel files, copy/download, handoffs, keyboard and accessibility; an SEO audit of the built pages found no issues. Privacy-safe analytics are live on both sites (counting since 19 December 2026; the first production counts are the maintainers' own test visits; results feedback is counted the same way since 19 December 2026): the `/api/event` Pages Function stores anonymous counts in the Workers Analytics Engine dataset `jsonexcel_events` (binding `ANALYTICS` on Production and Preview; `blob1` is `production` or `preview`). Read them with the Analytics Engine SQL API (`POST /accounts/<id>/analytics_engine/sql`); the wrangler login can query it (run any wrangler command first to refresh its token). The results screen (05) asks “Did this file come out the way you expected?”: Yes, or Not quite followed by one fixed reason and a link to open a GitHub issue. Never a text box (the owner chose fixed reasons over the spec's free text for privacy). Count with `sum(_sample_interval)`, not `count()`, because Analytics Engine may sample; filter `blob1 = 'production'`. Columns: `blob2` event, `blob3` tool or page, `blob4`/`blob5` its fields.

Also done on 19 December 2026: results feedback on screen 05 (fixed reasons and a GitHub issue link) and a phone fix for the results screen (the page grid is `minmax(0, 1fr)`, so the sheets table scrolls in its frame instead of widening the page).

Next: the owner registers jsonexcel.com in Google Search Console (Domain property, DNS TXT in Cloudflare) and Bing Webmaster Tools and submits sitemap.xml. Deferred: CodeMirror editor, "Open in Viewer" from the converter, mobile Tree tab (reuse `JsonTree`), offline/PWA.
