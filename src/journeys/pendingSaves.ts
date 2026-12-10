// APP-03.1: Ctrl+S saves immediately. Screens that hold a change waiting for autosave
// register how to write it now, and Ctrl+S runs those before telling the disk to settle.

const pending = new Set<() => Promise<void>>();

export function registerPendingSave(save: () => Promise<void>): () => void {
  pending.add(save);
  return () => pending.delete(save);
}

export async function flushPendingSaves(): Promise<void> {
  await Promise.all([...pending].map((save) => save()));
}
