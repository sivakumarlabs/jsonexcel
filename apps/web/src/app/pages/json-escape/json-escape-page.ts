import { ChangeDetectionStrategy, Component, Directive, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, textStats } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_ESCAPE_GUIDE, JSON_ESCAPE_SAMPLE, JSON_UNESCAPE_GUIDE, JSON_UNESCAPE_SAMPLE } from './json-escape-content';

/** What the escape and unescape pages share: one template, two directions. */
@Directive()
abstract class EscapeBase extends TransformPage {
  abstract readonly mode: 'escape' | 'unescape';
  protected readonly inputKind = 'json' as const;
  protected readonly outputSuffix = '.txt';
  protected readonly outputType = 'text/plain';
  protected readonly stats = textStats;

  protected readonly quotes = signal(false);
  protected readonly ascii = signal(false);
  /** Unescape only: the result is itself JSON, so offer the JSON tools. */
  protected readonly isJson = signal(false);

  protected watch(): void {
    this.quotes();
    this.ascii();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text) {
      this.isJson.set(false);
      return this.clear();
    }
    if (this.mode === 'escape') {
      const escaped = await this.engine.request('json-escape', { text, options: { quotes: this.quotes(), ascii: this.ascii() } });
      if (current()) this.show({ ok: true, text: escaped });
      return;
    }
    const r = await this.engine.request('json-unescape', { text });
    if (!current()) return;
    this.isJson.set(r.ok && r.isJson);
    this.show(r);
  }
}

/** "/json-escape" (mockup 10 layout). */
@Component({
  selector: 'app-json-escape-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-escape-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonEscapePage extends EscapeBase {
  readonly mode: EscapeBase['mode'] = 'escape';
  protected readonly sample = JSON_ESCAPE_SAMPLE;
  protected readonly outputName = 'Escaped text';
  protected readonly guide = JSON_ESCAPE_GUIDE;
}

/** "/json-unescape" (mockup 10 layout). */
@Component({
  selector: 'app-json-unescape-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-escape-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonUnescapePage extends EscapeBase {
  readonly mode: EscapeBase['mode'] = 'unescape';
  protected readonly sample = JSON_UNESCAPE_SAMPLE;
  protected readonly outputName = 'Unescaped text';
  protected readonly guide = JSON_UNESCAPE_GUIDE;
}
