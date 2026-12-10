import { describe, expect, it } from 'vitest';
import { canRedo, canUndo, HISTORY_LIMIT, redo, run, startHistory, undo, undoLabel } from './history';

const add = (n: number) => ({ label: `add ${n}`, apply: (s: number) => s + n });

describe('APP-02 undo and redo', () => {
  it('APP-02.1 undoes and redoes a change exactly', () => {
    let h = run(startHistory(1), add(2));
    expect(h.present).toBe(3);
    h = undo(h);
    expect(h.present).toBe(1);
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toBe(3);
    expect(canRedo(h)).toBe(false);
  });

  it('APP-02.1 keeps at least 200 steps', () => {
    let h = startHistory(0);
    for (let i = 0; i < HISTORY_LIMIT + 50; i += 1) h = run(h, add(1));
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(200);
    for (let i = 0; i < HISTORY_LIMIT; i += 1) h = undo(h);
    expect(h.present).toBe(50);
    expect(canUndo(h)).toBe(false);
  });

  it('a new change clears what could be redone', () => {
    let h = undo(run(startHistory(0), add(1)));
    h = run(h, add(5));
    expect(canRedo(h)).toBe(false);
    expect(h.present).toBe(5);
  });

  it('a change that changes nothing adds no step', () => {
    const h = run(startHistory(4), add(0));
    expect(canUndo(h)).toBe(false);
  });

  it('names what Undo would take back', () => {
    expect(undoLabel(run(startHistory(0), add(3)))).toBe('add 3');
    expect(undoLabel(startHistory(0))).toBeNull();
  });

  it('undo and redo with nothing to do are harmless', () => {
    const h = startHistory(7);
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });
});
