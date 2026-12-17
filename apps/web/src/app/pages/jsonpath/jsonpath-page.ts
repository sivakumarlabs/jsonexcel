import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { ProblemsList } from '../../shared/problems-list';
import { InputPane } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, plural, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSONPATH_EXAMPLES, JSONPATH_GUIDE, JSONPATH_SAMPLE } from './jsonpath-content';

/** "/jsonpath" (mockup 10 layout, with the query above the result). */
@Component({
  selector: 'app-jsonpath-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, JsonEditor, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './jsonpath-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './jsonpath-page.css'],
})
export class JsonPathPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSONPATH_SAMPLE;
  protected readonly outputName = 'Result';
  protected readonly outputSuffix = '-query.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = JSONPATH_GUIDE;
  protected readonly examples = JSONPATH_EXAMPLES;

  protected readonly query = signal(JSONPATH_EXAMPLES[2]!);
  protected readonly shown = signal<'values' | 'paths'>('values');
  protected readonly indent = signal<IndentChoice>('2');
  protected readonly queryError = signal<{ message: string; offset: number } | null>(null);
  protected readonly count = signal(0);
  protected readonly truncated = signal(false);

  protected watch(): void {
    this.query();
    this.shown();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('jsonpath', { text, query: this.query(), output: this.shown(), indent: indentValue(this.indent()) });
    if (!current()) return;
    if (r.ok) {
      this.queryError.set(null);
      this.show(r);
      this.count.set(r.count);
      this.truncated.set(r.truncated);
    } else if (r.side === 'query') {
      this.queryError.set({ message: r.message, offset: r.offset });
      this.errors.set([]);
    } else {
      this.queryError.set(null);
      this.show(r);
    }
  }

  protected summary(): string {
    if (this.queryError() || this.errors().length) return '';
    return this.truncated() ? `First ${plural(this.count(), 'match', 'matches')}` : plural(this.count(), 'match', 'matches');
  }
}
