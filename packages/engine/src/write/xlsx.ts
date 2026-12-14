import { strToU8, zipSync, type Zippable } from 'fflate';
import type { ColumnType } from '../plan/options';
import type { Cell, SheetData, WorkbookData } from '../plan/materialize';

export interface XlsxOptions {
  boldHeader?: boolean;
  freezeHeader?: boolean;
  autoFitColumns?: boolean;
  autoFilter?: boolean;
  /** Fixed for reproducible files in tests; defaults to now. */
  created?: Date;
}

const DEFAULTS: Required<Omit<XlsxOptions, 'created'>> = {
  boldHeader: true,
  freezeHeader: true,
  autoFitColumns: true,
  autoFilter: false,
};

// Style indexes into cellXfs below.
const STYLE_DEFAULT = 0;
const STYLE_HEADER = 1;
const STYLE_DATE = 2;
const STYLE_DATETIME = 3;
const STYLE_DECIMAL2 = 4;
const STYLE_INTEGER = 5;

const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/**
 * Writes an Office Open XML workbook (.xlsx) that opens in Excel, Google
 * Sheets, Numbers and LibreOffice. Pure: returns bytes, never touches the DOM.
 */
export function writeXlsx(workbook: WorkbookData, options: XlsxOptions = {}): Uint8Array {
  const opts = { ...DEFAULTS, ...options };
  const strings = new SharedStrings();
  const sheets = workbook.sheets.length > 0 ? workbook.sheets : [{ id: '$', name: 'Sheet1', columns: [], rows: [], totalRows: 0 }];

  const files: Zippable = {};
  sheets.forEach((sheet, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(sheet, i === 0, strings, opts));
  });

  files['[Content_Types].xml'] = strToU8(contentTypes(sheets.length));
  files['_rels/.rels'] = strToU8(
    `${XML_HEAD}<Relationships xmlns="${NS_PKG_REL}">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>` +
      `</Relationships>`,
  );
  files['docProps/core.xml'] = strToU8(coreXml(options.created ?? new Date()));
  files['docProps/app.xml'] = strToU8(
    `${XML_HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>JsonExcel</Application></Properties>`,
  );
  files['xl/workbook.xml'] = strToU8(workbookXml(sheets, opts));
  files['xl/_rels/workbook.xml.rels'] = strToU8(workbookRels(sheets.length));
  files['xl/styles.xml'] = strToU8(STYLES_XML);
  files['xl/sharedStrings.xml'] = strToU8(strings.toXml());

  return zipSync(files, { level: 6 });
}

class SharedStrings {
  private readonly index = new Map<string, number>();
  private readonly list: string[] = [];
  count = 0;

  add(text: string): number {
    this.count++;
    let id = this.index.get(text);
    if (id === undefined) {
      id = this.list.length;
      this.index.set(text, id);
      this.list.push(text);
    }
    return id;
  }

  toXml(): string {
    const parts: string[] = [`${XML_HEAD}<sst xmlns="${NS_MAIN}" count="${this.count}" uniqueCount="${this.list.length}">`];
    for (const text of this.list) {
      const space = /^\s|\s$/.test(text) ? ' xml:space="preserve"' : '';
      parts.push(`<si><t${space}>${escapeText(text)}</t></si>`);
    }
    parts.push('</sst>');
    return parts.join('');
  }
}

/** A1-style column letters: 0 → A, 25 → Z, 26 → AA. */
export function columnLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function styleFor(type: ColumnType): number {
  switch (type) {
    case 'date':
      return STYLE_DATE;
    case 'datetime':
      return STYLE_DATETIME;
    case 'decimal2':
      return STYLE_DECIMAL2;
    // Integers use General: a "0" format would silently round a stray 1.5 to 2.
    default:
      return STYLE_DEFAULT;
  }
}

function sheetXml(sheet: SheetData, selected: boolean, strings: SharedStrings, opts: Required<Omit<XlsxOptions, 'created'>>): string {
  const columnCount = sheet.columns.length;
  const rowCount = sheet.rows.length + (columnCount > 0 ? 1 : 0);
  const lastRef = columnCount > 0 ? `${columnLetter(columnCount - 1)}${Math.max(rowCount, 1)}` : 'A1';
  const styles = sheet.columns.map((c) => styleFor(c.type));
  const parts: string[] = [`${XML_HEAD}<worksheet xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">`];

  parts.push(`<dimension ref="${columnCount > 0 ? `A1:${lastRef}` : 'A1'}"/>`);
  parts.push(`<sheetViews><sheetView workbookViewId="0"${selected ? ' tabSelected="1"' : ''}>`);
  if (opts.freezeHeader && columnCount > 0) {
    parts.push('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>');
  }
  parts.push('</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>');

  if (opts.autoFitColumns && columnCount > 0) {
    parts.push('<cols>');
    widths(sheet).forEach((width, i) => {
      parts.push(`<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`);
    });
    parts.push('</cols>');
  }

  parts.push('<sheetData>');
  if (columnCount > 0) {
    parts.push('<row r="1">');
    sheet.columns.forEach((column, c) => {
      const style = opts.boldHeader ? ` s="${STYLE_HEADER}"` : '';
      parts.push(`<c r="${columnLetter(c)}1" t="s"${style}><v>${strings.add(cleanText(column.header))}</v></c>`);
    });
    parts.push('</row>');
  }
  const letters = sheet.columns.map((_, c) => columnLetter(c));
  sheet.rows.forEach((row, r) => {
    const rowNumber = r + 2;
    parts.push(`<row r="${rowNumber}">`);
    for (let c = 0; c < columnCount; c++) {
      const cell = row[c];
      if (cell === null || cell === undefined) continue;
      parts.push(cellXml(`${letters[c]}${rowNumber}`, cell, styles[c] as number, strings));
    }
    parts.push('</row>');
  });
  parts.push('</sheetData>');

  if (opts.autoFilter && columnCount > 0) parts.push(`<autoFilter ref="A1:${lastRef}"/>`);
  parts.push('</worksheet>');
  return parts.join('');
}

