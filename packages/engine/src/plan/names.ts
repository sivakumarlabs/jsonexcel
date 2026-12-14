/** Excel sheet name rules: 1–31 characters, none of [ ] : * ? / \, no leading or trailing apostrophe. */
export const MAX_SHEET_NAME = 31;
const INVALID_SHEET_CHARS = /[[\]:*?/\\]/g;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
const RESERVED = new Set(['history']);

/** Cuts to `max` UTF-16 units without splitting a surrogate pair. */
function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  let cut = text.slice(0, max);
  const last = cut.charCodeAt(cut.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1);
  return cut;
}

export function sanitizeSheetName(name: string): string {
  let clean = name.replace(CONTROL_CHARS, '').replace(INVALID_SHEET_CHARS, '_').trim();
  clean = clean.replace(/^'+|'+$/g, '').trim();
  if (clean === '') clean = 'Sheet';
  if (RESERVED.has(clean.toLowerCase())) clean = `${clean}_`;
  return truncate(clean, MAX_SHEET_NAME).replace(/'+$/, '') || 'Sheet';
}

/** Sanitizes and de-duplicates sheet names (Excel compares them case-insensitively). */
export function uniqueSheetNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const base = sanitizeSheetName(name);
    let candidate = base;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) {
      const suffix = ` (${n})`;
      candidate = `${truncate(base, MAX_SHEET_NAME - suffix.length)}${suffix}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** De-duplicates column headers within one sheet: "name", "name (2)". */
export function uniqueHeaders(headers: readonly string[]): string[] {
  const used = new Set<string>();
  return headers.map((header) => {
    const base = header === '' ? 'column' : header;
    let candidate = base;
    for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${base} (${n})`;
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** Naive English singular for key column names: orders → order, categories → category. */
export function singular(word: string): string {
  if (/ies$/i.test(word) && word.length > 4) return word.slice(0, -3) + 'y';
  if (/(ss|us|is)$/i.test(word)) return word;
  if (/s$/i.test(word) && word.length > 2) return word.slice(0, -1);
  return word;
}
