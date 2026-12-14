/** Accepted input files. Anything else is refused before it is read. */
export const ACCEPT = '.json,.jsonl,.ndjson,.geojson,.txt,application/json,application/x-ndjson,text/plain';

const EXTENSIONS = /\.(json|jsonl|ndjson|geojson|txt|map|har)$/i;
const TYPES = new Set(['', 'application/json', 'application/x-ndjson', 'application/geo+json', 'text/plain', 'text/json']);

/** Above this the editor shows a read-only preview instead of a live editor. */
export const EDITABLE_LIMIT = 5 * 1024 * 1024;
/** Above this we warn that the browser may run out of memory. */
export const LARGE_FILE = 50 * 1024 * 1024;
/** Hard limit: browsers cannot hold much more text than this in one string. */
export const MAX_FILE = 300 * 1024 * 1024;

export type FileCheck = { ok: true; warning?: string } | { ok: false; message: string };

export function checkFile(file: File): FileCheck {
  if (!EXTENSIONS.test(file.name) && !TYPES.has(file.type)) {
    return {
      ok: false,
      message: `“${file.name}” doesn't look like a JSON file. Choose a .json, .jsonl or .ndjson file.`,
    };
  }
  if (file.size === 0) return { ok: false, message: `“${file.name}” is empty.` };
  if (file.size > MAX_FILE) {
    return {
      ok: false,
      message: `“${file.name}” is ${formatBytes(file.size)}. Browsers can't hold files over ${formatBytes(MAX_FILE)} in memory, so split it into smaller files first.`,
    };
  }
  if (file.size > LARGE_FILE) {
    return {
      ok: true,
      warning: `This is a large file (${formatBytes(file.size)}). Converting it may take a while and use a lot of memory.`,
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
