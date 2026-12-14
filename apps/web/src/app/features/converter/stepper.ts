import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const LABELS = ['Add JSON', 'Preview and configure', 'Download'] as const;

/** The three-step indicator from mockups 02 and 05. */
@Component({
  selector: 'app-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="steps" aria-label="Progress">
      @for (label of labels; track label; let i = $index) {
        <li [class.current]="i + 1 === current()" [class.done]="i + 1 < current()" [attr.aria-current]="i + 1 === current() ? 'step' : null">
          <span class="n" aria-hidden="true">{{ i + 1 < current() ? '✓' : i + 1 }}</span>
          {{ label }}
          @if (i + 1 < current()) {
            <span class="visually-hidden">(done)</span>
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
    @media (max-width: 767.98px) {
      .steps {
        font-size: 13px;
      }
      li {
        padding: 5px 10px;
      }
    }
  `,
})
export class Stepper {
  readonly current = input.required<1 | 2 | 3>();
  protected readonly labels = LABELS;
  protected readonly step = computed(() => this.current());
}
