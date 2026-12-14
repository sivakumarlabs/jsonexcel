import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { AnalysisView, FieldReport } from '@jsonexcel/engine';
import { Icon } from '../../shared/icon';

/**
 * JSON Intelligence: what the document contains, how complete each field is
 * and what might surprise you in Excel. Computed locally by the engine.
 */
@Component({
  selector: 'app-analysis-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  templateUrl: './analysis-panel.html',
  styleUrl: './analysis-panel.css',
})
export class AnalysisPanel {
  readonly analysis = input.required<AnalysisView>();
  protected readonly filter = signal('');

  protected readonly stats = computed(() => {
    const a = this.analysis();
    return [
      { label: 'Root', value: a.summary.rootKind },
      { label: 'Rows from', value: a.table.label },
      { label: 'Records', value: fmt(a.recordCount) },
      { label: 'Fields', value: fmt(a.fields.length) },
      { label: 'Nesting depth', value: String(a.summary.maxDepth) },
      { label: 'Record shapes', value: a.shapes.distinct > 1 ? `${a.shapes.distinct} different` : 'consistent' },
    ];
  });

  protected readonly issues = computed(() => {
    const order = { error: 0, warning: 1, info: 2 } as const;
    return [...this.analysis().issues].sort((a, b) => order[a.severity] - order[b.severity]);
  });

  protected readonly fields = computed(() => {
    const q = this.filter().trim().toLowerCase();
    const all = this.analysis().fields;
    return q ? all.filter((f) => f.label.toLowerCase().includes(q)) : all;
  });

  protected indent(f: FieldReport): number {
    return 12 + Math.max(0, f.depth - 1) * 14;
  }

  protected presence(f: FieldReport): number {
    return f.possible ? Math.round((f.present / f.possible) * 100) : 0;
  }

  protected samples(f: FieldReport): string {
    return f.samples.map((s) => (typeof s === 'string' ? `“${s.length > 40 ? s.slice(0, 40) + '…' : s}”` : String(s))).join(', ');
  }

  protected typeOf(f: FieldReport): string {
    if (f.arrayItems) return f.arrayItems === 'objects' ? 'list of objects' : f.arrayItems === 'primitives' ? 'list of values' : 'list';
    return f.valueType;
  }
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}
