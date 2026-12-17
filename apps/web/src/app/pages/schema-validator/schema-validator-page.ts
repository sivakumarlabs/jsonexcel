import { ChangeDetectionStrategy, Component, afterNextRender, computed, signal, viewChild } from '@angular/core';
import type { JsonSyntaxError, QuickFix, SchemaProblem, SourceProblem } from '@jsonexcel/engine';
import { Icon } from '../../shared/icon';
import { ProblemsList } from '../../shared/problems-list';
import { applyTextEdits } from '../../shared/text-tools';
import { InputPane, type LoadedFile } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolPage, plural } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { SCHEMA_VALIDATOR_GUIDE, VALIDATOR_DATA, VALIDATOR_SCHEMA } from './schema-validator-content';

type Result =
  | { state: 'empty' }
  | { state: 'valid'; draft: string }
  | { state: 'invalid'; errors: SchemaProblem[]; draft: string; truncated: boolean }
  | { state: 'syntax'; side: 'data' | 'schema'; errors: JsonSyntaxError[] }
  | { state: 'unusable'; message: string };

const DRAFT_NAMES: Record<string, string> = { '4': 'draft 4', '7': 'draft 7', '2019-09': 'draft 2019-09', '2020-12': 'draft 2020-12' };

/** "/json-schema-validator": data and schema side by side, problems below (mockups 07 and 10). */
@Component({
  selector: 'app-schema-validator-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, InputPane, ProblemsList, ToolBand, ToolGuide],
  templateUrl: './schema-validator-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './schema-validator-page.css'],
})
export class SchemaValidatorPage extends ToolPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = VALIDATOR_DATA;
  protected readonly guide = SCHEMA_VALIDATOR_GUIDE;

  private readonly dataPane = viewChild<InputPane>('dataPane');
  private readonly schemaPane = viewChild<InputPane>('schemaPane');

  readonly schema = signal('');
  protected readonly draft = signal<'auto' | '4' | '7' | '2019-09' | '2020-12'>('auto');
  protected readonly result = signal<Result>({ state: 'empty' });

  protected readonly problems = computed<readonly SourceProblem[]>(() => {
    const r = this.result();
    return r.state === 'invalid' || r.state === 'syntax' ? r.errors : [];
  });
  protected readonly dataLines = computed(() => {
    const r = this.result();
    return r.state === 'invalid' || (r.state === 'syntax' && r.side === 'data') ? r.errors.map((e) => e.line) : [];
  });
  protected readonly schemaLines = computed(() => {
    const r = this.result();
    return r.state === 'syntax' && r.side === 'schema' ? r.errors.map((e) => e.line) : [];
  });

  constructor() {
    super();
    afterNextRender(() => {
      const doc = this.handoff.take('json-schema');
      this.schema.set(doc?.text ?? VALIDATOR_SCHEMA);
    });
  }

  protected watch(): void {
    this.schema();
    this.draft();
  }

  protected async update(data: string, current: () => boolean): Promise<void> {
    const schema = this.schema();
    if (!data.trim() || !schema.trim()) {
      this.result.set({ state: 'empty' });
      return;
    }
    const r = await this.engine.request('schema-validate', { data, schema, draft: this.draft() });
    if (!current()) return;
    if (r.ok) {
      const draft = DRAFT_NAMES[r.draft] ?? r.draft;
      this.result.set(r.valid ? { state: 'valid', draft } : { state: 'invalid', errors: r.errors, draft, truncated: r.truncated });
    } else if ('errors' in r) {
      this.result.set({ state: 'syntax', side: r.side, errors: r.errors });
    } else {
      this.result.set({ state: 'unusable', message: r.message });
    }
  }

  protected onSchema(text: string): void {
    this.schema.set(text);
    this.message.set(null);
  }

  protected onSchemaFile(file: LoadedFile): void {
    this.schema.set(file.text);
    this.message.set(file.warning);
  }

  protected locate(e: SourceProblem): void {
    const r = this.result();
    const pane = r.state === 'syntax' && r.side === 'schema' ? this.schemaPane() : this.dataPane();
    pane?.goTo(e.line, e.column);
  }

  protected applyFix(fix: QuickFix): void {
    const r = this.result();
    if (r.state === 'syntax' && r.side === 'schema') this.schema.set(applyTextEdits(this.schema(), fix.edits));
    else this.input.set(applyTextEdits(this.input(), fix.edits));
  }

  protected heading(): string {
    const r = this.result();
    switch (r.state) {
      case 'valid':
        return 'Valid: the data matches the schema.';
      case 'invalid':
        return `Invalid: ${plural(r.errors.length, 'problem')}${r.truncated ? ' (the first ones)' : ''}.`;
      case 'syntax':
        return r.side === 'schema' ? 'The schema is not valid JSON.' : 'The data is not valid JSON.';
      case 'unusable':
        return 'The schema can’t be used.';
      default:
        return 'Paste data and a schema to check them.';
    }
  }

  protected detail(): string {
    const r = this.result();
    if (r.state === 'valid' || r.state === 'invalid') return `Checked with ${r.draft}.`;
    if (r.state === 'syntax') return 'Fix the syntax first, then the data is checked against the schema.';
    if (r.state === 'unusable') return r.message;
    return '';
  }
}
