import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, textStats } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_TO_TYPESCRIPT_GUIDE, JSON_TO_TYPESCRIPT_SAMPLE } from './json-to-typescript-content';

/** "/json-to-typescript" (mockup 10 layout). */
@Component({
  selector: 'app-json-to-typescript-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-to-typescript-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonToTypeScriptPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSON_TO_TYPESCRIPT_SAMPLE;
  protected readonly outputName = 'TypeScript';
  protected readonly outputSuffix = '.ts';
  protected readonly outputType = 'text/plain';
  protected readonly guide = JSON_TO_TYPESCRIPT_GUIDE;
  protected readonly stats = textStats;

  protected readonly rootName = signal('Root');
  protected readonly declaration = signal<'interface' | 'type'>('interface');
  protected readonly indent = signal<'2' | '4'>('2');
  protected readonly exportTypes = signal(true);
  protected readonly readonlyProps = signal(false);

  protected watch(): void {
    this.rootName();
    this.declaration();
    this.indent();
    this.exportTypes();
    this.readonlyProps();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('json-to-typescript', {
      text,
      options: {
        rootName: this.rootName(),
        declaration: this.declaration(),
        indent: this.indent() === '4' ? 4 : 2,
        exportTypes: this.exportTypes(),
        readonly: this.readonlyProps(),
      },
    });
    if (current()) this.show(r);
  }
}
