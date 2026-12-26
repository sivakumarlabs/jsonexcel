import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { track } from '../../core/analytics/events';
import { LineStates, type Syntax, type TokenClass, detectSyntax, lineStarts, tokenizeLine } from './highlight';

/** Which colouring an editor uses: `auto` looks at the text ({ or [ is JSON, < is XML). */
export type EditorSyntax = Syntax | 'auto' | 'none';

/** Text larger than this, or with a line longer than LONGEST_LINE, isn't coloured. */
const HIGHLIGHT_CHARS = 5 * 1024 * 1024;
const LONGEST_LINE = 200_000;
/** Of a long line, only the start is coloured; the rest is drawn as plain text. */
const LINE_TOKEN_CHARS = 4_000;
/** Lines drawn above and below the visible ones, so fast scrolling doesn't show gaps. */
const OVERSCAN = 20;

/** The approved syntax classes (base.css); comments get the editor's own. */
const CLASS: Record<TokenClass, string> = { '': '', k: 'k', s: 's', n: 'n', b: 'b', p: 'p', c: 'cm', t: 'k', a: 'b', e: 'n' };

interface DrawnToken {
  readonly t: string;
  readonly c: string;
}

export interface CursorPosition {
  line: number;
  column: number;
}

const MAX_GUTTER_LINES = 200_000;
const READONLY_PREVIEW_LINES = 1_000;
/** A preview also stops here, for files that are one very long line. */
const PREVIEW_CHARS = 200_000;
/** Read-only output above this size is shown as a preview: browsers stall on huge textareas. */
const LOCKED_PREVIEW_CHARS = 5 * 1024 * 1024;
/** Pastes with this many lines replace the selection in two steps (see onPaste). */
const LARGE_PASTE_LINES = 1_000;

/** Line breaks in text, counting no further than `stop`. */
function countLines(text: string, stop: number): number {
  let n = 0;
  for (let i = text.indexOf('\n'); i !== -1 && n < stop; i = text.indexOf('\n', i + 1)) n++;
  return n;
}

/**
 * Plain-text JSON editor: a native textarea with line numbers and error
 * markers. Fast to load and accessible by default. Text is always rendered
 * as text (never as HTML).
 */
@Component({
  selector: 'app-json-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './json-editor.html',
  styleUrl: './json-editor.css',
  host: { '[class.compact]': 'compact()' },
})
export class JsonEditor {
  readonly value = input('');
  readonly label = input('JSON input');
  readonly placeholder = input('');
  /** 1-based line numbers to flag as errors. */
  readonly errorLines = input<readonly number[]>([]);
  /** Show a read-only excerpt instead of a live editor (very large files). */
  readonly readonly = input(false);
  readonly compact = input(false);
  /** A live, selectable editor that can't be typed in (e.g. formatter output). */
  readonly locked = input(false);
  readonly describedBy = input<string | null>(null);
  /** Syntax colouring. Pages with CSV or other text pass `none`. */
  readonly syntax = input<EditorSyntax>('auto');

  /** Show the first lines only: a large input (`readonly`), or locked output too large for a textarea. */
  protected readonly preview = computed(() => this.readonly() || (this.locked() && this.value().length > LOCKED_PREVIEW_CHARS));
  /** For large output: the preview leaves lines out, so say where the rest is. */
  protected readonly cutNote = computed(() => {
    if (!this.locked() || !this.preview()) return '';
    const lines = this.lineCount();
    const shown = lines > READONLY_PREVIEW_LINES ? `the first ${READONLY_PREVIEW_LINES.toLocaleString('en-US')} of ${lines.toLocaleString('en-US')} lines` : 'the start';
    return `Too large to show in full: showing ${shown}. Copy and download include everything.`;
  });

  readonly valueChange = output<string>();
  readonly cursorChange = output<CursorPosition>();

  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');
  private readonly gutter = viewChild<ElementRef<HTMLElement>>('gutter');
  private readonly colors = viewChild<ElementRef<HTMLElement>>('colors');
  protected readonly scrollTop = signal(0);
  protected readonly scrollLeft = signal(0);
  /** The text in the textarea now (the parent may update `value` later). */
  private readonly text = linkedSignal(() => this.value());
  /** Colouring starts after the first render, so the prerendered page stays plain and hydration matches. */
  private readonly live = signal(false);
  private readonly viewHeight = signal(800);
  protected lineHeight = 21;

  private readonly language = computed<Syntax | null>(() => {
    const syntax = this.syntax();
    if (!this.live() || this.preview() || syntax === 'none') return null;
    return syntax === 'auto' ? detectSyntax(this.text()) : syntax;
  });

  private readonly doc = computed(() => {
    const syntax = this.language();
    const text = this.text();
    if (!syntax || !text || text.length > HIGHLIGHT_CHARS) return null;
    const { starts, longest } = lineStarts(text);
    if (longest > LONGEST_LINE) return null;
    return new LineStates(syntax, text, starts);
  });

  /** First line drawn, in steps of 10 lines so small scrolls don't redraw. */
  private readonly firstLine = computed(() => Math.max(0, Math.floor(this.scrollTop() / this.lineHeight / 10) * 10 - OVERSCAN));
  private readonly lastLine = computed(() => this.firstLine() + Math.ceil(this.viewHeight() / this.lineHeight / 10) * 10 + 2 * OVERSCAN);

