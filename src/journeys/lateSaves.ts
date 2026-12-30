import { registerPendingSave } from './pendingSaves';

// Typing a price sends a change for every key. The screen follows at once; the disk is written
// when the typing pauses (APP-03.1), or straight away on Ctrl+S, on closing the box and before
// anything reads the files.

const PAUSE_MS = 400;
const waiting = new Map<string, { timer: ReturnType<typeof setTimeout>; save: () => Promise<void> }>();

/** Runs `save` once `key` has been quiet for a moment; a newer one for the same key replaces it. */
export function saveSoon(key: string, save: () => Promise<void>): void {
  clearTimeout(waiting.get(key)?.timer);
  waiting.set(key, { save, timer: setTimeout(() => { waiting.delete(key); void save(); }, PAUSE_MS) });
}

export async function flushLateSaves(): Promise<void> {
  const now = [...waiting.values()];
  waiting.clear();
  now.forEach((w) => clearTimeout(w.timer));
  await Promise.all(now.map((w) => w.save()));
}
registerPendingSave(flushLateSaves);
