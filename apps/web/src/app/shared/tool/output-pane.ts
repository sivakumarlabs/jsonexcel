import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { QuickFix, SourceProblem } from '@jsonexcel/engine';
import { type EditorSyntax, JsonEditor } from '../json-editor/json-editor';
import { ProblemsList } from '../problems-list';

let nextId = 0;

/**
 * The output side of a tool (mockup 10): a heading with options, then either
 * the problems in the input or the result in a read-only editor (text only,
 * never rendered as HTML).
 */
@Component({
  selector: 'app-output-pane',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonEditor, ProblemsList],
  host: { class: 'pane out', role: 'region', '[attr.aria-labelledby]': 'headId' },
  template: `
    <div class="pane-head">
      <h2 [id]="headId">{{ heading() }}</h2>
      <span class="tools"><ng-content select="[head]" /></span>
    </div>
    <div class="pane-body">
      @if (errors().length) {
        <app-problems-list
          [errors]="errors()"
          [repairable]="repairable()"
          (locate)="locate.emit($event)"
          (applyFix)="applyFix.emit($event)"
          (repair)="repair.emit()"
        />
      } @else if (empty() && !value()) {
        <p class="empty">{{ empty() }}</p>
      } @else {
        <app-json-editor [value]="value()" [locked]="true" [label]="label()" [syntax]="syntax()" />
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
    }
    .pane-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 44px;
      padding: 6px 16px;
      border-bottom: 1px solid var(--bd);
      font-size: 13px;
    }
    .pane-head h2 {
      flex: none;
      margin: 0;
      font-size: 13px;
      font-weight: 600;
    }
    .tools {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px 16px;
      min-width: 0;
    }
    .pane-body {
      flex: 1;
      min-height: 0;
      overflow: auto;
    }
    .empty {
      margin: 0;
      padding: 24px 16px;
      color: var(--tx2);
      font-size: 14px;
    }
  `,
})
export class OutputPane {
  readonly heading = input.required<string>();
  readonly value = input('');
  readonly label = input.required<string>();
  readonly errors = input<readonly SourceProblem[]>([]);
  readonly repairable = input(true);
  /** Colouring for the result; `auto` colours JSON and XML. */
  readonly syntax = input<EditorSyntax>('auto');
  /** Shown instead of an empty editor, e.g. "No matches". */
  readonly empty = input('');

  readonly locate = output<SourceProblem>();
  readonly applyFix = output<QuickFix>();
  readonly repair = output<void>();

  protected readonly headId = `out-${++nextId}`;
}
