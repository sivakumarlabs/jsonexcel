import { TestBed } from '@angular/core/testing';
import { EngineSession } from '@jsonexcel/engine';
import { EngineClient, plainMessage, type EngineTransport } from './engine-client';
import type { WorkerMessage, WorkerReply } from './engine-protocol';

/** Runs a real EngineSession behind the same message protocol as the worker. */
function fakeWorker(): EngineTransport & { crash(): void; terminated: boolean } {
  const session = new EngineSession();
  const t = {
    onmessage: null as EngineTransport['onmessage'],
    onerror: null as EngineTransport['onerror'],
    terminated: false,
    terminate() {
      t.terminated = true;
    },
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
    crash() {
      t.onerror?.(new ErrorEvent('error'));
    },
  };
  return t;
}

describe('EngineClient', () => {
  let client: EngineClient;
  let worker: ReturnType<typeof fakeWorker>;

  beforeEach(() => {
    client = TestBed.inject(EngineClient);
    worker = fakeWorker();
    client.useTransport(worker);
  });

  it('loads JSON and previews it through the worker protocol', async () => {
    const loaded = await client.request('load', { text: '[{"id":1,"tags":["a","b"]},{"id":2,"tags":[]}]' });
    expect(loaded.ok).toBe(true);
    const { workbook } = await client.request('preview', { config: {} });
    expect(workbook.sheets[0]!.totalRows).toBe(2);
  });

  it('tracks busy state while requests run', async () => {
    const pending = client.request('validate', { text: '{}' });
    expect(client.busy()).toBe(true);
    await pending;
    expect(client.busy()).toBe(false);
  });

  it('turns engine errors into rejected promises', async () => {
    await expect(client.request('preview', { config: {} })).rejects.toMatchObject({ name: 'NoDocumentError' });
  });

  it('explains stack overflows from very deep documents in plain words', () => {
    expect(plainMessage({ name: 'RangeError', message: 'Maximum call stack size exceeded' })).toMatch(/nested too deeply/);
    expect(plainMessage({ name: 'RangeError', message: 'Invalid array length' })).toBe('Invalid array length');
    expect(plainMessage({ name: 'Error', message: 'Our own message' })).toBe('Our own message');
  });

  it('rejects running requests with a plain explanation when the worker crashes', async () => {
    const stuck = new Promise((resolve, reject) => {
      // Replace postMessage so this request never answers, then crash.
      worker.postMessage = () => undefined;
      client.request('validate', { text: '{}' }).then(resolve, reject);
    });
    await Promise.resolve();
    await Promise.resolve();
    worker.crash();
    await expect(stuck).rejects.toMatchObject({ name: 'WorkerCrashed' });
    expect(worker.terminated).toBe(true);
    expect(client.busy()).toBe(false);
  });
});
