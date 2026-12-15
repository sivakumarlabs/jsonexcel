import { Injectable, inject, signal } from '@angular/core';
import { ConverterStore } from '../features/converter/converter.store';

export interface HandoffDoc {
  text: string;
  name: string | null;
}

/**
 * Carries the current JSON between tools in this tab's memory, so "Next"
 * links (formatter → viewer → converter) work without pasting again.
 * Nothing is stored or sent anywhere.
 */
@Injectable({ providedIn: 'root' })
export class JsonHandoff {
  private readonly converter = inject(ConverterStore);
  private readonly doc = signal<HandoffDoc | null>(null);

  /** Leaves a document for the next tool. */
  give(text: string, name: string | null = null): void {
    this.doc.set(text.trim() ? { text, name } : null);
  }

  /** What a tool should open with: a handed-off document, else the converter's. */
  take(): HandoffDoc | null {
    const doc = this.doc();
    this.doc.set(null);
    if (doc) return doc;
    // The converter's own JSON, unless it is a sample the page loaded by itself.
    const text = this.converter.text();
    const source = this.converter.source();
    return text.trim() && !source.sample ? { text, name: source.name } : null;
  }

  /** Opens the document in the JSON to Excel converter. */
  toConverter(text: string, name: string | null = null): void {
    this.converter.setText(text, { name }, true);
  }
}
