import { EngineSession } from '@jsonexcel/engine';
import type { EngineTransport } from '../core/engine/engine-client';
import type { WorkerMessage, WorkerReply } from '../core/engine/engine-protocol';

/** Test transport: a real engine session behind the worker protocol, answering asynchronously. */
export function inPageWorker(): EngineTransport {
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
export async function settle(): Promise<void> {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
}
