import { TestBed } from '@angular/core/testing';
import { EngineClient } from '../../core/engine/engine-client';
import { inPageWorker, settle } from '../../testing/in-page-worker';
import { ConverterStore } from './converter.store';
import { checkFile, baseName } from '../../shared/file-input';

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

  it('names downloads after an opened file, but not after an edited sample', async () => {
    store.loadSample('orders');
    expect(baseName(store.source().name)).toBe('orders-api');
    store.setText('[{"a":1}]'); // the user pastes their own JSON over the sample
    expect(store.source().name).toBeNull();
    expect(store.source().sample).toBeNull();

    await store.openFile(new File(['[{"a":1}]'], 'customers.json', { type: 'application/json' }));
    store.setText('[{"a":2}]'); // editing an opened file keeps its name
    expect(store.source().name).toBe('customers.json');
    expect(baseName(store.source().name)).toBe('customers'); // → customers.xlsx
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
