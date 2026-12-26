import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import type { SourceProblem } from '@jsonexcel/engine';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, textStats, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_REPAIR_GUIDE, JSON_REPAIR_SAMPLE } from './json-repair-content';

/** "/json-repair" (mockup 10 layout): the repaired JSON, and what was wrong with the input. */
@Component({
  selector: 'app-json-repair-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-repair-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './json-repair-page.css'],
})
export class JsonRepairPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSON_REPAIR_SAMPLE;
  protected readonly outputName = 'Repaired JSON';
  protected readonly outputSuffix = '.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = JSON_REPAIR_GUIDE;
  protected readonly stats = textStats;

  protected readonly format = signal(true);
  protected readonly indent = signal<IndentChoice>('2');
  /** What the validator found in the input; shown below the tool and marked in the editor. */
  protected readonly found = signal<readonly SourceProblem[]>([]);
  protected readonly foundLines = computed(() => this.found().map((p) => p.line));

  protected watch(): void {
    this.format();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) {
      this.found.set([]);
      return this.clear();
    }
    const r = await this.engine.request('json-repair', { text, options: { format: this.format(), indent: indentValue(this.indent()) } });
    if (!current()) return;
    this.found.set(r.problems);
    if (r.ok) {
      this.show({ ok: true, text: r.text, notes: r.notes });
    } else {
      this.clear();
      this.message.set(r.message);
    }
  }

  protected goToProblem(p: SourceProblem): void {
    this.locate(p);
  }
}
