import { useCallback, useEffect, useRef, useState } from 'react';

// APP-02.5: undo and redo while adding a room. The add-a-room steps keep their own plain state
// (not a saved room yet), so this history keeps snapshots of it. Quick changes in a row (typing
// a number, dragging a wall) count as one step: a step ends after a short pause.

/** A pause this long ends one undo step. */
export const STEP_PAUSE_MS = 600;
const LIMIT = 200;

export function useStepsHistory<T>(state: T, restore: (snapshot: T) => void) {
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const last = useRef(state);
  const restoring = useRef(false);
  const open = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [, bump] = useState(0);

  useEffect(() => {
    if (Object.is(state, last.current)) return;
    if (restoring.current) { restoring.current = false; last.current = state; return; }
    if (!open.current) {
      past.current = [...past.current, last.current].slice(-LIMIT);
      future.current = [];
      open.current = true;
      bump((n) => n + 1);
    }
    last.current = state;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { open.current = false; }, STEP_PAUSE_MS);
  }, [state]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = useCallback((from: React.MutableRefObject<T[]>, to: React.MutableRefObject<T[]>) => {
    const target = from.current.at(-1);
    if (target === undefined) return;
    clearTimeout(timer.current);
    open.current = false;
    from.current = from.current.slice(0, -1);
    to.current = [...to.current, last.current];
    restoring.current = true;
    last.current = target;
    restore(target);
    bump((n) => n + 1);
  }, [restore]);

  return {
    undo: useCallback(() => go(past, future), [go]),
    redo: useCallback(() => go(future, past), [go]),
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}
