import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import type { QuickFix, SourceProblem, WorkbookData, XmlSyntaxError } from '@jsonexcel/engine';
import { DataGrid } from '../../shared/data-grid/data-grid';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits } from '../../shared/text-tools';
import { InputPane } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolPage, plural } from '../../shared/tool/tool-page';
import { XML_ORDERS } from '../../shared/tool/xml-samples';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XML_TO_EXCEL_GUIDE } from './xml-to-excel-content';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** "/xml-to-excel": XML in, a sheet preview out (mockup 10 layout). */
@Component({
  selector: 'app-xml-to-excel-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataGrid, InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './xml-to-excel-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './xml-to-excel-page.css'],
})
export class XmlToExcelPage extends ToolPage {
  protected readonly inputKind = 'xml' as const;
  protected readonly sample = XML_ORDERS;
  protected readonly guide = XML_TO_EXCEL_GUIDE;

  private readonly inputPane = viewChild(InputPane);

  protected readonly format = signal<'xlsx' | 'csv'>('xlsx');
  protected readonly types = signal(true);
  protected readonly stripPrefixes = signal(false);

  protected readonly preview = signal<WorkbookData | null>(null);
  protected readonly sheets = signal<{ name: string; rows: number }[]>([]);
  protected readonly errors = signal<XmlSyntaxError[]>([]);
  protected readonly notes = signal<string[]>([]);
  protected readonly errorLines = computed(() => this.errors().map((e) => e.line));
  protected readonly ready = computed(() => !!this.preview() && !this.errors().length);
  protected readonly saving = signal(false);

  protected readonly summary = computed(() => {
    const s = this.sheets();
    if (!s.length) return '';
    const rows = s.reduce((n, x) => n + x.rows, 0);
    return s.length === 1 ? plural(rows, 'row') : `${plural(s.length, 'sheet')}, ${plural(rows, 'row')}`;
  });

  protected watch(): void {
    this.types();
    this.stripPrefixes();
  }

  private options() {
    return { inferTypes: this.types(), stripPrefixes: this.stripPrefixes() };
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) {
      this.preview.set(null);
      this.sheets.set([]);
      this.errors.set([]);
      this.notes.set([]);
      return;
    }
    const r = await this.engine.request('xml-table', { text, options: { xml: this.options(), output: 'preview' } });
    if (!current()) return;
    if (r.ok) {
      this.preview.set(r.preview);
      this.sheets.set(r.sheets);
      this.errors.set([]);
      this.notes.set(r.notes);
    } else {
      this.preview.set(null);
      this.sheets.set([]);
      this.errors.set(r.errors);
      this.notes.set([]);
    }
  }

  protected locate(e: SourceProblem): void {
    this.inputPane()?.goTo(e.line, e.column);
  }

  protected applyFix(fix: QuickFix): void {
    this.input.set(applyTextEdits(this.input(), fix.edits));
  }

  protected async download(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      const format = this.format();
      const r = await this.engine.request('xml-table', {
        text: this.input(),
        options: { xml: this.options(), output: format, csv: { protectFormulas: true, bom: true } },
      });
      if (!r.ok || !r.file) {
        this.message.set('The file couldn’t be made. Fix the problems shown and try again.');
        return;
      }
      const f = r.file;
      if (f.kind === 'xlsx') this.save(f.bytes, '.xlsx', XLSX);
      else if (f.kind === 'csv') this.save(f.text, '.csv', 'text/csv');
      else this.save(f.bytes, '-csv.zip', 'application/zip');
      this.message.set(f.kind === 'zip' ? 'Downloaded a .zip with one CSV file per sheet.' : null);
    } catch (e) {
      this.message.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  /** Opens the same data, as JSON, in the full converter (column settings, presets…). */
  protected async customize(): Promise<void> {
    const r = await this.engine.request('xml-to-json', { text: this.input(), options: { ...this.options(), includeRoot: false } });
    if (r.ok) this.next('/', r.text);
  }
}
