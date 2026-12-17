import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { FilterCondition, FilterOp } from '@jsonexcel/engine';
import { Icon } from '../../shared/icon';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, indentValue, type IndentChoice } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { FILTER_SAMPLE, JSON_FILTER_GUIDE } from './json-filter-content';

interface Row extends FilterCondition {
  key: number;
}

export const OPS: { id: FilterOp; label: string; needsValue: boolean }[] = [
  { id: 'eq', label: 'equals', needsValue: true },
  { id: 'ne', label: 'is not', needsValue: true },
  { id: 'gt', label: 'is greater than', needsValue: true },
  { id: 'gte', label: 'is at least', needsValue: true },
  { id: 'lt', label: 'is less than', needsValue: true },
  { id: 'lte', label: 'is at most', needsValue: true },
  { id: 'contains', label: 'contains', needsValue: true },
  { id: 'not-contains', label: 'does not contain', needsValue: true },
  { id: 'starts', label: 'starts with', needsValue: true },
  { id: 'ends', label: 'ends with', needsValue: true },
  { id: 'regex', label: 'matches pattern', needsValue: true },
  { id: 'exists', label: 'exists', needsValue: false },
  { id: 'missing', label: 'is missing', needsValue: false },
  { id: 'empty', label: 'is empty', needsValue: false },
  { id: 'not-empty', label: 'is not empty', needsValue: false },
];
const NEEDS_VALUE = new Set(OPS.filter((o) => o.needsValue).map((o) => o.id));

/** "/json-filter" (mockup 10 layout, with the conditions above the panes). */
@Component({
  selector: 'app-json-filter-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-filter-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './json-filter-page.css'],
})
export class JsonFilterPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = FILTER_SAMPLE;
  protected readonly outputName = 'Rows';
  protected readonly outputSuffix = '-filtered.json';
  protected readonly outputType = 'application/json';
  protected readonly guide = JSON_FILTER_GUIDE;
  protected readonly ops = OPS;

  private key = 2;
  protected readonly conditions = signal<Row[]>([
    { key: 1, field: 'status', op: 'eq', value: 'paid' },
    { key: 2, field: 'total', op: 'gt', value: '50' },
  ]);
  protected readonly match = signal<'all' | 'any'>('all');
  protected readonly ignoreCase = signal(false);
  protected readonly keep = signal('');
  protected readonly indent = signal<IndentChoice>('2');

  protected readonly fields = signal<string[]>([]);
  protected readonly counts = signal<{ kept: number; total: number } | null>(null);
  protected readonly arrayPath = signal('');
  protected readonly jsonPath = signal<string | null>(null);

  protected watch(): void {
    this.conditions();
    this.match();
    this.ignoreCase();
    this.keep();
    this.indent();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) return this.clear();
    const r = await this.engine.request('json-filter', {
      text,
      options: {
        conditions: this.conditions().map(({ field, op, value }) => ({ field: field.trim(), op, value })),
        match: this.match(),
        ignoreCase: this.ignoreCase(),
        fields: this.keep().split(',').map((f) => f.trim()).filter(Boolean),
      },
      indent: indentValue(this.indent()),
    });
    if (!current()) return;
    if ('errors' in r) {
      this.counts.set(null);
      return this.show(r);
    }
    if (!r.ok) {
      this.clear();
      this.counts.set(null);
      this.message.set(r.message);
      return;
    }
    this.show(r);
    this.fields.set(r.fields);
    this.counts.set({ kept: r.kept, total: r.total });
    this.arrayPath.set(r.arrayPath);
    this.jsonPath.set(r.jsonPath);
  }

  protected needsValue(op: FilterOp): boolean {
    return NEEDS_VALUE.has(op);
  }

  protected edit(key: number, patch: Partial<FilterCondition>): void {
    this.conditions.update((list) => list.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  }

  protected add(): void {
    this.conditions.update((list) => [...list, { key: ++this.key, field: '', op: 'eq', value: '' }]);
  }

  protected remove(key: number): void {
    this.conditions.update((list) => list.filter((c) => c.key !== key));
  }

  protected copyPath(): void {
    const p = this.jsonPath();
    if (p) void this.copy(p, 'JSONPath');
  }
}
