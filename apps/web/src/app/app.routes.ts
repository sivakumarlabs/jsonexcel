import { Routes } from '@angular/router';
import type { PageSeo } from './core/seo.service';
import { SITE } from './core/site';
import { FAQS } from './pages/home/home-content';
import { TOOLS } from './pages/tools/tools-content';
import { breadcrumbJsonLd, faqJsonLd, webApplicationJsonLd, webSiteJsonLd } from './shared/faq-json-ld';
import type { GuideContent } from './shared/tool-guide/tool-guide';

function page(seo: PageSeo) {
  return { seo };
}

/**
 * A tool page's FAQ JSON-LD, resolved with the page instead of shipping every
 * guide in the initial bundle. SeoService adds it before the route's jsonLd.
 */
function lazyFaq(load: () => Promise<GuideContent>) {
  return () => load().then((guide) => faqJsonLd(guide.faqs));
}

/** A tool page's structured data: the tool itself, and its breadcrumb Home › Tools › this page. */
function tool(label: string, path: string) {
  return [
    webApplicationJsonLd(label, path),
    breadcrumbJsonLd([
      ['Home', '/'],
      ['Tools', '/tools'],
      [label, path],
    ]),
  ];
}

const notFound = {
  loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
  data: page({
    title: 'Page not found | JsonExcel',
    description:
      'This page does not exist. Try the JSON to Excel converter or one of the other JSON tools.',
    path: '/404',
    noindex: true,
  }),
};

