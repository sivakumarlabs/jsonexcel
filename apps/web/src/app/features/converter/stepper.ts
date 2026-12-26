import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type ConverterStep } from './converter-nav';

const LABELS = ['Add JSON', 'Preview and configure', 'Download'] as const;
/** The converter screen each step opens when it is a link. */
const TARGETS: readonly ConverterStep[] = ['start', 'edit', 'done'];

/** The three-step indicator from mockups 02 and 05. With [links], finished steps go back to their screen. */
@Component({
  selector: 'app-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <ol class="steps" aria-label="Progress">
      @for (label of labels; track label; let i = $index) {
        <li [class.current]="i + 1 === current()" [class.done]="i + 1 < current()" [attr.aria-current]="i + 1 === current() ? 'step' : null">
          @if (links() && i + 1 < current()) {
            <a routerLink="/" [queryParams]="{ app: targets[i] }">
              <span class="n" aria-hidden="true">✓</span>
              {{ label }}
              <span class="visually-hidden">(done, go back)</span>
            </a>
          } @else {
            <span class="n" aria-hidden="true">{{ i + 1 < current() ? '✓' : i + 1 }}</span>
            {{ label }}
            @if (i + 1 < current()) {
              <span class="visually-hidden">(done)</span>
            }
          }
        </li>
      }
    </ol>
  `,
  styles: `
    .steps {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 15px;
      color: var(--tx2);
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 7px 14px;
      border-radius: 999px;
    }
    .n {
      font-size: 13px;
      font-weight: 600;
    }
    .current {
      background: var(--acbg);
      color: var(--ac);
      font-weight: 600;
    }
    .done .n {
      color: var(--ac);
    }
    a {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: -7px -14px;
      padding: 7px 14px;
      border-radius: 999px;
      color: inherit;
      text-decoration: none;
    }
    a:hover {
      color: var(--tx);
      background: var(--bg2);
      text-decoration: underline;
    }
    @media (max-width: 767.98px) {
      .steps {
        font-size: 13px;
      }
      li {
        padding: 5px 10px;
      }
      a {
        margin: -5px -10px;
        padding: 5px 10px;
      }
    }
  `,
})
export class Stepper {
  readonly current = input.required<1 | 2 | 3>();
  /** Make finished steps links back to their screen (results screen). */
  readonly links = input(false);
  protected readonly targets = TARGETS;
  protected readonly labels = LABELS;
  protected readonly step = computed(() => this.current());
}
