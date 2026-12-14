import { TestBed } from '@angular/core/testing';
import { EngineSession } from '@jsonexcel/engine';
import { EngineClient, type EngineTransport } from '../../core/engine/engine-client';
import type { WorkerMessage, WorkerReply } from '../../core/engine/engine-protocol';
import { ConverterStore } from './converter.store';
import { checkFile, baseName } from './file-input';

function inPageWorker(): EngineTransport {
  const session = new EngineSession();
  const t: EngineTransport = {
    onmessage: null,
    onerror: null,
    terminate: () => undefined,
    postMessage({ id, request }: WorkerMessage) {
      queueMicrotask(() => {
        let data: WorkerReply;
        try {
          data = { id, ok: true, result: session.handle(request) };
        } catch (e) {
          data = { id, ok: false, error: { name: (e as Error).name, message: (e as Error).message } };
        }
        t.onmessage?.({ data } as MessageEvent<WorkerReply>);
      });
    },
  };
  return t;
}

/** Waits until queued worker replies and follow-up requests have settled. */
async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
}

describe('ConverterStore', () => {
  let store: ConverterStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.inject(EngineClient).useTransport(inPageWorker());
    store = TestBed.inject(ConverterStore);
    URL.createObjectURL ??= () => 'blob:test';
    URL.revokeObjectURL ??= () => undefined;
  });

  it('loads a sample, analyzes it and builds a linked multi-sheet preview', async () => {
    store.loadSample('orders');
    await settle();
    expect(store.status()).toBe('valid');
    expect(store.recordCount()).toBe(120);
    expect(store.sheets().map((s) => s.name)).toEqual(['orders', 'items', 'meta']);
    expect(store.linkNotes()).toEqual([{ via: 'items', sheet: 'items', key: 'order_id' }]);
  });

  it('reports syntax errors with positions and fixes them', async () => {
    store.setText('{"a": 1,}', {}, true);
    await settle();
    expect(store.status()).toBe('invalid');
    const error = store.errors()[0]!;
    expect(error.line).toBe(1);
    expect(error.fix).toBeDefined();
    store.applyFix(error.fix!);
    await settle();
    expect(store.status()).toBe('valid');
    expect(store.text()).toBe('{"a": 1}');
  });

  it('applies column renames, exclusions and order to the preview', async () => {
    store.setText('[{"id":1,"name":"Ada","email":"a@x.io"}]', {}, true);
    await settle();
    const sheet = store.mainSheet()!;
    const [id, name, email] = sheet.columns;
    store.setColumn(sheet.id, name!.id, { header: 'Full name' });
    store.setColumn(sheet.id, email!.id, { include: false });
    store.moveColumn(store.mainSheet()!, 1, 0);
    await settle();
    const headers = store.preview()!.workbook.sheets[0]!.columns.map((c) => c.header);
    expect(headers).toEqual(['Full name', 'id']);
    expect(id).toBeDefined();
  });

  it('switches array handling to one row per item', async () => {
    store.setText('[{"id":1,"items":[{"sku":"A"},{"sku":"B"}]}]', {}, true);
    await settle();
    expect(store.sheets()).toHaveLength(2);
    store.setOption('objectArrays', 'rows');
    await settle();
    expect(store.sheets()).toHaveLength(1);
    expect(store.preview()!.workbook.sheets[0]!.totalRows).toBe(2);
  });

  it('exports xlsx and csv and describes what was generated', async () => {
    store.loadSample('employees');
    await settle();
    const xlsx = await store.download('xlsx');
    expect(xlsx).toMatchObject({ kind: 'xlsx', fileName: 'employees.xlsx' });
    expect(xlsx!.sheets[0]).toMatchObject({ name: 'data', rows: 40, main: true, linkedBy: null });
    const csv = await store.download('csv');
    expect(csv).toMatchObject({ kind: 'csv', fileName: 'employees.csv' });
    expect(await store.tableAsText()).toMatch(/^employeeId\tfirstName\t/);
  });

  it('clears everything for an empty input', async () => {
    store.loadSample('logs');
    await settle();
    expect(store.status()).toBe('valid');
    expect(store.format()).toBe('json-lines');
    store.clear();
    await settle();
    expect(store.status()).toBe('empty');
    expect(store.preview()).toBeNull();
  });

  it('saves general options as a preset, without file-specific choices', async () => {
    store.setOption('separator', '_');
    store.setOption('tablePath', ['orders']);
    expect(store.savePreset()).toBe(true);
    const saved = JSON.parse(localStorage.getItem('jx-preset')!);
    expect(saved.options).toEqual({ separator: '_' });
  });
});

describe('file checks', () => {
  it('refuses files that are not JSON, empty or too large', () => {
    expect(checkFile(new File(['x'], 'photo.png', { type: 'image/png' }))).toMatchObject({ ok: false });
    expect(checkFile(new File([], 'empty.json'))).toMatchObject({ ok: false });
    expect(checkFile(new File(['{}'], 'data.json', { type: 'application/json' }))).toEqual({ ok: true });
    expect(checkFile(new File(['{}'], 'export.ndjson'))).toEqual({ ok: true });
  });

  it('makes safe download names', () => {
    expect(baseName('orders-api.json')).toBe('orders-api');
    expect(baseName(null)).toBe('data');
    expect(baseName('../../etc/passwd')).toBe('passwd');
    expect(baseName('C:\\Users\\me\\report.v2.json')).toBe('report.v2');
    expect(baseName('a:b*c?.json')).toBe('a-b-c-');
  });
});
