import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { Icon } from '../../shared/icon';
import { ACCEPT } from '../../shared/file-input';

/**
 * File picker and drop target. Files are read in the browser by the caller;
 * nothing is uploaded.
 */
@Component({
  selector: 'app-drop-zone',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div
      class="zone"
      [class.over]="over()"
      [class.compact]="compact()"
      (dragenter)="onDrag($event, true)"
      (dragover)="onDrag($event, true)"
      (dragleave)="onDrag($event, false)"
      (drop)="onDrop($event)"
    >
      <app-icon name="file-up" [size]="compact() ? 28 : 40" [stroke]="1.6" class="ico" />
      <p class="title">{{ title() }}</p>
      <p class="sub">.json, .jsonl and .ndjson · Your file is read locally and never uploaded</p>
      <div class="actions">
        <button type="button" class="btn btn-primary btn-lg" (click)="open()">Choose file</button>
        <ng-content />
      </div>
      <input #picker type="file" class="visually-hidden" tabindex="-1" aria-hidden="true" [accept]="accept" (change)="onPick($event)" />
    </div>
  `,
  styles: `
    .zone {
      display: grid;
      justify-items: center;
      gap: 6px;
      padding: 56px 24px;
      border: 1.5px dashed var(--bd);
      border-radius: var(--r12);
      background: var(--bg2);
      text-align: center;
      transition: border-color var(--motion), background-color var(--motion);
    }
    .zone.compact {
      height: 100%;
      align-content: center;
      padding: 24px 16px;
      border-radius: 0;
      border-width: 0;
    }
    .zone.over {
      border-color: var(--ac);
      background: var(--acbg);
    }
    .ico {
      color: var(--ac);
      margin-bottom: 10px;
    }
    .title {
      margin: 0;
      font-size: 20px;
      font-weight: 650;
      letter-spacing: -0.01em;
    }
    .compact .title {
      font-size: 16px;
    }
    .sub {
      margin: 0;
      color: var(--tx2);
      font-size: 14px;
    }
    .compact .sub {
      font-size: 13px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px;
      margin-top: 18px;
    }
  `,
})
export class DropZone {
  readonly title = input('Drop a JSON file to convert');
  readonly compact = input(false);
  readonly file = output<File>();

  protected readonly accept = ACCEPT;
  protected readonly over = signal(false);
  private readonly picker = viewChild<ElementRef<HTMLInputElement>>('picker');

  open(): void {
    this.picker()?.nativeElement.click();
  }

  protected onPick(event: Event): void {
    const el = event.target as HTMLInputElement;
    const f = el.files?.[0];
    if (f) this.file.emit(f);
    el.value = '';
  }

  protected onDrag(event: DragEvent, over: boolean): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
    this.over.set(over);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.over.set(false);
    const f = event.dataTransfer?.files[0];
    if (f) this.file.emit(f);
  }
}
