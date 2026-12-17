import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, textStats, type IndentChoice } from '../../shared/tool/tool-page';
import { XML_ORDERS } from '../../shared/tool/xml-samples';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XML_TO_JSON_GUIDE } from './xml-to-json-content';

/** "/xml-to-json" (mockup 10 layout). */
@Component({
  selector: 'app-xml-to-json-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './xml-to-json-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class XmlToJsonPage extends TransformPage {
  protected readonly inputKind = 'xml' as const;
  protected readonly sample = XML_ORDERS;
  protected readonly outputName = 'JSON';
  protected readonly outputSuffix = '.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = XML_TO_JSON_GUIDE;
  protected readonly stats = textStats;

  protected readonly prefix = signal('@');
  protected readonly arrays = signal<'auto' | 'always'>('auto');
  protected readonly types = signal(true);
  protected readonly stripPrefixes = signal(false);
  protected readonly dropXmlns = signal(true);
  protected readonly includeRoot = signal(true);
  protected readonly indent = signal<IndentChoice>('2');

  protected watch(): void {
    this.prefix();
    this.arrays();
    this.types();
    this.stripPrefixes();
    this.dropXmlns();
    this.includeRoot();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('xml-to-json', {
      text,
      options: {
        attributePrefix: this.prefix(),
        arrays: this.arrays(),
        inferTypes: this.types(),
        stripPrefixes: this.stripPrefixes(),
        dropNamespaceDeclarations: this.dropXmlns(),
        includeRoot: this.includeRoot(),
      },
      indent: indentValue(this.indent()),
    });
    if (current()) this.show(r);
  }
}