function cellXml(ref: string, cell: Exclude<Cell, null>, style: number, strings: SharedStrings): string {
  if (typeof cell === 'string') {
    return `<c r="${ref}" t="s"><v>${strings.add(cleanText(cell))}</v></c>`;
  }
  if (typeof cell === 'number') {
    // Excel keeps 15 significant digits; longer integers (ids, card numbers) would be rounded.
    if (!Number.isFinite(cell) || (Number.isInteger(cell) && Math.abs(cell) >= 1e15)) {
      return `<c r="${ref}" t="s"><v>${strings.add(String(cell))}</v></c>`;
    }
    const s = style === STYLE_DECIMAL2 || style === STYLE_INTEGER ? ` s="${style}"` : '';
    return `<c r="${ref}"${s}><v>${cell}</v></c>`;
  }
  if (typeof cell === 'boolean') {
    return `<c r="${ref}" t="b"><v>${cell ? 1 : 0}</v></c>`;
  }
  const dateStyle = style === STYLE_DATE ? STYLE_DATE : STYLE_DATETIME;
  return `<c r="${ref}" s="${dateStyle}"><v>${cell.serial}</v></c>`;
}

const AUTOFIT_EDGE_ROWS = 500;
const AUTOFIT_SPREAD_ROWS = 1000;

/** Rows to measure: the first and last 500, plus 1,000 spread evenly in between. */
function sampleRows(count: number): number[] {
  if (count <= AUTOFIT_EDGE_ROWS * 2 + AUTOFIT_SPREAD_ROWS) return Array.from({ length: count }, (_, i) => i);
  const rows = new Set<number>();
  for (let i = 0; i < AUTOFIT_EDGE_ROWS; i++) {
    rows.add(i);
    rows.add(count - 1 - i);
  }
  const step = count / AUTOFIT_SPREAD_ROWS;
  for (let i = 0; i < AUTOFIT_SPREAD_ROWS; i++) rows.add(Math.floor(i * step));
  return [...rows];
}

function widths(sheet: SheetData): number[] {
  const sample = sampleRows(sheet.rows.length);
  return sheet.columns.map((column, c) => {
    let longest = column.header.length + 2;
    if (column.type === 'date') longest = Math.max(longest, 12);
    if (column.type === 'datetime') longest = Math.max(longest, 20);
    for (const r of sample) {
      const cell = sheet.rows[r]?.[c];
      if (cell === null || cell === undefined || typeof cell === 'object') continue;
      const length = typeof cell === 'string' ? cell.length : typeof cell === 'number' ? String(cell).length : 5;
      if (length > longest) longest = length;
    }
    return Math.min(Math.max(longest + 1, 6), 60);
  });
}

/** Removes characters XML 1.0 forbids (Excel refuses files containing them). */
// eslint-disable-next-line no-control-regex
const INVALID_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

function cleanText(text: string): string {
  // Excel decodes "_x0041_" as an escaped character; protect literal ones.
  return text.replace(INVALID_XML, '').replace(/_(x[0-9A-Fa-f]{4}_)/g, '_x005F_$1');
}

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(text: string): string {
  return escapeText(text).replace(/"/g, '&quot;');
}

function quoteSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function workbookXml(sheets: SheetData[], opts: Required<Omit<XlsxOptions, 'created'>>): string {
  const parts: string[] = [`${XML_HEAD}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">`];
  parts.push('<bookViews><workbookView activeTab="0"/></bookViews><sheets>');
  sheets.forEach((sheet, i) => {
    parts.push(`<sheet name="${escapeAttr(cleanText(sheet.name))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`);
  });
  parts.push('</sheets>');
  if (opts.autoFilter) {
    const names = sheets
      .map((sheet, i) => {
        if (sheet.columns.length === 0) return '';
        const last = `$${columnLetter(sheet.columns.length - 1)}$${sheet.rows.length + 1}`;
        return `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${escapeText(quoteSheetName(sheet.name))}!$A$1:${last}</definedName>`;
      })
      .join('');
    if (names) parts.push(`<definedNames>${names}</definedNames>`);
  }
  parts.push('</workbook>');
  return parts.join('');
}

function workbookRels(sheetCount: number): string {
  const parts: string[] = [`${XML_HEAD}<Relationships xmlns="${NS_PKG_REL}">`];
  for (let i = 1; i <= sheetCount; i++) {
    parts.push(
      `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`,
    );
  }
  parts.push(
    `<Relationship Id="rId${sheetCount + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
    `<Relationship Id="rId${sheetCount + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>`,
    '</Relationships>',
  );
  return parts.join('');
}

function contentTypes(sheetCount: number): string {
  const parts: string[] = [
    `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`,
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
  ];
  for (let i = 1; i <= sheetCount; i++) {
    parts.push(
      `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    );
  }
  parts.push(
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>',
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>',
    '</Types>',
  );
  return parts.join('');
}

function coreXml(created: Date): string {
  const stamp = created.toISOString().replace(/\.\d{3}Z$/, 'Z');
  return (
    `${XML_HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:creator>JsonExcel</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified></cp:coreProperties>`
  );
}

const STYLES_XML =
  `${XML_HEAD}<styleSheet xmlns="${NS_MAIN}">` +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/><numFmt numFmtId="165" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts>' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="6">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';
