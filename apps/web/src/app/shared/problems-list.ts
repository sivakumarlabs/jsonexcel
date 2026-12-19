import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { track } from '../core/analytics/events';
import type { QuickFix, SourceProblem } from '@jsonexcel/engine';
import { Icon } from './icon';

/** Problems (JSON, XML, CSV or schema) with line, column, a plain-English explanation and a fix. */
@Component({
  selector: 'app-problems-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="head">
      <h3><app-icon name="alert" [size]="16" [stroke]="2" class="err" /> {{ errors().length }} {{ errors().length === 1 ? 'problem' : 'problems' }} found</h3>
      @if (repairable()) {
        <button type="button" class="btn btn-sm" (click)="repair.emit()">Try automatic repair</button>
      }
    </div>
    <ol class="list">
      @for (e of errors(); track e.offset + ':' + e.code) {
        <li>
          <button type="button" class="where mono" (click)="locate.emit(e)" [attr.aria-label]="'Go to line ' + e.line + ', column ' + e.column">
            Ln {{ e.line }}, Col {{ e.column }}
          </button>
          <div class="what">
            <p class="title">{{ e.title }}</p>
            <p class="why">{{ e.explanation }}</p>
            @if (e.fix; as fix) {
              <button type="button" class="btn btn-sm btn-ghost fix" (click)="applyFix.emit(fix)">{{ fix.label }}</button>
            }
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      overflow: auto;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      border-bottom: 1px solid var(--bd);
    }
    h3 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    .err {
      color: var(--err);
    }
    .list {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 110px 1fr;
      gap: 12px;
      padding: 14px 16px;
      border-bottom: 1px solid var(--bd);
      border-left: 3px solid var(--err);
    }
    .where {
      align-self: start;
      padding: 2px 6px;
      border: 1px solid var(--bd);
      border-radius: var(--r6);
      background: var(--bg2);
      color: var(--tx);
      font-size: 12px;
      cursor: pointer;
      text-align: left;
    }
    .where:hover {
      border-color: var(--ac);
    }
    .title {
      margin: 0;
      font-weight: 600;
      font-size: 14px;
    }
    .why {
      margin: 4px 0 0;
      color: var(--tx2);
      font-size: 13px;
    }
    .fix {
      margin-top: 8px;
      padding-left: 0;
    }
  `,
})
export class ProblemsList<T extends SourceProblem = SourceProblem> {
  readonly errors = input.required<readonly T[]>();
  /** Offer "Try automatic repair" (JSON only). */
  readonly repairable = input(true);
  readonly locate = output<T>();
  readonly applyFix = output<QuickFix>();
  readonly repair = output<void>();

  constructor() {
    // Counted: only the general kind of each problem, from its fixed code (see core/analytics).
    effect(() => {
      const errors = this.errors();
      if (errors.length) track({ kind: 'problem', codes: errors.map((e) => e.code) });
    });
  }
}
