import { ChangeDetectionStrategy, Component, Directive, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, textStats, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSONL_TO_JSON_GUIDE, JSONL_TO_JSON_SAMPLE, JSON_TO_JSONL_GUIDE, JSON_TO_JSONL_SAMPLE } from './json-lines-content';

/** What the two JSON Lines pages share: one template, two directions. */
@Directive()
abstract class JsonLinesBase extends TransformPage {
  abstract readonly mode: 'to-json' | 'to-jsonl';
  protected readonly inputKind = 'json' as const;
  protected readonly stats = textStats;

  protected readonly indent = signal<IndentChoice>('2');
  protected readonly skipInvalid = signal(false);
  protected readonly sortKeys = signal(false);

  protected watch(): void {
    this.indent();
    this.skipInvalid();
    this.sortKeys();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r =
      this.mode === 'to-json'
        ? await this.engine.request('jsonl-to-json', { text, options: { indent: indentValue(this.indent()), skipInvalid: this.skipInvalid() } })
        : await this.engine.request('json-to-jsonl', { text, options: { sortKeys: this.sortKeys() } });
    if (current()) this.show(r);
  }
}

/** "/jsonl-to-json" (mockup 10 layout). */
@Component({
  selector: 'app-jsonl-to-json-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-lines-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonlToJsonPage extends JsonLinesBase {
  readonly mode: JsonLinesBase['mode'] = 'to-json';
  protected readonly sample = JSONL_TO_JSON_SAMPLE;
  protected readonly outputName = 'JSON';
  protected readonly outputSuffix = '.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = JSONL_TO_JSON_GUIDE;
}

/** "/json-to-jsonl" (mockup 10 layout). */
@Component({
  selector: 'app-json-to-jsonl-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-lines-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonToJsonlPage extends JsonLinesBase {
  readonly mode: JsonLinesBase['mode'] = 'to-jsonl';
  protected readonly sample = JSON_TO_JSONL_SAMPLE;
  protected readonly outputName = 'JSON Lines';
  protected readonly outputSuffix = '.jsonl';
  protected readonly outputType = 'application/x-ndjson';
  protected readonly guide = JSON_TO_JSONL_GUIDE;
}
