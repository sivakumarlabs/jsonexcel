import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { diffAnchor, type DiffChange, type JsonSyntaxError } from '@jsonexcel/engine';
import { CompareView } from '../../shared/compare-view/compare-view';
import { ComparePage, type CompareResult } from '../../shared/compare-view/compare-page';
import { ProblemsList } from '../../shared/problems-list';
import { InputPane } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { DIFF_LEFT, DIFF_RIGHT, JSON_COMPARE_GUIDE } from './json-compare-content';

/** "/json-compare": two editors, then both documents side by side with the differences highlighted (mockup 10 layout). */
@Component({
  selector: 'app-json-compare-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CompareView, InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './json-compare-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './json-compare-page.css'],
})
export class JsonComparePage extends ComparePage<DiffChange, JsonSyntaxError> {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = DIFF_LEFT;
  protected readonly rightSample = DIFF_RIGHT;
  protected readonly guide = JSON_COMPARE_GUIDE;

  protected readonly arrays = signal<'auto' | 'index'>('auto');
  protected readonly ignoreCase = signal(false);

  protected options() {
    return { arrays: this.arrays(), ignoreCase: this.ignoreCase() };
  }

  protected request(left: string, right: string): Promise<CompareResult<DiffChange, JsonSyntaxError>> {
    return this.engine.request('json-diff', { left, right, options: { ...this.options(), aligned: true } });
  }

  protected anchor(c: DiffChange): string {
    return diffAnchor(c.kind, c.jsonPath);
  }

  protected readonly matchedBy = () => this.matchedList((path, key) => `${path} by “${key}”`);

  protected async repair(): Promise<void> {
    const left = this.errors()?.side === 'left';
    const r = await this.engine.request('repair', { text: left ? this.input() : this.right() });
    if (!r.ok) this.message.set(`Automatic repair couldn't fix this: ${r.message}`);
    else if (left) this.input.set(r.text);
    else this.right.set(r.text);
  }

  private report(): string {
    return JSON.stringify(
      {
        equal: this.total() === 0,
        counts: this.counts(),
        changes: this.changes().map(({ kind, jsonPath, before, after }) => ({
          kind,
          path: jsonPath,
          ...(before !== undefined ? { before: previewValue(before) } : {}),
          ...(after !== undefined ? { after: previewValue(after) } : {}),
        })),
      },
      null,
      2,
    );
  }

  protected copyReport(): void {
    void this.copy(this.report(), 'Report');
  }

  protected download(): void {
    this.save(this.report(), '-compare.json', 'application/json', 'json');
  }
}

/** A change's value from its preview text; long values were shortened with "…" and stay text. */
function previewValue(preview: string): unknown {
  return preview.endsWith('…') ? preview : JSON.parse(preview);
}
