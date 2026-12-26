import { ChangeDetectionStrategy, Component, computed, input, output, viewChild } from '@angular/core';
import { ACCEPTS, EDITABLE_LIMIT, checkFile, utf8Length, type FileKind } from '../file-input';
import { JsonEditor } from '../json-editor/json-editor';

export interface LoadedFile {
  text: string;
  name: string;
  /** Shown to the user, e.g. for a very large file. */
  warning: string | null;
}

let nextId = 0;

/**
 * The input side of a tool (mockup 10): a heading, "Paste, drop or open a
 * file", and the editor. Files are read here, in the browser, and only their
 * text is passed on.
 */
@Component({
  selector: 'app-input-pane',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JsonEditor],
  host: {
    class: 'pane',
    role: 'region',
    '[attr.aria-labelledby]': 'headId',
    '(dragover)': 'onDragOver($event)',
    '(drop)': 'onDrop($event)',
  },
  template: `
    <div class="pane-head">
      <h2 [id]="headId">{{ heading() }}</h2>
      <span class="muted">
        <ng-content select="[head]" />
        @if (openable()) {
          Paste, drop or
          <label class="open">open a file<input type="file" class="visually-hidden" [accept]="accept()" (change)="onPick($event)" /></label>
        }
      </span>
    </div>
    <div class="pane-body">
      <app-json-editor
        [value]="value()"
        [readonly]="tooLarge()"
        [errorLines]="errorLines()"
        [syntax]="kind() === 'csv' ? 'none' : 'auto'"
        [label]="label()"
        [placeholder]="placeholder()"
        (valueChange)="valueChange.emit($event)"
      />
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
      margin: 0;
      font-size: 13px;
      font-weight: 600;
    }
    .open {
      color: var(--ac);
      cursor: pointer;
    }
    .open:hover {
      text-decoration: underline;
    }
    .open:focus-within {
      outline: 2px solid var(--ac);
      outline-offset: 2px;
    }
    .pane-body {
      flex: 1;
      min-height: 0;
      overflow: auto;
    }
  `,
})
export class InputPane {
  readonly heading = input.required<string>();
  readonly value = input('');
  /** Accessible name of the editor, e.g. "CSV input". */
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly errorLines = input<readonly number[]>([]);
  readonly kind = input<FileKind>('json');
  /** Show "Paste, drop or open a file". */
  readonly openable = input(true);

  readonly valueChange = output<string>();
  readonly fileLoaded = output<LoadedFile>();
  readonly fileRejected = output<string>();

  protected readonly headId = `pane-${++nextId}`;
  protected readonly accept = computed(() => ACCEPTS[this.kind()]);
  protected readonly tooLarge = computed(() => utf8Length(this.value()) > EDITABLE_LIMIT);
  private readonly editor = viewChild(JsonEditor);

  goTo(line: number, column: number): void {
    this.editor()?.goTo(line, column);
  }

  protected async onPick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file) await this.read(file);
  }

  protected onDragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    await this.read(file);
  }

  private async read(file: File): Promise<void> {
    const check = checkFile(file, this.kind());
    if (!check.ok) {
      this.fileRejected.emit(check.message);
      return;
    }
    this.fileLoaded.emit({ text: await file.text(), name: file.name, warning: check.warning ?? null });
  }
}
