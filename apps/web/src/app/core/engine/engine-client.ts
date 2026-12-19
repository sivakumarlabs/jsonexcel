import { DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { EngineOp, EngineOps, EngineRequest } from '@jsonexcel/engine';
import { EngineError, type WorkerMessage, type WorkerReply } from './engine-protocol';

/** The slice of a Worker the client needs; lets tests and the fallback stand in for it. */
export interface EngineTransport {
  postMessage(message: WorkerMessage): void;
  onmessage: ((event: MessageEvent<WorkerReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  terminate(): void;
}

interface Pending {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

type Args<K extends EngineOp> = EngineOps[K]['args'];

/**
 * Talks to the engine in a Web Worker, so parsing and converting large files
 * never freezes the page. The worker is started on first use, only in the
 * browser. If workers are unavailable, the engine runs on the page instead.
 */
@Injectable({ providedIn: 'root' })
export class EngineClient {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private transport: Promise<EngineTransport> | null = null;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private readonly inFlight = signal(0);

  /** True while any request is running, for progress indicators. */
  readonly busy = computed(() => this.inFlight() > 0);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dispose());
  }

  request<K extends EngineOp>(op: K, args: Args<K>): Promise<EngineOps[K]['result']> {
    if (!this.isBrowser) return Promise.reject(new EngineError('ServerRender', 'The engine only runs in the browser.'));
    const id = this.nextId++;
    const request = { op, ...args } as EngineRequest;
    this.inFlight.update((n) => n + 1);
    return new Promise<EngineOps[K]['result']>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      this.connect()
        .then((t) => t.postMessage({ id, request }))
        .catch((error) => this.settle(id, { id, ok: false, error: describe(error) }));
    });
  }

  /** Forgets the loaded document in the worker. */
  clear(): Promise<null> {
    return this.transport ? this.request('clear', {}) : Promise.resolve(null);
  }

  /** Stops the worker. Requests still running are rejected. */
  dispose(): void {
    const transport = this.transport;
    this.transport = null;
    void transport?.then((t) => t.terminate()).catch(() => undefined);
    this.failAll(new EngineError('Disposed', 'The engine was stopped.'));
  }

  /** For tests: supply the transport instead of starting a worker. */
  useTransport(transport: EngineTransport): void {
    this.dispose();
    this.transport = Promise.resolve(this.attach(transport));
  }

  private connect(): Promise<EngineTransport> {
    this.transport ??= createTransport().then((t) => this.attach(t));
    return this.transport;
  }

  private attach(transport: EngineTransport): EngineTransport {
    transport.onmessage = ({ data }) => this.settle(data.id, data);
    transport.onerror = (event) => {
      event.preventDefault?.();
      // The worker crashed (out of memory, most likely). Start fresh next time.
      this.transport = null;
      transport.terminate();
      this.failAll(
        new EngineError(
          'WorkerCrashed',
          'The browser stopped the converter, usually because the file is too large for the memory available. Try a smaller file.',
        ),
      );
    };
    return transport;
  }

  private settle(id: number, reply: WorkerReply): void {
    const entry = this.pending.get(id);
    if (!entry) return;
    this.pending.delete(id);
    this.inFlight.update((n) => Math.max(0, n - 1));
    if (reply.ok) entry.resolve(reply.result);
    else entry.reject(new EngineError(reply.error.name, plainMessage(reply.error)));
  }

  private failAll(error: EngineError): void {
    for (const [id, entry] of this.pending) {
      this.pending.delete(id);
      entry.reject(error);
    }
    this.inFlight.set(0);
  }
}

async function createTransport(): Promise<EngineTransport> {
  if (typeof Worker !== 'undefined') {
    try {
      return new Worker(new URL('./engine.worker', import.meta.url), {
        type: 'module',
        name: 'jsonexcel-engine',
      }) as unknown as EngineTransport;
    } catch {
      // Fall through to the in-page engine (e.g. strict CSP or old browser).
    }
  }
  return createInPageTransport();
}

/** Same protocol, run on the page. Slower for big files, but always works. */
async function createInPageTransport(): Promise<EngineTransport> {
  const { EngineSession } = await import('@jsonexcel/engine');
  const session = new EngineSession();
  const transport: EngineTransport = {
    onmessage: null,
    onerror: null,
    terminate: () => session.clear(),
    postMessage({ id, request }) {
      setTimeout(() => {
        let reply: WorkerReply;
        try {
          reply = { id, ok: true, result: session.handle(request) };
        } catch (error) {
          reply = { id, ok: false, error: describe(error) };
        }
        transport.onmessage?.({ data: reply } as MessageEvent<WorkerReply>);
      });
    },
  };
  return transport;
}

/** The message a page shows; the browser's own wording for a stack overflow means nothing to users. */
export function plainMessage(error: { name: string; message: string }): string {
  if (error.name === 'RangeError' && /call stack/i.test(error.message)) {
    return 'This document is nested too deeply for this tool (thousands of levels inside each other). The JSON or XML Validator shows how deep it goes.';
  }
  return error.message;
}

function describe(error: unknown): { name: string; message: string } {
  return error instanceof Error
    ? { name: error.name, message: error.message }
    : { name: 'Error', message: 'Unexpected error' };
}
