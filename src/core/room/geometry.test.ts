import { describe, expect, it } from 'vitest';
import { areaMm2, onWall, outline, wallLetter, walls } from './geometry';
import { unusualCeiling, unusualWall, withWallLength } from './rules';
import type { RoomShape } from './schema';

const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };

describe('ROOM-01 rectangle room', () => {
  it('ROOM-01.1 a 4200 × 3600 room has exactly those wall lengths, A to D clockwise', () => {
    const ws = walls(rect);
    expect(ws.map((w) => w.lengthMm)).toEqual([4200, 3600, 4200, 3600]);
    expect(ws.map((w) => wallLetter(w.index))).toEqual(['A', 'B', 'C', 'D']);
    expect(areaMm2(rect)).toBe(4200 * 3600);
  });

  it('wall A is the top wall and the room lies below it (y up on the plan)', () => {
    const [a] = walls(rect);
    expect(a!.start).toEqual([0, 0]);
    expect(a!.end).toEqual([4200, 0]);
    expect(a!.inward[1]).toBeCloseTo(-1);
  });

  it('measures "from the corner" from the left-hand corner facing the wall from inside', () => {
    const ws = walls(rect);
    // Wall B is the right-hand wall; facing it from inside, its left corner is the top one.
    expect(onWall(ws[1]!, 300)).toEqual([4200, -300]);
    // Wall C is the bottom wall; facing it from inside, its left corner is bottom-right.
    expect(onWall(ws[2]!, 300)[0]).toBeCloseTo(3900);
  });

  it('ROOM-01.2 flags unusual sizes without blocking them', () => {
    expect(unusualWall(499)).toBe(true);
    expect(unusualWall(500)).toBe(false);
    expect(unusualWall(50_001)).toBe(true);
    expect(unusualCeiling(1799)).toBe(true);
    expect(unusualCeiling(2400)).toBe(false);
    expect(unusualCeiling(10_001)).toBe(true);
  });

  it('handles a tiny and a huge rectangle', () => {
    expect(areaMm2({ kind: 'rectangle', lengthMm: 100, widthMm: 100 })).toBe(10_000);
    expect(walls({ kind: 'rectangle', lengthMm: 100_000, widthMm: 1 })[0]!.lengthMm).toBe(100_000);
  });
});

describe('ROOM-05.1 typing a new wall length', () => {
  it('moves opposite walls of a rectangle together so corners stay square', () => {
    expect(withWallLength(rect, 2, 5000)).toEqual({ kind: 'rectangle', lengthMm: 5000, widthMm: 3600 });
    expect(withWallLength(rect, 3, 3000)).toEqual({ kind: 'rectangle', lengthMm: 4200, widthMm: 3000 });
  });

  it('keeps an L-shape adding up', () => {
    const l: RoomShape = { kind: 'l-shape', wallsMm: [2600, 1200, 1600, 2400, 4200, 3600] };
    const next = withWallLength(l, 0, 3000);
    expect(next.kind === 'l-shape' && next.wallsMm[4]).toBe(4600);
  });
});

describe('other shapes', () => {
  it('draws an L-shape with six walls', () => {
    const l: RoomShape = { kind: 'l-shape', wallsMm: [2600, 1200, 1600, 2400, 4200, 3600] };
    expect(walls(l).map((w) => Math.round(w.lengthMm))).toEqual([2600, 1200, 1600, 2400, 4200, 3600]);
    expect(areaMm2(l)).toBe(4200 * 3600 - 1600 * 1200);
  });

  it('walks a wall-by-wall room and reports a gap when it does not close', () => {
    const square: RoomShape = { kind: 'walls', drawn: false, walls: [4000, 3000, 4000, 3000].map((lengthMm) => ({ lengthMm, cornerDeg: 90 })) };
    expect(outline(square).gapMm).toBeCloseTo(0);
    const open: RoomShape = { kind: 'walls', drawn: false, walls: [4000, 3000, 4000, 2990].map((lengthMm) => ({ lengthMm, cornerDeg: 90 })) };
    expect(outline(open).gapMm).toBeCloseTo(10);
  });

  it('letters walls past Z', () => {
    expect(wallLetter(25)).toBe('Z');
    expect(wallLetter(26)).toBe('AA');
  });
});
