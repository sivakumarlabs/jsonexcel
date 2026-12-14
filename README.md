# JsonExcel

Convert, explore, validate and transform JSON into Excel — privately, instantly and directly in your browser.

[jsonexcel.com](https://jsonexcel.com) · MIT licensed · an EvolveEagle product

## Privacy by architecture

Every tool runs inside the browser tab. There is no upload endpoint, no database and no server-side processing. The engine has no DOM and no network access, and the site's Content-Security-Policy restricts `connect-src` to the site itself, so the browser blocks any attempt to send data elsewhere.

## Repository layout

| Path | What it is |
| --- | --- |
| `packages/engine` | Framework-free TypeScript engine: parse (with plain-English errors and quick fixes), analyze (JSON Intelligence), plan (columns, sheets, array strategies), materialize, and write XLSX / CSV / JSON. Runs in a Web Worker. |
| `apps/web` | Angular site and tools (coming next). |
| `design/` | Approved mockups and the product design spec. |
| `scripts/check-licenses.mjs` | Fails if any dependency has a license that would block commercial use. |

## Engine at a glance

```ts
import { parseJson, analyzeJson, buildPlan, materialize, writeXlsx } from '@jsonexcel/engine';

const parsed = parseJson(text);                 // errors carry line, column, explanation and a fix
if (parsed.ok) {
  const analysis = analyzeJson(parsed.value);   // tables, fields, types, missing values, issues
  const plan = buildPlan(parsed.value, config, analysis); // sheets and columns, customizable
  const workbook = materialize(parsed.value, plan, { target: 'xlsx' });
  const bytes = writeXlsx(workbook);            // .xlsx with bold, frozen header and real dates
}
```

`ConversionConfig` (options, per-array strategies, per-sheet column renames, order, types and visibility) is plain JSON, so it can be kept for the session or saved as a preset.

## Development

Requires Node.js 22.22.3+ or 24.15+ (Angular 22's minimum; the engine alone runs on 22.12+).

```sh
npm install
npm test            # all workspaces
npm run typecheck
npm run licenses
```

Write sample workbooks for checking in Excel, LibreOffice or Numbers:

```sh
JSONEXCEL_SAMPLES_DIR=./test-output npm test -w @jsonexcel/engine
```

## License

MIT for this repository. Third-party licenses: all runtime dependencies are MIT, ISC or Apache-2.0; see `npm run licenses`.
