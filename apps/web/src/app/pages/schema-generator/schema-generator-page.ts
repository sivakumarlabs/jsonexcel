import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { SCHEMA_GENERATOR_GUIDE, SCHEMA_SAMPLE } from './schema-generator-content';

/** "/json-schema-generator" (mockup 10 layout). */
@Component({
  selector: 'app-schema-generator-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './schema-generator-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class SchemaGeneratorPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = SCHEMA_SAMPLE;
  protected readonly outputName = 'Schema';
  protected readonly outputSuffix = '.schema.json';
  protected readonly outputType = 'application/schema+json';
  protected readonly guide = SCHEMA_GENERATOR_GUIDE;

  protected readonly draft = signal<'2020-12' | '2019-09' | '07'>('2020-12');
  protected readonly required = signal(true);
  protected readonly formats = signal(true);
  protected readonly enums = signal(false);
  protected readonly strict = signal(false);
  protected readonly examples = signal(false);
  protected readonly indent = signal<IndentChoice>('2');

  protected watch(): void {
    this.draft();
    this.required();
    this.formats();
    this.enums();
    this.strict();
    this.examples();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('schema-generate', {
      text,
      options: {
        draft: this.draft(),
        required: this.required() ? 'present' : 'none',
        formats: this.formats(),
        enums: this.enums(),
        additionalProperties: this.strict(),
        examples: this.examples(),
      },
      indent: indentValue(this.indent()),
    });
    if (current()) this.show(r);
  }
}
