import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { formatBytes, utf8Length } from '../../shared/file-input';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_MINIFY_GUIDE, JSON_MINIFY_SAMPLE } from './json-minify-content';

/** "/json-minify" (mockup 10 layout). */
@Component({
  selector: 'app-json-minify-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-minify-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonMinifyPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSON_MINIFY_SAMPLE;
  protected readonly outputName = 'Minified JSON';
  protected readonly outputSuffix = '.min.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = JSON_MINIFY_GUIDE;

  protected readonly sortKeys = signal(false);

  /** "38.2 KB → 21.0 KB · 45% smaller" */
  protected readonly saving = computed(() => {
    const out = this.output();
    if (!out) return '';
    const before = utf8Length(this.input());
    const after = utf8Length(out);
    const pct = before > 0 ? Math.round((1 - after / before) * 100) : 0;
    return `${formatBytes(before)} → ${formatBytes(after)} · ${pct > 0 ? `${pct}% smaller` : 'already minified'}`;
  });

  protected watch(): void {
    this.sortKeys();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('minify', { text, sortKeys: this.sortKeys() });
    if (current()) this.show(r);
  }
}
