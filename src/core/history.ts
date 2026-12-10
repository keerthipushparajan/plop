// APP-02: undo and redo. Every edit to a design is a command: a small, named change that
// turns one plain-data state into the next (CLAUDE.md 5.4). Because the model is plain data,
// the history keeps the states themselves, which makes undo exact and simple.

export const HISTORY_LIMIT = 200;

export interface Command<T> {
  /** What people see, for example "Change wall B to 3.60 m". */
  label: string;
  apply: (state: T) => T;
}

export interface History<T> {
  past: { state: T; label: string }[];
  present: T;
  future: { state: T; label: string }[];
}

export function startHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

/** Runs a command. A command that changes nothing leaves the history alone. */
export function run<T>(history: History<T>, command: Command<T>, same: (a: T, b: T) => boolean = Object.is): History<T> {
  const next = command.apply(history.present);
  if (same(next, history.present)) return history;
  const past = [...history.past, { state: history.present, label: command.label }];
  return { past: past.slice(Math.max(0, past.length - HISTORY_LIMIT)), present: next, future: [] };
}

export function undo<T>(history: History<T>): History<T> {
  const last = history.past.at(-1);
  if (!last) return history;
  return { past: history.past.slice(0, -1), present: last.state, future: [{ state: history.present, label: last.label }, ...history.future] };
}

export function redo<T>(history: History<T>): History<T> {
  const next = history.future[0];
  if (!next) return history;
  return { past: [...history.past, { state: history.present, label: next.label }], present: next.state, future: history.future.slice(1) };
}

export const canUndo = (h: History<unknown>) => h.past.length > 0;
export const canRedo = (h: History<unknown>) => h.future.length > 0;
/** The label of what Undo would take back, for a tooltip. */
export const undoLabel = (h: History<unknown>) => h.past.at(-1)?.label ?? null;
export const redoLabel = (h: History<unknown>) => h.future[0]?.label ?? null;
