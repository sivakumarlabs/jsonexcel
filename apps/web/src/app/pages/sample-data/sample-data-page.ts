import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, plural, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { SAMPLE_DATA_GUIDE, SAMPLE_SCHEMA } from './sample-data-content';

const MAX = 10_000;

/** "/json-sample-data" (mockup 10 layout). */
@Component({
  selector: 'app-sample-data-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './sample-data-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class SampleDataPage extends TransformPage {
  protected readonly inputKind = 'json-schema' as const;
  protected readonly sample = SAMPLE_SCHEMA;
  protected readonly outputName = 'Sample data';
  protected readonly outputSuffix = '-sample.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = SAMPLE_DATA_GUIDE;
  protected readonly max = MAX;

  protected readonly mode = signal<'auto' | 'schema' | 'template'>('auto');
  protected readonly count = signal(10);
  protected readonly seed = signal(1);
  protected readonly indent = signal<IndentChoice>('2');
  protected readonly used = signal<'schema' | 'template' | null>(null);

  protected watch(): void {
    this.mode();
    this.count();
    this.seed();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('sample-data', {
      text,
      options: { mode: this.mode(), count: this.count(), seed: this.seed() },
      indent: indentValue(this.indent()),
    });
    if (!current()) return;
    if ('errors' in r) return this.show(r);
    if (!r.ok) {
      this.output.set('');
      this.errors.set([]);
      this.notes.set([]);
      this.message.set(r.message);
      return;
    }
    this.show(r);
    this.message.set(null);
    this.used.set(r.mode);
  }

  protected setCount(raw: string): void {
    const n = Math.floor(Number(raw));
    if (Number.isFinite(n)) this.count.set(Math.max(1, Math.min(n, MAX)));
  }

  protected newSeed(): void {
    this.seed.set(Math.floor(Math.random() * 1_000_000) + 1);
  }

  protected setSeed(raw: string): void {
    const n = Math.floor(Number(raw));
    if (Number.isFinite(n) && n > 0) this.seed.set(n);
  }

  protected summary(): string {
    if (!this.ready()) return '';
    return `${plural(this.count(), 'record')} from ${this.used() === 'schema' ? 'the schema' : 'the example'}`;
  }
}