/**
 * One URL per search intent (design spec, "Sitemap and SEO mapping").
 * Converter steps 02–05 are states of "/", not URLs. Old or alternative
 * URLs (/json-to-excel, /json-explorer, /about) are 301-redirected by the
 * host (public/_redirects), so they never compete with the canonical page.
 */

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home-page').then((m) => m.HomePage),
    data: page({
      title: 'JSON to Excel Converter – Free, Private, No Upload | JsonExcel',
      description:
        'Convert JSON to Excel (.xlsx) or CSV in your browser. Nested objects and arrays become clean columns and linked sheets. Nothing is uploaded.',
      path: '/',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'JsonExcel – JSON to Excel converter',
          url: `${SITE.url}/`,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Any (runs in the browser)',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          publisher: { '@type': 'Person', name: SITE.owner },
        },
        faqJsonLd(FAQS),
        webSiteJsonLd(),
      ],
    }),
  },
  {
    path: 'json-to-csv',
    loadComponent: () => import('./pages/json-to-csv/json-to-csv-page').then((m) => m.JsonToCsvPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-to-csv/json-to-csv-content').then((m) => m.JSON_TO_CSV_GUIDE)) },
    data: page({
      title: 'JSON to CSV Converter – Nested JSON to CSV Online | JsonExcel',
      description:
        'Turn a JSON array into CSV you can open anywhere. Nested fields become columns, with your choice of delimiter. Runs in your browser; nothing is uploaded.',
      path: '/json-to-csv',
      jsonLd: tool('JSON to CSV', '/json-to-csv'),
    }),
  },
  {
    path: 'csv-to-json',
    loadComponent: () => import('./pages/csv-to-json/csv-to-json-page').then((m) => m.CsvToJsonPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/csv-to-json/csv-to-json-content').then((m) => m.CSV_TO_JSON_GUIDE)) },
    data: page({
      title: 'CSV to JSON Converter – Typed JSON from CSV or TSV | JsonExcel',
      description:
        'Convert CSV or TSV to JSON with header detection and typed numbers. Leading zeros and long IDs stay exact. Runs in your browser; nothing is uploaded.',
      path: '/csv-to-json',
      jsonLd: tool('CSV to JSON', '/csv-to-json'),
    }),
  },
  {
    path: 'excel-to-json',
    loadComponent: () => import('./pages/excel-to-json/excel-to-json-page').then((m) => m.ExcelToJsonPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/excel-to-json/excel-to-json-content').then((m) => m.EXCEL_TO_JSON_GUIDE)) },
    data: page({
      title: 'Excel to JSON Converter – XLSX Sheets to JSON Online | JsonExcel',
      description:
        'Convert Excel (.xlsx) sheets to JSON with real numbers and ISO dates. Pick a sheet or convert them all. Runs in your browser; the file is never uploaded.',
      path: '/excel-to-json',
      jsonLd: tool('Excel to JSON', '/excel-to-json'),
    }),
  },
  {
    path: 'json-compare',
    loadComponent: () => import('./pages/json-compare/json-compare-page').then((m) => m.JsonComparePage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-compare/json-compare-content').then((m) => m.JSON_COMPARE_GUIDE)) },
    data: page({
      title: 'JSON Compare – Find Differences Between Two JSON Files | JsonExcel',
      description:
        'Compare two JSON documents and see every added, removed and changed value with its path and line. Key order is ignored. Private, in your browser.',
      path: '/json-compare',
      jsonLd: tool('JSON Compare', '/json-compare'),
    }),
  },
  {
    path: 'flatten-json',
    loadComponent: () => import('./pages/flatten-json/flatten-json-page').then((m) => m.FlattenJsonPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/flatten-json/flatten-json-content').then((m) => m.FLATTEN_GUIDE)) },
    data: page({
      title: 'Flatten JSON Online – Nested JSON to Dot Keys and Back | JsonExcel',
      description:
        'Flatten nested JSON into dot-notation keys, or unflatten dot keys back into objects and arrays. Choose the separator. Runs in your browser.',
      path: '/flatten-json',
      jsonLd: tool('Flatten JSON', '/flatten-json'),
    }),
  },
  {
    path: 'json-schema-generator',
    loadComponent: () => import('./pages/schema-generator/schema-generator-page').then((m) => m.SchemaGeneratorPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/schema-generator/schema-generator-content').then((m) => m.SCHEMA_GENERATOR_GUIDE)) },
    data: page({
      title: 'JSON Schema Generator – Create a Schema from JSON | JsonExcel',
      description:
        'Generate a JSON Schema (2020-12, 2019-09 or draft-07) from sample data, with required keys, formats and enums detected. Runs in your browser.',
      path: '/json-schema-generator',
      jsonLd: tool('JSON Schema Generator', '/json-schema-generator'),
    }),
  },
  {
    path: 'json-schema-validator',
    loadComponent: () => import('./pages/schema-validator/schema-validator-page').then((m) => m.SchemaValidatorPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/schema-validator/schema-validator-content').then((m) => m.SCHEMA_VALIDATOR_GUIDE)) },
    data: page({
      title: 'JSON Schema Validator – Check JSON Against a Schema | JsonExcel',
      description:
        'Validate JSON data against a JSON Schema (draft 4 to 2020-12). Every problem names the rule, the value and its line. Private, in your browser.',
      path: '/json-schema-validator',
      jsonLd: tool('JSON Schema Validator', '/json-schema-validator'),
    }),
  },
  {
    path: 'jsonpath',
    loadComponent: () => import('./pages/jsonpath/jsonpath-page').then((m) => m.JsonPathPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/jsonpath/jsonpath-content').then((m) => m.JSONPATH_GUIDE)) },
    data: page({
      title: 'JSONPath Tester – Run JSONPath Queries Online | JsonExcel',
      description:
        'Test JSONPath expressions (RFC 9535) against your JSON and see every match and its path as you type. Filters and functions supported. In your browser.',
      path: '/jsonpath',
      jsonLd: tool('JSONPath Query', '/jsonpath'),
    }),
  },
  {
    path: 'json-filter',
    loadComponent: () => import('./pages/json-filter/json-filter-page').then((m) => m.JsonFilterPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-filter/json-filter-content').then((m) => m.JSON_FILTER_GUIDE)) },
    data: page({
      title: 'JSON Filter – Filter a JSON Array by Conditions Online | JsonExcel',
      description:
        'Keep only the JSON records that match your conditions, and only the fields you need. No code required; see the JSONPath too. Runs in your browser.',
      path: '/json-filter',
      jsonLd: tool('JSON Filter', '/json-filter'),
    }),
  },
  {
    path: 'json-sample-data',
    loadComponent: () => import('./pages/sample-data/sample-data-page').then((m) => m.SampleDataPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/sample-data/sample-data-content').then((m) => m.SAMPLE_DATA_GUIDE)) },
    data: page({
      title: 'JSON Sample Data Generator – Mock Data from a Schema | JsonExcel',
      description:
        'Generate realistic mock JSON records from a JSON Schema or an example record. Up to 10,000 records, repeatable with a seed. Runs in your browser.',
      path: '/json-sample-data',
      jsonLd: tool('Sample Data', '/json-sample-data'),
    }),
  },
  {
    path: 'xml-viewer',
    loadComponent: () => import('./pages/xml-viewer/xml-viewer-page').then((m) => m.XmlViewerPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xml-viewer/xml-viewer-content').then((m) => m.XML_VIEWER_GUIDE)) },
    data: page({
      title: 'XML Viewer – Explore XML as a Searchable Tree | JsonExcel',
      description:
        'Explore any XML file as a collapsible tree. Search names, attributes and text, and copy the XPath of any node. Private, in your browser.',
      path: '/xml-viewer',
      jsonLd: tool('XML Viewer', '/xml-viewer'),
    }),
  },
  {
    path: 'xml-formatter',
    loadComponent: () => import('./pages/xml-formatter/xml-formatter-page').then((m) => m.XmlFormatterPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xml-formatter/xml-formatter-content').then((m) => m.XML_FORMATTER_GUIDE)) },
    data: page({
      title: 'XML Formatter & Beautifier – Pretty Print or Minify XML | JsonExcel',
      description:
        'Pretty print or minify XML with 2 spaces, 4 spaces or tabs. Text, CDATA and mixed content stay exactly as written. Private, in your browser.',
      path: '/xml-formatter',
      jsonLd: tool('XML Formatter', '/xml-formatter'),
    }),
  },
  {
    path: 'xml-validator',
    loadComponent: () => import('./pages/xml-validator/xml-validator-page').then((m) => m.XmlValidatorPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xml-validator/xml-validator-content').then((m) => m.XML_VALIDATOR_GUIDE)) },
    data: page({
      title: 'XML Validator – Check Well-Formed XML by Line and Column | JsonExcel',
      description:
        'Check that XML is well-formed, with the exact line and column, a plain-English explanation and a one-click fix. Runs privately in your browser.',
      path: '/xml-validator',
      jsonLd: tool('XML Validator', '/xml-validator'),
    }),
  },
  {
    path: 'xml-compare',
    loadComponent: () => import('./pages/xml-compare/xml-compare-page').then((m) => m.XmlComparePage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xml-compare/xml-compare-content').then((m) => m.XML_COMPARE_GUIDE)) },
    data: page({
      title: 'XML Compare – Find Differences Between Two XML Files | JsonExcel',
      description:
        'Compare two XML documents and see every added, removed and changed element, attribute and text, each with its XPath. Private, in your browser.',
      path: '/xml-compare',
      jsonLd: tool('XML Compare', '/xml-compare'),
    }),
  },
  {
    path: 'xml-to-json',
    loadComponent: () => import('./pages/xml-to-json/xml-to-json-page').then((m) => m.XmlToJsonPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xml-to-json/xml-to-json-content').then((m) => m.XML_TO_JSON_GUIDE)) },
    data: page({
      title: 'XML to JSON Converter – Attributes, Arrays and Types | JsonExcel',
      description:
        'Convert XML to clean JSON. Attributes, repeated elements and numbers are handled the same way for every record. Runs in your browser; nothing is uploaded.',
      path: '/xml-to-json',
      jsonLd: tool('XML to JSON', '/xml-to-json'),
    }),
  },
  {
    path: 'json-to-xml',
    loadComponent: () => import('./pages/json-to-xml/json-to-xml-page').then((m) => m.JsonToXmlPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-to-xml/json-to-xml-content').then((m) => m.JSON_TO_XML_GUIDE)) },
    data: page({
      title: 'JSON to XML Converter – Well-Formed XML from JSON | JsonExcel',
      description:
        'Convert JSON to well-formed XML. Keys become elements, @keys become attributes, and special characters are escaped. Runs in your browser.',
      path: '/json-to-xml',
      jsonLd: tool('JSON to XML', '/json-to-xml'),
    }),
  },
  {
    path: 'json-to-yaml',
    loadComponent: () => import('./pages/json-to-yaml/json-to-yaml-page').then((m) => m.JsonToYamlPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-to-yaml/json-to-yaml-content').then((m) => m.JSON_TO_YAML_GUIDE)) },
    data: page({
      title: 'JSON to YAML Converter – Clean, Correct YAML Online | JsonExcel',
      description:
        'Convert JSON to block-style YAML that reads back as the same data: yes, 1.0 and dates are quoted, numbers keep every digit. Runs in your browser.',
      path: '/json-to-yaml',
      jsonLd: tool('JSON to YAML', '/json-to-yaml'),
    }),
  },
  {
    path: 'json-minify',
    loadComponent: () => import('./pages/json-minify/json-minify-page').then((m) => m.JsonMinifyPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-minify/json-minify-content').then((m) => m.JSON_MINIFY_GUIDE)) },
    data: page({
      title: 'JSON Minify – Compress JSON and Remove Whitespace | JsonExcel',
      description:
        'Minify JSON online: remove spaces and line breaks to make it smaller, with an option to sort keys. Numbers keep every digit. Runs in your browser.',
      path: '/json-minify',
      jsonLd: tool('JSON Minify', '/json-minify'),
    }),
  },
  {
    path: 'json-repair',
    loadComponent: () => import('./pages/json-repair/json-repair-page').then((m) => m.JsonRepairPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-repair/json-repair-content').then((m) => m.JSON_REPAIR_GUIDE)) },
    data: page({
      title: 'JSON Repair – Fix Broken JSON Automatically | JsonExcel',
      description:
        'Fix broken JSON automatically: quotes, missing or trailing commas, comments, Python values and cut-off files. Lists what was wrong. Runs in your browser.',
      path: '/json-repair',
      jsonLd: tool('JSON Repair', '/json-repair'),
    }),
  },
  {
    path: 'json-escape',
    loadComponent: () => import('./pages/json-escape/json-escape-page').then((m) => m.JsonEscapePage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-escape/json-escape-content').then((m) => m.JSON_ESCAPE_GUIDE)) },
    data: page({
      title: 'JSON Escape – Escape Text for a JSON String | JsonExcel',
      description:
        'Escape text for use inside a JSON string: quotes, backslashes, line breaks and control characters, with an option for \\uXXXX. Runs in your browser.',
      path: '/json-escape',
      jsonLd: tool('JSON Escape', '/json-escape'),
    }),
  },
  {
    path: 'json-unescape',
    loadComponent: () => import('./pages/json-escape/json-escape-page').then((m) => m.JsonUnescapePage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-escape/json-escape-content').then((m) => m.JSON_UNESCAPE_GUIDE)) },
    data: page({
      title: 'JSON Unescape – Turn an Escaped String Back into Text | JsonExcel',
      description:
        'Unescape a JSON string: escapes like \\n and \\uXXXX become their characters, and stringified JSON becomes readable JSON again. Runs in your browser.',
      path: '/json-unescape',
      jsonLd: tool('JSON Unescape', '/json-unescape'),
    }),
  },
  {
    path: 'jsonl-to-json',
    loadComponent: () => import('./pages/json-lines/json-lines-page').then((m) => m.JsonlToJsonPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-lines/json-lines-content').then((m) => m.JSONL_TO_JSON_GUIDE)) },
    data: page({
      title: 'JSONL to JSON – Convert JSON Lines to a JSON Array | JsonExcel',
      description:
        'Convert JSON Lines (JSONL, NDJSON) to a JSON array. Bad lines are shown by line number or skipped if you choose. Numbers keep every digit. In your browser.',
      path: '/jsonl-to-json',
      jsonLd: tool('JSONL to JSON', '/jsonl-to-json'),
    }),
  },
  {
    path: 'json-to-jsonl',
    loadComponent: () => import('./pages/json-lines/json-lines-page').then((m) => m.JsonToJsonlPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-lines/json-lines-content').then((m) => m.JSON_TO_JSONL_GUIDE)) },
    data: page({
      title: 'JSON to JSONL – Convert a JSON Array to JSON Lines | JsonExcel',
      description:
        'Convert a JSON array to JSON Lines (JSONL, NDJSON): one compact item per line, as data loaders and log tools expect. Numbers keep every digit. In your browser.',
      path: '/json-to-jsonl',
      jsonLd: tool('JSON to JSONL', '/json-to-jsonl'),
    }),
  },
  {
    path: 'json-to-sql',
    loadComponent: () => import('./pages/json-to-sql/json-to-sql-page').then((m) => m.JsonToSqlPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/json-to-sql/json-to-sql-content').then((m) => m.JSON_TO_SQL_GUIDE)) },
    data: page({
      title: 'JSON to SQL Converter – CREATE TABLE and INSERT Statements | JsonExcel',
      description:
        'Convert JSON to SQL for PostgreSQL, MySQL, SQLite or SQL Server: CREATE TABLE and INSERT, nested lists as linked tables. Runs in your browser.',
      path: '/json-to-sql',
      jsonLd: tool('JSON to SQL', '/json-to-sql'),
    }),
  },
  {
    path: 'json-to-typescript',
    loadComponent: () => import('./pages/json-to-typescript/json-to-typescript-page').then((m) => m.JsonToTypeScriptPage),
    resolve: {
      faqLd: lazyFaq(() => import('./pages/json-to-typescript/json-to-typescript-content').then((m) => m.JSON_TO_TYPESCRIPT_GUIDE)),
    },
    data: page({
      title: 'JSON to TypeScript – Generate Interfaces from JSON | JsonExcel',
      description:
        'Generate TypeScript interfaces from JSON: nested types named for you, optional fields and unions from real data. Runs in your browser; nothing is uploaded.',
      path: '/json-to-typescript',
      jsonLd: tool('JSON to TypeScript', '/json-to-typescript'),
    }),
  },
  {
    path: 'jwt-decoder',
    loadComponent: () => import('./pages/jwt-decoder/jwt-decoder-page').then((m) => m.JwtDecoderPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/jwt-decoder/jwt-decoder-content').then((m) => m.JWT_GUIDE)) },
    data: page({
      title: 'JWT Decoder – Decode and Verify JSON Web Tokens | JsonExcel',
      description:
        'Decode a JWT’s header and payload, see when it expires and verify its signature (HS, RS, PS, ES, EdDSA). Runs in your browser; the token is never sent.',
      path: '/jwt-decoder',
      jsonLd: tool('JWT Decoder', '/jwt-decoder'),
    }),
  },
  {
    path: 'xml-to-excel',
    loadComponent: () => import('./pages/xml-to-excel/xml-to-excel-page').then((m) => m.XmlToExcelPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xml-to-excel/xml-to-excel-content').then((m) => m.XML_TO_EXCEL_GUIDE)) },
    data: page({
      title: 'XML to Excel Converter – XML to XLSX or CSV Online | JsonExcel',
      description:
        'Convert XML to an Excel spreadsheet or CSV. Repeating elements become rows, attributes and child elements become columns. Nothing is uploaded.',
      path: '/xml-to-excel',
      jsonLd: tool('XML to Excel', '/xml-to-excel'),
    }),
  },
  {
    path: 'xpath-tester',
    loadComponent: () => import('./pages/xpath-tester/xpath-page').then((m) => m.XPathPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/xpath-tester/xpath-content').then((m) => m.XPATH_GUIDE)) },
    data: page({
      title: 'XPath Tester – Run XPath Expressions Against XML Online | JsonExcel',
      description:
        'Test XPath 1.0 expressions against your XML and see each matching node, its location and text as you type. Namespaces supported. In your browser.',
      path: '/xpath-tester',
      jsonLd: tool('XPath Tester', '/xpath-tester'),
    }),
  },
  {
    path: 'json-formatter',
    loadComponent: () => import('./pages/formatter/formatter-page').then((m) => m.FormatterPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/formatter/formatter-content').then((m) => m.FORMATTER_GUIDE)) },
    data: page({
      title: 'JSON Formatter & Beautifier – Pretty Print or Minify | JsonExcel',
      description:
        'Pretty print or minify JSON with 2 spaces, 4 spaces or tabs, and optionally sort keys. Numbers and escapes are kept exactly. Private, in your browser.',
      path: '/json-formatter',
      jsonLd: tool('JSON Formatter', '/json-formatter'),
    }),
  },
  {
    path: 'json-validator',
    loadComponent: () => import('./pages/validator/validator-page').then((m) => m.ValidatorPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/validator/validator-content').then((m) => m.VALIDATOR_GUIDE)) },
    data: page({
      title: 'JSON Validator – Find Errors by Line and Column | JsonExcel',
      description:
        'Check JSON for syntax errors with the exact line and column, a plain-English explanation and a one-click fix. Runs privately in your browser.',
      path: '/json-validator',
      jsonLd: tool('JSON Validator', '/json-validator'),
    }),
  },
  {
    path: 'json-viewer',
    loadComponent: () => import('./pages/viewer/viewer-page').then((m) => m.ViewerPage),
    resolve: { faqLd: lazyFaq(() => import('./pages/viewer/viewer-content').then((m) => m.VIEWER_GUIDE)) },
    data: page({
      title: 'JSON Viewer – Explore JSON as a Searchable Tree | JsonExcel',
      description:
        'Explore any JSON as a collapsible tree. Search keys and values, and copy paths as JSONPath, JavaScript, Python or jq. Private, in your browser.',
      path: '/json-viewer',
      jsonLd: tool('JSON Viewer', '/json-viewer'),
    }),
  },
  {
    path: 'tools',
    loadComponent: () => import('./pages/tools/tools-page').then((m) => m.ToolsPage),
    data: page({
      title: 'Free JSON and XML Tools – Convert, Format, Validate | JsonExcel',
      description:
        '32 free JSON and XML tools that run entirely in your browser: converters, formatters, validators, viewers, diff, JSONPath and XPath. No uploads.',
      path: '/tools',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'JsonExcel tools',
          itemListElement: TOOLS.filter((t) => t.path).map((t, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: t.name,
            url: `${SITE.url}${t.path}`,
          })),
        },
      ],
    }),
  },
  {
    path: 'privacy',
    loadComponent: () => import('./pages/privacy/privacy-page').then((m) => m.PrivacyPage),
    data: page({
      title: 'About and Privacy – Your Data Stays on Your Device | JsonExcel',
      description:
        'JsonExcel converts JSON inside your browser tab. There is no upload server, no accounts and no tracking cookies. Here is how to verify it yourself.',
      path: '/privacy',
    }),
  },
  {
    path: 'terms',
    loadComponent: () => import('./pages/terms/terms-page').then((m) => m.TermsPage),
    data: page({
      title: 'Terms of Use – Free Browser-Based JSON and XML Tools | JsonExcel',
      description:
        'The terms for using JsonExcel, the free browser-based JSON tools: your data and output, the MIT-licensed code, no warranty, and Indian law.',
      path: '/terms',
    }),
  },
  // Guides: their own lazy route list (titles and descriptions stay out of the first download).
  { path: 'guides', loadChildren: () => import('./pages/guides/guides.routes').then((m) => m.GUIDE_ROUTES) },
  // /404 is prerendered to 404.html, which the host serves for every unknown URL.
  { path: '404', ...notFound },
  { path: '**', ...notFound },
];
