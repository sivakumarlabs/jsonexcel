import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { SqlDialect, SqlTableSummary } from '@jsonexcel/engine';
import { InputPane } from '../../shared/tool/input-pane';
import { OutputPane } from '../../shared/tool/output-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { TransformPage, plural } from '../../shared/tool/tool-page';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JSON_TO_SQL_GUIDE, JSON_TO_SQL_SAMPLE } from './json-to-sql-content';

/** "/json-to-sql" (mockup 10 layout). */
@Component({
  selector: 'app-json-to-sql-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputPane, OutputPane, ToolBand, ToolGuide],
  templateUrl: './json-to-sql-page.html',
  styleUrls: ['../../shared/tool/tool-page.css'],
})
export class JsonToSqlPage extends TransformPage {
  protected readonly inputKind = 'json' as const;
  protected readonly sample = JSON_TO_SQL_SAMPLE;
  protected readonly outputName = 'SQL';
  protected readonly outputSuffix = '.sql';
  protected readonly outputType = 'application/sql';
  protected readonly guide = JSON_TO_SQL_GUIDE;

  protected readonly dialect = signal<SqlDialect>('postgresql');
  protected readonly tableName = signal('');
  protected readonly nested = signal<'tables' | 'json'>('tables');
  protected readonly rowsPerInsert = signal<'1' | '100' | '1000'>('100');
  protected readonly createTables = signal(true);
  protected readonly dropTables = signal(false);
  protected readonly tables = signal<readonly SqlTableSummary[]>([]);

  protected watch(): void {
    this.dialect();
    this.tableName();
    this.nested();
    this.rowsPerInsert();
    this.createTables();
    this.dropTables();
  }

  protected async update(text: string, current: () => boolean): Promise<void> {
    if (!text.trim()) {
      this.tables.set([]);
      return this.clear();
    }
    const r = await this.engine.request('json-to-sql', {
      text,
      options: {
        dialect: this.dialect(),
        tableName: this.tableName(),
        nested: this.nested(),
        rowsPerInsert: Number(this.rowsPerInsert()),
        createTables: this.createTables(),
        dropTables: this.dropTables(),
      },
    });
    if (!current()) return;
    this.tables.set(r.ok ? r.tables : []);
    this.show(r);
  }

  /** "2 tables · 5 rows" */
  protected summary(): string {
    const tables = this.tables();
    return `${plural(tables.length, 'table')} · ${plural(tables.reduce((n, t) => n + t.rows, 0), 'row')}`;
  }
}
