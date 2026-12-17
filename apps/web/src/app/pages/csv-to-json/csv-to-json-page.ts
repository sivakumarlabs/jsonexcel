import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { CsvDelimiter } from '@jsonexcel/engine';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, plural, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { CSV_SAMPLE, CSV_TO_JSON_GUIDE } from './csv-to-json-content';

type DelimiterChoice = 'auto' | 'comma' | 'semicolon' | 'tab' | 'pipe';
const DELIMITERS: Record<Exclude<DelimiterChoice, 'auto'>, CsvDelimiter> = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' };
const NAMES: Record<string, string> = { ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' };

/** "/csv-to-json" (mockup 10 layout). */
@Component({
  selector: 'app-csv-to-json-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './csv-to-json-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class CsvToJsonPage extends TransformPage {
  protected readonly inputKind = 'csv' as const;
  protected readonly sample = CSV_SAMPLE;
  protected readonly outputName = 'JSON';
  protected readonly outputSuffix = '.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = CSV_TO_JSON_GUIDE;

  protected readonly delimiter = signal<DelimiterChoice>('auto');
  protected readonly header = signal<'auto' | 'yes' | 'no'>('auto');
  protected readonly types = signal(true);
  protected readonly trim = signal(false);
  protected readonly indent = signal<IndentChoice>('2');

  protected readonly summary = signal('');
  /** The delimiter "Detect" found, shown in the select. */
  protected readonly detected = signal<string | null>(null);

  protected watch(): void {
    this.delimiter();
    this.header();
    this.types();
    this.trim();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const d = this.delimiter();
    const h = this.header();
    const r = await this.engine.request('csv-to-json', {
      text,
      options: {
        delimiter: d === 'auto' ? 'auto' : DELIMITERS[d],
        header: h === 'auto' ? 'auto' : h === 'yes',
        inferTypes: this.types(),
        trim: this.trim(),
      },
      indent: indentValue(this.indent()),
    });
    if (!current()) return;
    this.show(r);
    if (r.ok) {
      const cols = r.header ? ` · ${plural(r.columns.length, 'column')}` : '';
      this.summary.set(`${plural(r.rows, 'row')}${cols}${r.header ? '' : ' · no header'}`);
      this.detected.set(NAMES[r.delimiter] ?? null);
    }
  }
}
