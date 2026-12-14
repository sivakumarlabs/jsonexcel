/**
 * ISO 8601 date handling for spreadsheets.
 *
 * Excel stores dates as serial day numbers without a time zone. We keep the
 * wall-clock time exactly as written in the JSON ("2026-11-02T09:14:00Z"
 * becomes 2026-11-02 09:14:00) and drop any offset, so the sheet shows the
 * same date and time the user sees in their data.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(?:Z|[+-]\d{2}(?::?\d{2})?)?$/i;

export interface ParsedDate {
  /** Excel serial number (days since 1899-12-30, fraction = time of day). */
  serial: number;
  hasTime: boolean;
}

/** Excel cannot show dates before 1900-03-01 correctly (the 1900 leap-year bug), or after 9999. */
const MIN_YEAR = 1900;
const MAX_YEAR = 9999;
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86_400_000;

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseIsoDate(text: string): ParsedDate | null {
  if (text.length < 10 || text.length > 40) return null;
  const date = DATE_ONLY.exec(text);
  const match = date ?? DATE_TIME.exec(text);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  if (year === 1900 && month < 3) return null;

  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  let millis = 0;
  if (!date) {
    hours = Number(match[4]);
    minutes = Number(match[5]);
    seconds = match[6] === undefined ? 0 : Number(match[6]);
    millis = match[7] === undefined ? 0 : Math.round(Number(`0.${match[7]}`) * 1000);
    if (hours > 23 || minutes > 59 || seconds > 59) return null;
  }

  const utc = Date.UTC(year, month - 1, day, hours, minutes, seconds, millis);
  return { serial: (utc - EXCEL_EPOCH_UTC) / MS_PER_DAY, hasTime: !date };
}

export type StringFormat = 'date' | 'datetime' | 'numeric' | 'empty' | 'text';

const NUMERIC = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/** Classify a string so the analyzer can suggest column types. */
export function classifyString(text: string): StringFormat {
  if (text.length === 0) return 'empty';
  const first = text.charCodeAt(0);
  if (first >= 48 && first <= 57) {
    const parsed = parseIsoDate(text);
    if (parsed) return parsed.hasTime ? 'datetime' : 'date';
  }
  if (text.length <= 40 && NUMERIC.test(text)) return 'numeric';
  return 'text';
}
