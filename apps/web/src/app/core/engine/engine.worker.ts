/// <reference lib="webworker" />
import { EngineSession, transferablesOf, type EngineRequest } from '@jsonexcel/engine';
import type { WorkerReply, WorkerMessage } from './engine-protocol';

/**
 * Runs the engine off the main thread. The parsed document lives only here,
 * in this tab's memory; nothing is sent anywhere else.
 */
const session = new EngineSession();

addEventListener('message', ({ data }: MessageEvent<WorkerMessage>) => {
  const { id, request } = data;
  let reply: WorkerReply;
  let transfer: Transferable[] = [];
  try {
    const result = session.handle(request as EngineRequest);
    transfer = transferablesOf(result);
    reply = { id, ok: true, result };
  } catch (error) {
    // Only our own error name and message: never the document's content.
    const e = error instanceof Error ? error : new Error('Unexpected error');
    reply = { id, ok: false, error: { name: e.name, message: e.message } };
  }
  postMessage(reply, transfer);
});
