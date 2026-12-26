# JsonExcel

Free JSON and XML tools that run entirely in your browser: a JSON to Excel converter that handles nested data, plus 31 other tools to format, validate, compare, query and convert JSON and XML.

**[jsonexcel.com](https://jsonexcel.com)** · MIT licensed · An EvolveEagle product

Your data is never sent anywhere. Files are read in the browser tab, processed in a Web Worker and saved straight from memory. There is no upload endpoint and no server-side processing.

## What it does

**JSON to Excel**, the main tool, turns nested JSON into a workbook you can actually use:

- Nested objects become columns (`customer.address.city`).
- Lists of objects become their own linked sheets with a key column (`order_id`), or rows, or JSON in a cell. You choose, per list.
- A preview of every sheet, with columns you can rename, reorder, retype or hide before downloading.
- An analysis of the document: the tables it found, field types, missing values and anything that won't survive a spreadsheet.
- Values keep their meaning. IDs longer than 15 digits stay exact text, leading zeros stay (`00123`), dates become real Excel dates, and text that looks like a formula (`=SUM(A1)`) is never run as one.

**The other tools** share the same engine:

| Group | Tools |
| --- | --- |
| Convert | JSON to CSV, CSV to JSON, Excel to JSON (with nested JSON from dotted columns and linked sheets), JSON to SQL (PostgreSQL, MySQL, SQLite, SQL Server), JSON to YAML, JSON to TypeScript, JSONL to JSON, JSON to JSONL |
| View and check | JSON Viewer (tree, search, table), JSON Validator (errors in plain English with a fix), JSON Repair, JSON Formatter, JSON Minify, JSON Compare, JSON Schema Validator, JWT Decoder (with signature check) |
| Transform and generate | Flatten and unflatten JSON, JSON Escape and Unescape, JSONPath, JSON Filter, JSON Schema Generator, sample data |
| XML | XML Viewer, Formatter, Validator, Compare, XML to JSON, JSON to XML, XML to Excel, XPath tester |

There are also [guides](https://jsonexcel.com/guides) to common JSON errors ("Unexpected token in JSON", "Unexpected end of JSON input") and a how-to for each tool.

## Privacy by architecture

- **Nothing to send data to.** All parsing, conversion and comparison runs in the browser. The engine has no DOM and no network access, and runs in a Web Worker.
- **The browser enforces it.** The site sends a Content-Security-Policy with `connect-src 'self'`, so the page can't connect to any other origin. You can check in DevTools: using a tool makes no request that carries your data.
- **Hostile input stays inert.** XML external entities, DTDs and XInclude are never fetched or expanded, and JSON Schema `$ref` to a URL is refused.
- **Anonymous counts only.** The site counts page views and which tool was used, with fixed values like the tool name and a rough file size (`<100KB`). It never counts file names, field names, values or error messages. The counts use no cookies, no storage and no visitor IDs, and browsers that send Do Not Track or Global Privacy Control send nothing. The [privacy page](https://jsonexcel.com/privacy) lists every count.

## Repository layout

| Path | What it is |
| --- | --- |
| `packages/engine` | Framework-free TypeScript engine: JSON and XML parsers with explained errors, the analysis, the sheet planner, writers for XLSX (on fflate), CSV, YAML and SQL, readers for CSV and XLSX, diff, JSONPath, JSON Schema, generators. Tested with Vitest, including round trips through SheetJS, PostgreSQL (PGlite), SQLite and the TypeScript compiler. |
| `apps/web` | The Angular 21 site: standalone, zoneless, signals, prerendered to static HTML. |
| `functions/api/event.ts` | The Cloudflare Pages Function that stores the anonymous counts. |
| `design/` | Approved mockups and the design spec. |
| `scripts/` | Build steps (sitemap, security headers, final layout) and the licence check. |

## The engine on its own

```ts
import { parseJson, analyzeJson, buildPlan, materialize, writeXlsx } from '@jsonexcel/engine';

const parsed = parseJson(text); // errors carry line, column, an explanation and a fix
if (parsed.ok) {
  const analysis = analyzeJson(parsed.value); // tables, fields, types, missing values
  const plan = buildPlan(parsed.value, {}, analysis); // sheets and columns; pass a ConversionConfig to change them
  const workbook = materialize(parsed.value, plan, { target: 'xlsx' });
  const bytes = writeXlsx(workbook); // a .xlsx with a bold, frozen header row and real dates
}
```

`ConversionConfig` (options, a strategy per list, column overrides per sheet) is plain JSON, so it can be saved and reused.

## Development

Requires Node.js 24 LTS (Angular 21 supports Node 20.19+, 22.12+ and 24).

```sh
npm install
npm test            # engine and web tests
npm run typecheck
npm run licenses    # fails on any licence that would block commercial use
npm run build       # static site in apps/web/dist/web/browser, with sitemap.xml and _headers

cd apps/web
npx ng serve        # http://localhost:4200
```

To write sample workbooks for checking in Excel, LibreOffice or Numbers:

```sh
JSONEXCEL_SAMPLES_DIR=./test-output npm test -w @jsonexcel/engine
```

## Feedback

Found a file that didn't convert the way you expected? [Open an issue](https://github.com/sivakumarlabs/jsonexcel/issues). A small example of the input helps most; please leave out anything private.

## License

MIT, see [LICENSE](LICENSE). Every dependency has a permissive licence, checked by `npm run licenses`; the bundled ones' notices are served at [/third-party-licenses.txt](https://jsonexcel.com/third-party-licenses.txt).
