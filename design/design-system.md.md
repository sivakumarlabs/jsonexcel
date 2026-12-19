# JsonExcel product design spec

Dec 14, 2026 · @Siva Kumar

## Summary

JsonExcel should launch as the best private JSON-to-Excel converter first, with formatter, validator and viewer as supporting tools that share the same engine. Everything else waits until traffic data says which tool earns its place.

**Positioning:** Convert, explore, validate and transform JSON into Excel, privately, instantly and directly in your browser.

**Honest market read**

- JSON formatter, validator and viewer searches are saturated. JSONLint, jsonformatter.org, JSON Editor Online and JSON Crack have years of backlinks. We will not out-rank them on those terms in year one, so these tools are retention features, not acquisition bets.
- JSON to Excel is less crowded and the results are weaker: Aspose, WPS, tableconvert-style sites and Chrome extensions. Most upload your file, handle nested arrays poorly, or bury the tool under ads. That is the gap.
- The wedge is three things competitors don't combine: nested JSON to a multi-sheet .xlsx, privacy you can verify (no uploads, works offline, open source), and a fast, clean UI.
- Risk: a free, open-source, no-signup tool is hard to monetize. Plan for the converter to build traffic and trust, with revenue coming from premium power features later (section 8), not from the MVP.

**Mockups:** [JsonExcel UI mockups](https://claude.ai/artifact/DLHHYPy2zah3kU19N66Fqh), 14 interactive screens. Every screen has a light/dark toggle in the header, and links between screens work in Play mode.

## Feature architecture and priorities

Ship 5 tools at launch, all built on one shared engine, so each extra tool costs days rather than weeks.

**Shared engine (built once):** worker-based JSON parser with error positions → shape analyzer (finds root arrays, infers column types) → flattener and sheet planner (nested objects to columns, child arrays to linked sheets) → writers (XLSX, CSV/TSV, JSON). Editor, preview grid and tree view are shared UI components.

| Tool | Search demand | Build effort | Release |
| --- | --- | --- | --- |
| JSON to Excel (nested, multi-sheet, column mapping) | High, core wedge | High | v1 launch |
| JSON to CSV | High | Low, reuses engine | v1 launch |
| JSON Formatter (pretty, minify, indent, sort keys) | Very high, saturated | Low | v1 launch |
| JSON Validator (line, column, plain-English fixes) | High, saturated | Medium | v1 launch |
| JSON Viewer / Explorer (tree, search, paths, copy) | High | Medium | v1 launch |
| CSV to JSON | Medium | Low | v1.1 |
| Excel to JSON | Medium | Medium | v1.1 |
| Flatten JSON | Medium | Low, reuses flattener | v1.1 |
| JSON Compare (was JSON Diff) | Medium | Medium | v1.1 |
| JSON Schema generator | Medium, developer niche | Medium | v1.1 |
| JSONPath query and filter | Low to medium | Medium | v2 |
| JSON Schema validation | Low to medium | Medium (Ajv) | v2 |
| Sample data generator | Low | Medium | v2, only if requested |

Demand ratings are directional from competitor density and common search phrasing, not measured volumes. Check them in Google Search Console after 4–6 weeks of indexing before committing to v1.1.

**Status, December 2026:** every tool in this table is built, plus an XML family (Viewer, Formatter, Validator, XML to JSON, JSON to XML, XML to Excel and CSV, XPath tester). Schema validation uses @cfworker/json-schema (MIT) instead of Ajv, because Ajv compiles schemas with `new Function`, which the CSP (no `unsafe-eval`) forbids. The new pages reuse the approved layouts: tool landing (10) for converters and transforms, 06 for the XML Viewer, 07 for the XML Validator, 08 for the XML Formatter.

## Sitemap and SEO mapping

One URL per distinct search intent, each with a working tool above the fold and unique help content below it. The homepage is the JSON to Excel tool, so the strongest page targets the main keyword.

| URL | Primary intent | Secondary phrases | Mockup |
| --- | --- | --- | --- |
| / | json to excel | json to excel online, convert json to xlsx, json to excel without uploading | 01 Homepage |
| /?app (same page, workspace state) | (not indexed separately) |  | 02–05, 14 |
| /json-to-csv | json to csv | convert json array to csv, nested json to csv | 10 Tool landing |
| /json-formatter | json formatter | json beautifier, pretty print json, minify json | 08 |
| /json-validator | json validator | json lint, check json online | 07 |
| /json-viewer | json viewer | json tree viewer, json explorer | 06 |
| /tools | json tools |  | 09 |
| /guides/json-array-to-excel | convert json array to excel |  | content page |
| /guides/flatten-nested-json | flatten nested json |  | content page |
| /guides/fix-json-errors | invalid json errors | unexpected token json | content page |
| /about, /privacy | brand and trust |  | 11 |
| /csv-to-json, /excel-to-json, /json-compare (301 from /json-diff), /flatten-json, /json-schema-generator, /json-schema-validator, /jsonpath, /json-filter, /json-sample-data | each its own intent |  | 10 Tool landing |
| /xml-viewer, /xml-formatter, /xml-validator | xml viewer, xml formatter, xml validator |  | 06, 08, 07 |
| /xml-to-json, /json-to-xml, /xml-to-excel, /xpath-tester | each its own intent |  | 10 Tool landing |
| /xml-compare | xml compare, xml diff |  | 10 Tool landing (JSON Compare layout) |

**SEO rules**

- Converter screens 02–05 are states of `/`, not separate URLs, which avoids duplicate “JSON to Excel” pages.
- Every tool page: unique H1, a one-sentence intro, the tool, then how-to steps, a worked example, an explanation table and 3–5 FAQs written for that tool only. FAQPage and SoftwareApplication structured data.
- Prerender every page as static HTML so content is crawlable without JavaScript.
- Internal links: related tools sidebar, footer, and “Next” links between tools (formatter → viewer → converter).
- No keyword lists, no doorway pages per file type, no AI-spun variants.

## User journeys and navigation

The main journey is three steps with no gate: land, add JSON, download. A first-time visitor from search should have an .xlsx in under 30 seconds.

**1. Analyst from Google, “json to excel” (primary)**

1. Lands on `/` and sees the converter in the hero, with sample data already showing a result.
2. Drops a file or pastes. It's validated instantly; the preview shows rows, columns and sheets.
3. Clicks Download Excel. The results view confirms sheets and rows and flags type issues.
4. Optional: Settings to rename, hide or reorder columns, then download again.

**2. Developer with broken JSON**

1. Pastes into the converter or lands on `/json-validator`.
2. Sees the error line highlighted with a plain-English fix and a one-click repair.
3. Moves on to formatter, viewer or converter through the “Next” links without re-pasting. Data carries over in memory.

**3. Developer exploring an API response**

1. Opens `/json-viewer`, searches for a key, clicks a node.
2. Copies the JSONPath, JS, Python or jq path for use in code.

**4. Mobile user opening an email attachment**

1. Opens the attachment in the mobile browser from `/`, taps Choose a JSON file.
2. Previews as a swipeable table, downloads .xlsx to open in the Excel or Sheets app.

**Navigation**

- Header: logo, JSON to Excel, Viewer, Validator, Formatter, Compare (JSON Compare, which links to XML Compare), All tools, Privacy; then Open source (GitHub) and the theme toggle. Mobile: logo, theme, menu.
- Inside tools: a breadcrumb, a toolbar with the tool's actions, and “Next” links to related tools.
- Footer: Converters, Tools, Guides, JsonExcel (about, privacy, GitHub, changelog), and the Microsoft trademark disclaimer.
- Keyboard: Ctrl+V paste, Ctrl+O open, Ctrl+Enter convert and download, Ctrl+Shift+F format.

## Design system, mockups and responsive behavior

The look is quiet and developer-grade: neutral surfaces, borders instead of shadows, one accent. The accent is a spreadsheet green that hints at Excel without borrowing Microsoft's brand.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| Background | #FFFFFF | #0C0E12 | Page |
| Surface | #F6F7F9 | #13161B | Panels, toolbars, hero band |
| Border | #E1E4E9 | #2A2F38 | All separators |
| Text | #0E1116 | #E8EAEE | Primary copy |
| Text secondary | #4F5662 | #AAB1BD | Descriptions, meta |
| Accent | #137A3E | #3ECF7A | Primary buttons, valid state, links |
| Error | #B42318 | #FF8A80 | Invalid JSON, always with icon and label |
| Warning | #8A5200 | #E9B949 | Type issues, soft problems |

- **Type:** Inter for UI and content (48 / 30 / 17 / 15–16 / 13–14), JetBrains Mono for data, paths and code. Self-hosted WOFF2 subsets.
- **Spacing and shape:** 4 px grid, radii 6 / 8 / 10 / 12, a shadow only on the hero converter card and menus.
- **Syntax colors:** key blue, string green, number orange, boolean and null purple, tuned for AA in both themes.
- **Components:** 22 in the inventory, shown on artboard 12. They include buttons, segmented control, tabs, file chip, drop zone, editor, preview grid, sheet tabs, column-mapping row, tree view, node inspector, problems list, stepper, status bar, FAQ accordion, tool card and mobile action bar.

**Screens in the canvas**

| # | Screen |
| --- | --- |
| 01 | Homepage with live converter in the hero |
| 02 | Converter start: drop zone, paste, samples |
| 03 | Editor and preview: split JSON and sheet grid |
| 04 | Conversion settings: column mapping, nesting, arrays, output |
| 05 | Results: file summary, sheets, warnings, next steps |
| 06 | JSON Viewer: tree, search, path and value inspector |
| 07 | JSON Validator: error highlighting and plain-English fixes |
| 08 | JSON Formatter: minified in, pretty out |
| 09 | Tools directory with release status |
| 10 | Tool landing page (JSON to CSV) with SEO content |
| 11 | About and privacy |
| 12 | Design system |
| 13 | Mobile homepage |
| 14 | Mobile converter |

**Theme behavior:** one global theme for the whole site. It follows the operating system setting by default. The header toggle overrides it, and the choice is saved in the browser and applied on every page, so navigation never flips between light and dark. In production, a tiny inline script in the page head sets the theme before first paint to avoid a flash.

**Responsive behavior**

- At 1280 px and up, the editor and preview sit side by side and settings sit beside the column table.
- From 768 to 1279 px, panes stack when narrower than 560 px each, and toolbars wrap.
- Below 768 px, the editor, table and tree become tabs. Primary actions move to a bottom action bar with 48 px targets. Tables scroll sideways with a sticky first column.
- Nav collapses to a menu below 1024 px (the tablet breakpoint; seven links need about 960 px). Footer columns become a 2-column list.

## Recommended frontend architecture

Recommendation: Astro with TypeScript and small interactive islands, a framework-free conversion engine in its own package, and static hosting on Cloudflare Pages. Running cost is $0 a month beyond domains.

**Why not Angular here (challenging the default stack)**

Angular is your strongest skill, and Angular 19 can prerender. But this product is about 80% static SEO content and 20% one interactive tool. Astro ships zero JavaScript on content pages and loads the tool only where it's used. That directly helps Core Web Vitals, which matters in a crowded search niche. Keep Angular for APIBuildKit and SaaS dashboards, where it shines. If you'd rather stay in Angular, it still works: standalone components, `@defer` blocks and full prerendering. Expect larger bundles.

**Building blocks**

| Layer | Choice | Why |
| --- | --- | --- |
| Pages | Astro static output | Prerendered HTML per tool, built-in sitemap and meta |
| Interactive UI | Preact or vanilla TS islands | Small runtime; the converter island is lazy |
| Engine | `packages/engine`, pure TypeScript, no DOM | Parser, shape analyzer, flattener, sheet planner, writers. Reusable later in a CLI, VS Code extension or paid API |
| Parsing | `JSON.parse` in a Web Worker, plus `jsonc-parser` for error offsets | Fast happy path, precise line and column on failure |
| Large files | Streaming parser in the worker, virtualized preview | UI stays responsive; preview renders only visible rows |
| XLSX output | SheetJS Community Edition, loaded only on download | Mature multi-sheet writer. Install from the SheetJS CDN, because the npm copy is outdated |
| Editor | CodeMirror 6, lazy, with a plain textarea for first paint | Accessible, small, good large-document performance |
| Offline | Service worker (PWA) | Works offline and is installable, which backs up the privacy claim |
| Hosting and analytics | Cloudflare Pages; own `/api/event` Pages Function writing to Workers Analytics Engine | Free tier; cookie-free, anonymous counts that never leave jsonexcel.com, so `connect-src 'self'` stays |
| Quality | Vitest with JSON fixtures, Playwright flows, axe-core checks in CI | The engine is where bugs cost trust |

**Privacy enforcement:** a strict Content-Security-Policy with `connect-src 'self'` (analytics go to our own `/api/event`), and no third-party scripts or fonts. The browser itself then blocks any attempt to send data elsewhere, and the policy can be published on the privacy page as proof.

**Performance budget:** under 50 KB gzipped JavaScript before interaction on tool pages, LCP under 1.5 s on mid-range mobile, and editor and XLSX writer loaded on demand.

## Review findings and improvements

The review found 2 issues in the first draft, both now fixed in the canvas. 8 more items are carried into the build as requirements.

| Area | Finding | Action | Status |
| --- | --- | --- | --- |
| Accessibility | White text on the error button failed contrast in dark mode | Button text now uses the page background color in both themes | Fixed in mockups |
| Usability | “Load sample” sat inside the Paste/Upload tab list, which misleads screen readers | Moved out as a separate “Try a sample” button | Fixed in mockups |
| SEO | Converter screens risked duplicating the homepage's “JSON to Excel” intent | Screens 02–05 are states of `/`, not URLs | In sitemap |
| Accessibility | Tabs, tree and grid need full ARIA keyboard patterns (arrow keys, Home/End, roving tabindex) | Build with WAI-ARIA APG patterns, test with axe and NVDA/VoiceOver | Build requirement |
| Accessibility | The hidden file input needs a visible focus ring on its label | Style `:focus-within` on the Choose file label | Build requirement |
| Accessibility | Syntax colors carry no meaning on their own | Keep error and warning states paired with icon, label and line marker (done in 07) | Build requirement |
| Usability | Large files can freeze editors | Over about 5 MB, show a read-only preview instead of a live editor | Build requirement |
| Privacy | Feedback “Not quite” could invite people to paste their data | No free-text box: “Not quite” offers fixed reasons and a link to open a GitHub issue (decided 19 December 2026) | Build requirement |
| Privacy | Claims must be provable | CSP `connect-src 'self'`, open-source repo, offline mode, published on the privacy page | Build requirement |
| SEO | Thin pages hurt a new domain | Launch only with tools whose page has real how-to, example and FAQ content | Build requirement |

**What I'd change if we had more time**

- Real interactive state in the canvas (actually paste and convert) would help user testing, but that is the MVP itself, so it belongs in development.
- A one-screen “nested JSON explained” visual on the homepage would help business users understand the sheets model.

## Monetization path and decisions for approval

The core stays free and signup-free. Revenue should come from power features that cost us nothing to run, because they also execute on the user's device.

| Stage | Offer | Fits privacy promise because |
| --- | --- | --- |
| Launch | Everything free; GitHub sponsor link; “Request a tool” | No accounts or data |
| After traffic is proven | JsonExcel Pro, one-time or yearly license key: batch conversion of many files, saved templates, Excel styling (number formats, column widths, conditional colors) | License checked offline; data never leaves the browser |
| Developer tier | CLI and VS Code extension built on the same engine package | Runs locally |
| Later, only on demand | Hosted conversion API, team template sharing | Opt-in, clearly separated from the free tools, with its own privacy terms |

Don't add ads. They slow the page, add third-party scripts that break the strict CSP, and contradict the trust positioning.

**Decisions needed before development**

- [ ] Approve the design direction and the 14 screens, or list the changes you want
- [ ] Approve the v1 scope: JSON to Excel, JSON to CSV, Formatter, Validator, Viewer
- [ ] Choose the stack: Astro + TypeScript islands (recommended) or Angular with prerendering
- [ ] Confirm open-source license (MIT suggested) and a public GitHub repo under EvolveEagle
- [ ] Confirm the contact address to publish (hello@jsonexcel.com is a placeholder)
