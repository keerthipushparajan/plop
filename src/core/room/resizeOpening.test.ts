import { describe, expect, it } from 'vitest';
import { newOpening } from './items';
import { resizeOpening } from './resizeOpening';
import type { Opening, RoomShape } from './schema';

const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const win: Opening = { ...newOpening('w', 'window', rect), wall: 0, fromCornerMm: 1000, widthMm: 1500, sillMm: 900, heightMm: 1200 };
const door: Opening = { ...newOpening('d', 'door', rect), wall: 0, fromCornerMm: 3000, widthMm: 900, heightMm: 2100 };
const room = { shape: rect, ceilingMm: 2700, openings: [win, door], fixed: [], sockets: [] };
const L = { across: 'left' as const, up: null }, R = { across: 'right' as const, up: null }, T = { across: null, up: 'top' as const }, B = { across: null, up: 'bottom' as const };
const pull = (id: string, edges: Parameters<typeof resizeOpening>[2], along: number, height: number, r = room) => resizeOpening(r, id, edges, along, height).openings.find((o) => o.id === id)!;

describe('OPEN-06 resize by dragging the sides', () => {
  it('OPEN-06.1 each side moves alone, in 10 mm steps, and the opposite side stays', () => {
    expect(pull('w', L, 803, 0)).toEqual({ ...win, fromCornerMm: 800, widthMm: 1700 });
    expect(pull('w', R, 2204, 0)).toEqual({ ...win, widthMm: 1200 });
    expect(pull('w', T, 0, 2298)).toEqual({ ...win, heightMm: 1400 });
    expect(pull('w', B, 0, 501)).toEqual({ ...win, sillMm: 500, heightMm: 1600 });
    expect(pull('w', { across: 'right', up: 'top' }, 2600, 2300)).toEqual({ ...win, widthMm: 1600, heightMm: 1400 });
  });

  it('OPEN-06.2 it stops at the wall ends, the floor, the ceiling and its neighbour', () => {
    expect(pull('w', L, -500, 0)).toMatchObject({ fromCornerMm: 0, widthMm: 2500 });
    expect(pull('w', R, 3600, 0)).toMatchObject({ fromCornerMm: 1000, widthMm: 2000 });
    expect(pull('d', L, 100, 0)).toMatchObject({ fromCornerMm: 2500, widthMm: 1400 });
    expect(pull('d', R, 4190, 0)).toMatchObject({ widthMm: 1200 });
    expect(pull('w', T, 0, 9999)).toMatchObject({ sillMm: 900, heightMm: 1800 });
    expect(pull('w', B, 0, 20)).toMatchObject({ sillMm: 0, heightMm: 2100 });
  });

  it('OPEN-06.2 a side dragged past the opposite one stops at 100 mm', () => {
    expect(pull('w', L, 9999, 0)).toMatchObject({ fromCornerMm: 2400, widthMm: 100 });
    expect(pull('w', R, 0, 0)).toMatchObject({ fromCornerMm: 1000, widthMm: 100 });
    expect(pull('w', T, 0, 0)).toMatchObject({ sillMm: 900, heightMm: 100 });
    expect(pull('w', B, 0, 9999)).toMatchObject({ sillMm: 2000, heightMm: 100 });
  });

  it('OPEN-06.2 a door stays on the floor', () => {
    expect(pull('d', B, 0, 800)).toEqual(door);
    expect(pull('d', T, 0, 2400)).toMatchObject({ sillMm: 0, heightMm: 2400 });
  });

  it('OPEN-06.1 the other things in the room stay as they were, and an unknown one changes nothing', () => {
    expect(resizeOpening(room, 'w', R, 2200, 0).openings[1]).toBe(door);
    expect(resizeOpening(room, 'x', R, 2200, 0)).toBe(room);
  });
});
