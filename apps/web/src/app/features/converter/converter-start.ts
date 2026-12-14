import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { ConverterNav } from './converter-nav';
import { ConverterStore } from './converter.store';
import { DropZone } from './drop-zone';
import { SAMPLES, type Sample } from './samples';
import { Stepper } from './stepper';

/** Step 1: drop zone, paste box and samples (mockup 02). */
@Component({
  selector: 'app-converter-start',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, JsonEditor, DropZone, Stepper],
  templateUrl: './converter-start.html',
  styleUrl: './converter-start.css',
})
export class ConverterStart {
  protected readonly store = inject(ConverterStore);
  private readonly nav = inject(ConverterNav);
  protected readonly samples = SAMPLES;
  protected readonly pasted = signal('');
  protected readonly clipboardNote = signal<string | null>(null);
  private readonly editor = viewChild(JsonEditor);
  private readonly dropZone = viewChild(DropZone);

  protected readonly pasteErrors = computed(() =>
    this.pasted() === this.store.text() ? this.store.errors().map((e) => e.line) : [],
  );

  /** Typing here goes to the editor screen as soon as the JSON is valid. */
  protected onPaste(text: string): void {
    this.pasted.set(text);
    this.store.setText(text, { name: null });
  }

  protected continueIfValid(): void {
    if (this.store.status() === 'valid') void this.nav.go('edit');
  }

  protected async onFile(file: File): Promise<void> {
    if (await this.store.openFile(file)) void this.nav.go('edit');
  }

  openFilePicker(): void {
    this.dropZone()?.open();
  }

  focusPaste(): void {
    this.editor()?.focus();
  }

  protected async pasteFromClipboard(): Promise<void> {
    this.clipboardNote.set(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        this.clipboardNote.set('Your clipboard is empty. Copy some JSON first.');
        return;
      }
      this.store.setText(text, { name: null }, true);
      void this.nav.go('edit');
    } catch {
      this.clipboardNote.set('Your browser blocked clipboard access. Click in the box below and press Ctrl+V instead.');
      this.focusPaste();
    }
  }

  protected loadSample(id: Sample['id']): void {
    this.store.loadSample(id);
    void this.nav.go('edit');
  }
}