  /** The coloured lines drawn behind the textarea: only the ones in view. */
  protected readonly colored = computed(() => {
    const doc = this.doc();
    const syntax = this.language();
    if (!doc || !syntax) return null;
    const first = this.firstLine();
    const last = Math.min(doc.count, this.lastLine());
    const lines: DrawnToken[][] = [];
    for (let i = first; i < last; i++) {
      const line = doc.line(i);
      const head = line.length > LINE_TOKEN_CHARS ? line.slice(0, LINE_TOKEN_CHARS) : line;
      const drawn: DrawnToken[] = tokenizeLine(syntax, head, doc.at(i)).tokens.map((tok) => ({ t: tok.t, c: CLASS[tok.c] }));
      if (head !== line) drawn.push({ t: line.slice(LINE_TOKEN_CHARS), c: '' });
      lines.push(drawn);
    }
    return { first, lines };
  });

  protected readonly lineCount = computed(() => {
    const text = this.value();
    let n = 1;
    for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) n++;
    return n;
  });

  protected readonly showGutter = computed(() => this.lineCount() <= MAX_GUTTER_LINES);
  protected readonly gutterText = computed(() => {
    if (!this.showGutter()) return '';
    const n = this.preview() ? Math.min(this.lineCount(), READONLY_PREVIEW_LINES) : this.lineCount();
    let out = '';
    for (let i = 1; i <= n; i++) out += i === n ? `${i}` : `${i}\n`;
    return out;
  });

  protected readonly excerpt = computed(() => {
    if (!this.preview()) return '';
    const text = this.value();
    let end = 0;
    for (let i = 0; i < READONLY_PREVIEW_LINES && end !== -1; i++) end = text.indexOf('\n', end + 1);
    return (end === -1 ? text : text.slice(0, end)).slice(0, PREVIEW_CHARS);
  });

  protected readonly markers = computed(() => [...new Set(this.errorLines())].filter((l) => l >= 1).slice(0, 200));

  constructor() {
    // The prerendered textarea accepts typing and pasting before the app hydrates, and
    // hydration then re-applies [value] and wipes it. The constructor runs before the first
    // binding update, so text typed early is read here and handed back once the app is live.
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    afterNextRender(() => {
      const area = this.area()?.nativeElement;
      if (area) {
        this.lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 21;
        this.viewHeight.set(area.clientHeight || 800);
        if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.viewHeight.set(area.clientHeight || 800)).observe(area);
      }
      this.live.set(true);
    });
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const prerendered = host.querySelector('textarea');
    // Only text the user changed counts: the prerendered content itself is the page's own.
    if (!prerendered || prerendered.value === prerendered.defaultValue) return;
    const early = prerendered.value;
    afterNextRender(() => {
      const area = this.area()?.nativeElement;
      if (!area || this.readonly() || this.locked() || early === this.value()) return;
      area.value = early;
      this.text.set(early);
      this.valueChange.emit(early);
    });
  }

  focus(): void {
    this.area()?.nativeElement.focus();
  }

  /** Puts the caret at a 1-based line and column and scrolls it into view. */
  goTo(line: number, column: number): void {
    const area = this.area()?.nativeElement;
    if (!area) return;
    const text = area.value;
    let offset = 0;
    for (let l = 1; l < line && offset !== -1; l++) offset = text.indexOf('\n', offset) + 1 || -1;
    if (offset === -1) offset = text.length;
    const pos = Math.min(text.length, offset + Math.max(0, column - 1));
    area.focus();
    area.setSelectionRange(pos, pos);
    const lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 21;
    area.scrollTop = Math.max(0, (line - 3) * lineHeight);
    this.emitCursor();
  }

  /**
   * Browsers take seconds (quadratic in line breaks) to paste many lines over a selection,
   * but are fast into an empty spot. So for a large paste, delete the selection first and
   * let the browser paste as usual: undo still works (in two steps: paste, then delete).
   */
  protected onPaste(event: ClipboardEvent): void {
    const area = event.target as HTMLTextAreaElement;
    if (area.readOnly || area.selectionStart === area.selectionEnd) return;
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (countLines(text, LARGE_PASTE_LINES) < LARGE_PASTE_LINES) return;
    document.execCommand('delete');
    this.text.set(area.value);
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    // Counted: only whether text was pasted or typed and its rough size (see core/analytics).
    const how = (event as InputEvent).inputType ?? '';
    track({ kind: 'use', via: /^insertFrom(Paste|Drop)/.test(how) ? 'paste' : 'type', bytes: value.length });
    this.text.set(value);
    this.valueChange.emit(value);
    this.emitCursor();
  }

  protected onScroll(event: Event): void {
    const target = event.target as HTMLElement;
    const top = target.scrollTop;
    const gutter = this.gutter()?.nativeElement;
    if (gutter) gutter.style.transform = `translateY(${-top}px)`;
    // Moved here at once, like the gutter; which lines are drawn follows on the next render.
    const colors = this.colors()?.nativeElement;
    if (colors) colors.style.transform = `translate(${-target.scrollLeft}px, ${-top}px)`;
    this.scrollTop.set(top);
    this.scrollLeft.set(target.scrollLeft);
  }

  protected emitCursor(): void {
    const area = this.area()?.nativeElement;
    if (!area) return;
    const upto = area.value.slice(0, area.selectionStart);
    const lastBreak = upto.lastIndexOf('\n');
    let line = 1;
    for (let i = upto.indexOf('\n'); i !== -1; i = upto.indexOf('\n', i + 1)) line++;
    this.cursorChange.emit({ line, column: upto.length - lastBreak });
  }
}
