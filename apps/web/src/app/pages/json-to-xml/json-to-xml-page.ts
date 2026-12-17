import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, textStats, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_TO_XML_GUIDE, JSON_TO_XML_SAMPLE } from './json-to-xml-content';

/** An XML name: what the root and item options accept. */
const NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/** "/json-to-xml" (mockup 10 layout). */
@Component({
  selector: 'app-json-to-xml-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-to-xml-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonToXmlPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSON_TO_XML_SAMPLE;
  protected readonly outputName = 'XML';
  protected readonly outputSuffix = '.xml';
  protected readonly outputType = 'application/xml';
  protected readonly guide = JSON_TO_XML_GUIDE;
  protected readonly stats = textStats;

  protected readonly rootName = signal('root');
  protected readonly itemName = signal('item');
  protected readonly prefix = signal('@');
  protected readonly declaration = signal(true);
  protected readonly indent = signal<IndentChoice | 'minify'>('2');

  protected watch(): void {
    this.rootName();
    this.itemName();
    this.prefix();
    this.declaration();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const indent = this.indent();
    const r = await this.engine.request('json-to-xml', {
      text,
      options: {
        rootName: this.rootName(),
        itemName: this.itemName(),
        attributePrefix: this.prefix(),
        declaration: this.declaration(),
        minify: indent === 'minify',
        indent: indent === 'minify' ? 0 : indentValue(indent),
      },
    });
    if (current()) this.show(r);
  }

  /** Accepts a name only if it is a valid XML name; otherwise keeps the last one. */
  protected setName(which: 'root' | 'item', raw: string, el: HTMLInputElement): void {
    const name = raw.trim();
    if (!NAME.test(name)) {
      el.value = which === 'root' ? this.rootName() : this.itemName();
      this.message.set('Element names start with a letter or _ and use only letters, digits, _, - and dots.');
      return;
    }
    this.message.set(null);
    (which === 'root' ? this.rootName : this.itemName).set(name);
  }
}
