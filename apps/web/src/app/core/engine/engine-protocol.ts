import type { EngineRequest } from '@jsonexcel/engine';

/** Page → worker. */
export interface WorkerMessage {
  id: number;
  request: EngineRequest;
}

/** Worker → page. */
export type WorkerReply =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: { name: string; message: string } };

export class EngineError extends Error {
  constructor(name: string, message: string) {
    super(message);
    this.name = name;
  }
}
