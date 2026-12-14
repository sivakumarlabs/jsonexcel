import { jsonrepair } from 'jsonrepair';

export type RepairResult = { ok: true; text: string; changed: boolean } | { ok: false; message: string };

/**
 * Best-effort automatic repair: quotes, trailing commas, missing commas,
 * comments, Python literals, truncated documents and more. Runs locally.
 */
export function repairJson(text: string): RepairResult {
  try {
    const repaired = jsonrepair(text);
    return { ok: true, text: repaired, changed: repaired !== text };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'This JSON could not be repaired automatically.' };
  }
}
