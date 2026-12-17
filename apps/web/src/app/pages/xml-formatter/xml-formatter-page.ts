import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import type { SourceProblem } from '@jsonexcel/engine';
import { ACCEPT_XML, checkFile } from '../../shared/file-input';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { ProblemsList } from '../../shared/problems-list';
import { TransformPage, indentValue, textStats, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XML_FORMATTER_GUIDE, XML_FORMAT_SAMPLE } from './xml-formatter-content';

/** "/xml-formatter": the JSON Formatter's layout (mockup 08) for XML. */
@Component({
  selector: 'app-xml-formatter-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, JsonEditor, ProblemsList, ToolGuide],
  templateUrl: './xml-formatter-page.html',
  styleUrl: '../formatter/formatter-page.css',
})
export class XmlFormatterPage extends TransformPage {
  protected readonly inputKind = 'xml' as const;
  protected readonly sample = XML_FORMAT_SAMPLE;
  protected readonly outputName = 'XML';
  protected readonly outputType = 'application/xml';
  protected readonly guide = XML_FORMATTER_GUIDE;
  protected readonly accept = ACCEPT_XML;

  private readonly inputEditor = viewChild<JsonEditor>('inputEditor');

  protected readonly mode = signal<'pretty' | 'minify'>('pretty');
  protected readonly indent = signal<IndentChoice>('2');
  protected readonly removeComments = signal(false);
  protected readonly keepDeclaration = signal(true);

  protected readonly inputStats = computed(() => textStats(this.input()));
  protected readonly outputStats = computed(() => textStats(this.output()));

  protected get outputSuffix(): string {
    return this.mode() === 'minify' ? '.min.xml' : '.xml';
  }

  protected watch(): void {
    this.mode();
    this.indent();
    this.removeComments();
    this.keepDeclaration();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('xml-format', {
      text,
      options: {
        indent: indentValue(this.indent()),
        minify: this.mode() === 'minify',
        removeComments: this.removeComments(),
        keepDeclaration: this.keepDeclaration(),
      },
    });
    if (current()) this.show(r);
  }

  override locate(e: SourceProblem): void {
    this.inputEditor()?.goTo(e.line, e.column);
  }

  protected async onPick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.openFile(file);
  }

  protected onDragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    await this.openFile(file);
  }

  /** Hands on the formatted XML, or the input while it can't be formatted. */
  protected send(path: string): void {
    this.next(path, this.output() || this.input(), 'xml');
  }

  private async openFile(file: File): Promise<void> {
    const check = checkFile(file, 'xml');
    if (!check.ok) return this.onReject(check.message);
    this.onFile({ text: await file.text(), name: file.name, warning: check.warning ?? null });
  }
}
