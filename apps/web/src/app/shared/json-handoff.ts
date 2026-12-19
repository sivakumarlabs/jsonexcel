import { Injectable, inject, signal } from '@angular/core';
import { ConverterStore } from '../features/converter/converter.store';
import { track } from '../core/analytics/events';

/** What the text is: tools only pick up a handoff of the kind they read. */
export type HandoffKind = 'json' | 'xml' | 'csv' | 'json-schema';

export interface HandoffDoc {
  text: string;
  name: string | null;
}

/**
 * Carries the current document between tools in this tab's memory, so "Next"
 * links (formatter → viewer → converter, XML → JSON…) work without pasting
 * again. Nothing is stored or sent anywhere.
 */
@Injectable({ providedIn: 'root' })
export class JsonHandoff {
  private readonly converter = inject(ConverterStore);
  private readonly doc = signal<(HandoffDoc & { kind: HandoffKind }) | null>(null);

  /** Leaves a document for the next tool. */
  give(text: string, name: string | null = null, kind: HandoffKind = 'json'): void {
    this.doc.set(text.trim() ? { text, name, kind } : null);
    track({ kind: 'handoff' });
  }

  /**
   * What a tool should open with: a handed-off document of its kind; for
   * JSON tools, otherwise the converter's document.
   */
  take(kind: HandoffKind = 'json'): HandoffDoc | null {
    const doc = this.doc();
    if (doc && doc.kind === kind) {
      this.doc.set(null);
      return { text: doc.text, name: doc.name };
    }
    if (kind !== 'json') return null;
    // The converter's own JSON, unless it is a sample the page loaded by itself.
    const text = this.converter.text();
    const source = this.converter.source();
    return text.trim() && !source.sample ? { text, name: source.name } : null;
  }

  /** Opens the document in the JSON to Excel converter. */
  toConverter(text: string, name: string | null = null): void {
    this.converter.setText(text, { name }, true);
    track({ kind: 'handoff' });
  }
}
