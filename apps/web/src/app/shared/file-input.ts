import { track } from '../core/analytics/events';
/** What a tool reads. */
export type FileKind = 'json' | 'xml' | 'csv' | 'xlsx';

/** Accepted input files. Anything else is refused before it is read. */
export const ACCEPT = '.json,.jsonl,.ndjson,.geojson,.txt,application/json,application/x-ndjson,text/plain';
export const ACCEPT_XML = '.xml,.xsd,.xsl,.xslt,.svg,.rss,.atom,.kml,.gpx,.wsdl,.plist,.config,.txt,application/xml,text/xml,image/svg+xml';
export const ACCEPT_CSV = '.csv,.tsv,.tab,.txt,text/csv,text/tab-separated-values,text/plain';
export const ACCEPT_XLSX = '.xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel.sheet.macroEnabled.12';
export const ACCEPTS: Record<FileKind, string> = { json: ACCEPT, xml: ACCEPT_XML, csv: ACCEPT_CSV, xlsx: ACCEPT_XLSX };

const KINDS: Record<FileKind, { ext: RegExp; types: Set<string>; label: string; examples: string }> = {
  json: {
    ext: /\.(json|jsonl|ndjson|geojson|txt|map|har)$/i,
    types: new Set(['', 'application/json', 'application/x-ndjson', 'application/geo+json', 'text/plain', 'text/json']),
    label: 'a JSON file',
    examples: 'a .json, .jsonl or .ndjson file',
  },
  xml: {
    ext: /\.(xml|xsd|xsl|xslt|svg|rss|atom|kml|gpx|wsdl|plist|config|csproj|resx|txt)$/i,
    types: new Set(['', 'application/xml', 'text/xml', 'image/svg+xml', 'application/rss+xml', 'application/atom+xml', 'text/plain']),
    label: 'an XML file',
    examples: 'an .xml file',
  },
  csv: {
    ext: /\.(csv|tsv|tab|txt)$/i,
    types: new Set(['', 'text/csv', 'text/tab-separated-values', 'text/plain', 'application/vnd.ms-excel']),
    label: 'a CSV file',
    examples: 'a .csv or .tsv file',
  },
  xlsx: {
    ext: /\.(xlsx|xlsm|xls|ods)$/i,
    types: new Set(['', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel.sheet.macroenabled.12', 'application/vnd.ms-excel']),
    label: 'an Excel workbook',
    examples: 'an .xlsx file',
  },
};

/** Above this the editor shows a read-only preview instead of a live editor. */
export const EDITABLE_LIMIT = 5 * 1024 * 1024;
/** Above this we warn that the browser may run out of memory. */
export const LARGE_FILE = 50 * 1024 * 1024;
/** Hard limit: browsers cannot hold much more text than this in one string. */
export const MAX_FILE = 300 * 1024 * 1024;

export type FileCheck = { ok: true; warning?: string } | { ok: false; message: string };

export function checkFile(file: File, kind: FileKind = 'json'): FileCheck {
  const k = KINDS[kind];
  if (!k.ext.test(file.name) && !k.types.has(file.type.toLowerCase())) {
    return {
      ok: false,
      message: `“${file.name}” doesn't look like ${k.label}. Choose ${k.examples}.`,
    };
  }
  if (file.size === 0) return { ok: false, message: `“${file.name}” is empty.` };
  if (file.size <= MAX_FILE) track({ kind: 'use', via: 'file', bytes: file.size });
  if (file.size > MAX_FILE) {
    return {
      ok: false,
      message: `“${file.name}” is ${formatBytes(file.size)}. Browsers can't hold files over ${formatBytes(MAX_FILE)} in memory, so split it into smaller files first.`,
    };
  }
  if (file.size > LARGE_FILE) {
    return {
      ok: true,
      warning: `This is a large file (${formatBytes(file.size)}). It may take a while to process and use a lot of memory.`,
    };
  }
  return { ok: true };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** "orders-api.json" → "orders-api"; safe for a download name. */
export function baseName(fileName: string | null): string {
  const last = (fileName ?? 'data').split(/[\\/]/).pop() ?? '';
  const base = last.replace(/\.[^.]+$/, '');
  const safe = base.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s-]+|[.\s]+$/g, '').slice(0, 120);
  return safe || 'data';
}

export function utf8Length(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}
