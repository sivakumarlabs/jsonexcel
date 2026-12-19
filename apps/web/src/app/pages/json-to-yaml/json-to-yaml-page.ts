import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, textStats } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_TO_YAML_GUIDE, JSON_TO_YAML_SAMPLE } from './json-to-yaml-content';

/** "/json-to-yaml" (mockup 10 layout). */
@Component({
  selector: 'app-json-to-yaml-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-to-yaml-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonToYamlPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSON_TO_YAML_SAMPLE;
  protected readonly outputName = 'YAML';
  protected readonly outputSuffix = '.yaml';
  protected readonly outputType = 'application/yaml';
  protected readonly guide = JSON_TO_YAML_GUIDE;
  protected readonly stats = textStats;

  protected readonly indent = signal<'2' | '4'>('2');
  protected readonly lists = signal<'indented' | 'aligned'>('indented');
  protected readonly quoteAll = signal(false);
  protected readonly blockText = signal(true);
  protected readonly documentStart = signal(false);

  protected watch(): void {
    this.indent();
    this.lists();
    this.quoteAll();
    this.blockText();
    this.documentStart();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('json-to-yaml', {
      text,
      options: {
        indent: this.indent() === '4' ? 4 : 2,
        indentLists: this.lists() === 'indented',
        quoteAll: this.quoteAll(),
        blockText: this.blockText(),
        documentStart: this.documentStart(),
      },
    });
    if (current()) this.show(r);
  }
}
