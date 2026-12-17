import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, plural, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { FLATTEN_GUIDE, FLATTEN_SAMPLE } from './flatten-json-content';

/** "/flatten-json" (mockup 10 layout): flatten and unflatten. */
@Component({
  selector: 'app-flatten-json-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './flatten-json-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class FlattenJsonPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = FLATTEN_SAMPLE;
  protected readonly outputName = 'JSON';
  protected get outputSuffix(): string {
    return this.direction() === 'flatten' ? '-flat.json' : '-nested.json';
  }
  protected readonly outputType = 'application/json';
  protected readonly guide = FLATTEN_GUIDE;

  protected readonly direction = signal<'flatten' | 'unflatten'>('flatten');
  protected readonly separator = signal('.');
  protected readonly arrays = signal<'index' | 'bracket' | 'keep'>('index');
  protected readonly indent = signal<IndentChoice>('2');
  protected readonly summary = signal('');

  protected watch(): void {
    this.direction();
    this.separator();
    this.arrays();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const direction = this.direction();
    const r = await this.engine.request('flatten', {
      text,
      direction,
      options: { separator: this.separator(), arrays: this.arrays() },
      indent: indentValue(this.indent()),
    });
    if (!current()) return;
    this.show(r);
    if (!r.ok) return;
    if (r.conflicts.length) {
      this.notes.set([...r.notes, `Kept as written because they clash with another key: ${r.conflicts.slice(0, 5).join(', ')}${r.conflicts.length > 5 ? ', …' : ''}.`]);
    }
    this.summary.set(direction === 'flatten' ? plural(r.keys, 'key') : 'Nested again');
  }

  /** Unflatten takes the current output as its input, and the other way round. */
  protected flip(to: 'flatten' | 'unflatten'): void {
    if (to === this.direction()) return;
    if (this.ready()) this.input.set(this.output());
    this.direction.set(to);
  }
}
