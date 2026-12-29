import { describe, expect, it } from 'vitest';
import { newCurtain } from './curtain';
import { newOpening, openingProblem } from './items';
import { copyOpening, pasteOpening, withPasted } from './pasteOpening';
import type { Curtain, Opening, RoomShape } from './schema';

const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const door: Opening = { ...newOpening('d', 'door', rect), wall: 2, fromCornerMm: 300, hinge: 'right', swing: 'out', glass: true };
const roomWith = (openings: Opening[], curtains: Record<string, Curtain> = {}, shape = rect) => ({ shape, ceilingMm: 2700, openings, curtains });

describe('OPEN-05 copy and paste doors and windows', () => {
  it('OPEN-05.1 / 05.2 the copy is just like it, beside it on the same wall', () => {
    const room = roomWith([door]);
    expect(pasteOpening(room, copyOpening(room, 'd')!, 'new')).toEqual({ ...door, id: 'new', fromCornerMm: 1300 });
  });

  it('OPEN-05.1 its curtain comes too, and changing one leaves the other', () => {
    const room = roomWith([door], { d: newCurtain('linen') });
    const copy = copyOpening(room, 'd')!;
    const next = withPasted(room, pasteOpening(room, copy, 'new')!, copy.curtain);
    expect(next.curtains).toEqual({ d: newCurtain('linen'), new: newCurtain('linen') });
    expect(next.openings.map((o) => o.id)).toEqual(['d', 'new']);
  });

  it('OPEN-05.2 a chosen wall gets it, at the same distance from the corner when that is free', () => {
    const room = roomWith([door]);
    expect(pasteOpening(room, copyOpening(room, 'd')!, 'new', 1)).toMatchObject({ wall: 1, fromCornerMm: 300 });
  });

  it('OPEN-05.2 / 05.3 pasting again and again fills the walls without overlaps, then stops', () => {
    let room = roomWith([door]);
    const copy = copyOpening(room, 'd')!;
    for (let i = 0; i < 40; i += 1) {
      const next = pasteOpening(room, copy, `n${i}`);
      if (!next) break;
      expect(openingProblem(room, next)).toBeNull();
      room = withPasted(room, next);
    }
    expect(new Set(room.openings.map((o) => o.wall)).size).toBe(4);
    expect(room.openings.length).toBeGreaterThanOrEqual(12);
    expect(pasteOpening(room, copy, 'x')).toBeNull();
  });

  it('OPEN-05.4 a locked or hidden one gives a free, visible copy; it can be pasted after the original is gone', () => {
    const copy = copyOpening(roomWith([{ ...door, locked: true, hidden: true }]), 'd')!;
    expect(pasteOpening(roomWith([]), copy, 'new')).toMatchObject({ locked: false, hidden: false, wall: 2 });
    expect(copyOpening(roomWith([]), 'd')).toBeNull();
  });
});
