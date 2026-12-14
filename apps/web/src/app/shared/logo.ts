import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The JsonExcel mark: curly braces on a sheet-green tile. Decorative. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: inline-flex; flex: none; }',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="22" height="22" rx="6" fill="var(--ac)" />
      <path
        d="M9.5 6.5c-1.6 0-2.2.8-2.2 2.1v1.3c0 .9-.5 1.6-1.5 2.1 1 .5 1.5 1.2 1.5 2.1v1.3c0 1.3.6 2.1 2.2 2.1M14.5 6.5c1.6 0 2.2.8 2.2 2.1v1.3c0 .9.5 1.6 1.5 2.1-1 .5-1.5 1.2-1.5 2.1v1.3c0 1.3-.6 2.1-2.2 2.1"
        stroke="var(--actx)"
        stroke-width="1.7"
        fill="none"
        stroke-linecap="round"
      />
    </svg>
  `,
})
export class Logo {
  readonly size = input(24);
}
