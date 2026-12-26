import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { xmlAnchor, type XmlDiffChange, type XmlSyntaxError } from '@jsonexcel/engine';
import { CompareView } from '../../shared/compare-view/compare-view';
import { ComparePage, type CompareResult } from '../../shared/compare-view/compare-page';
import { ProblemsList } from '../../shared/problems-list';
import { InputPane } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { XML_COMPARE_GUIDE, XML_COMPARE_LEFT, XML_COMPARE_RIGHT } from './xml-compare-content';

/** "/xml-compare": JSON Compare's layout for XML, with changes listed by XPath. */
@Component({
  selector: 'app-xml-compare-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CompareView, InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './xml-compare-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', '../json-compare/json-compare-page.css'],
})
export class XmlComparePage extends ComparePage<XmlDiffChange, XmlSyntaxError> {
  protected readonly inputKind = 'xml' as const;
  protected readonly sample = XML_COMPARE_LEFT;
  protected readonly rightSample = XML_COMPARE_RIGHT;
  protected readonly guide = XML_COMPARE_GUIDE;

  protected readonly elements = signal<'auto' | 'index'>('auto');
  protected readonly ignoreWhitespace = signal(true);
  protected readonly ignoreComments = signal(true);
  protected readonly ignoreCase = signal(false);

  protected options() {
    return { elements: this.elements(), ignoreWhitespace: this.ignoreWhitespace(), ignoreComments: this.ignoreComments(), ignoreCase: this.ignoreCase() };
  }

  protected request(left: string, right: string): Promise<CompareResult<XmlDiffChange, XmlSyntaxError>> {
    return this.engine.request('xml-diff', { left, right, options: { ...this.options(), aligned: true } });
  }

  protected anchor(c: XmlDiffChange): string {
    return xmlAnchor(c);
  }

  protected readonly matchedBy = () => this.matchedList((path, key) => `${path} by @${key}`);

  private report(): string {
    return JSON.stringify(
      {
        equal: this.total() === 0,
        counts: this.counts(),
        changes: this.changes().map(({ kind, target, xpath, before, after }) => ({
          kind,
          target,
          xpath,
          ...(before !== undefined ? { before } : {}),
          ...(after !== undefined ? { after } : {}),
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
    this.save(this.report(), '-compare.json', 'application/json', 'xml');
  }
}
