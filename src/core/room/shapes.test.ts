import { describe, expect, it } from 'vitest';
import { areaMm2, floorOutline, outline } from './geometry';
import { asWallByWall, closeGap, crossingWalls, interiorAngle, lShapeMismatch, shapeProblem, startShape } from './shapes';
import type { RoomShape } from './schema';

type Walls = Extract<RoomShape, { kind: 'walls' }>;
const ww = (list: [number, number][]): Walls => ({ kind: 'walls', drawn: false, walls: list.map(([lengthMm, cornerDeg]) => ({ lengthMm, cornerDeg })) });

describe('ROOM-02 L-shaped rooms', () => {
  it('ROOM-02.1 the six walls must add up: E = A + C and F = B + D', () => {
    expect(lShapeMismatch([3000, 1500, 2000, 2000, 5000, 3500])).toEqual([]);
    expect(lShapeMismatch([3000, 1500, 2000, 2000, 4900, 3500])).toEqual([0, 2, 4]);
    expect(lShapeMismatch([3000, 1500, 2000, 2000, 5000, 3600])).toEqual([1, 3, 5]);
    expect(shapeProblem({ kind: 'l-shape', wallsMm: [3000, 1500, 2000, 2000, 4900, 3500] })).toEqual({ kind: 'l-sides', walls: [0, 2, 4] });
  });
  it('starts as an L with the notch out of the top-right corner, sides adding up', () => {
    const l = startShape('l-shape', 4200, 3600);
    expect(l).toEqual({ kind: 'l-shape', wallsMm: [2520, 1440, 1680, 2160, 4200, 3600] });
    expect(areaMm2(l)).toBe(4200 * 3600 - 1680 * 1440);
  });
});

describe('ROOM-03 wall-by-wall rooms', () => {
  it('ROOM-03.1 three walls make a triangle; 90° corners make a rectangle', () => {
    expect(outline(ww([[3000, 60], [3000, 60], [3000, 60]])).gapMm).toBeLessThan(0.01);
    expect(shapeProblem(ww([[4000, 90], [3000, 90], [4000, 90], [3000, 90]]))).toBeNull();
  });
  it('a rectangle or L turns into the same walls and angles', () => {
    const l = startShape('l-shape', 4200, 3600);
    const w = asWallByWall(l) as Walls;
    expect(w.walls.map((x) => x.lengthMm)).toEqual([2520, 1440, 1680, 2160, 4200, 3600]);
    expect(w.walls.map((x) => x.cornerDeg)).toEqual([90, 270, 90, 90, 90, 90]);
    expect(areaMm2(w)).toBeCloseTo(areaMm2(l), 3);
  });
  it('measures inside angles, including the 270° inside corner of an L', () => {
    const { corners } = outline(startShape('l-shape', 4200, 3600));
    expect(interiorAngle(corners, 2)).toBeCloseTo(270);
    expect(interiorAngle(corners, 0)).toBeCloseTo(90);
  });
  it('ROOM-03.3 a gap of 20 mm or less can be closed by stretching the last wall', () => {
    const open = ww([[4000, 90], [3000, 90], [4000, 90], [2985, 90]]);
    expect(shapeProblem(open)).toEqual({ kind: 'gap-small', gapMm: expect.closeTo(15, 3) });
    const fixed = closeGap(open);
    expect(fixed.walls[3]!.lengthMm).toBe(3000);
    expect(outline(fixed).gapMm).toBeLessThan(0.5);
    expect(shapeProblem(fixed)).toBeNull();
  });
  it('ROOM-03.3 a bigger gap must be fixed by the person', () => {
    expect(shapeProblem(ww([[4000, 90], [3000, 90], [4000, 90], [2500, 90]]))).toEqual({ kind: 'gap-big', gapMm: expect.closeTo(500, 3) });
  });
  it('ROOM-03.3 while there is a gap, the floor runs along every wall and back across the gap (not cut short)', () => {
    // Keerthi's entry space: three walls, square corners, a 1.42 m gap.
    const entry = ww([[2040, 90], [1270, 90], [2680, 90]]);
    expect(floorOutline(entry)).toHaveLength(4);
    expect(areaMm2(entry)).toBeCloseTo(((2040 + 2680) / 2) * 1270, -2);
    expect(floorOutline(ww([[4000, 90], [3000, 90], [4000, 90], [3000, 90]]))).toHaveLength(4);
  });
  it('ROOM-03.7 an open side is no problem; without it the gap must be fixed', () => {
    const entry = ww([[2040, 90], [1270, 90], [2680, 90]]);
    expect(shapeProblem(entry)?.kind).toBe('gap-big');
    expect(shapeProblem({ ...entry, openSide: true })).toBeNull();
    // A tiny gap is still a small gap to close, even when marked open.
    expect(shapeProblem({ ...ww([[4000, 90], [3000, 90], [4000, 90], [2990, 90]]), openSide: true })?.kind).toBe('gap-small');
  });
  it('ROOM-03.4 walls cannot cross', () => {
    // A bow-tie: the walk closes but two walls cross in the middle.
    const pts: [number, number][] = [[0, 0], [4000, 0], [0, -3000], [4000, -3000]];
    const bow = ww(pts.map((p, i) => {
      const q = pts[(i + 1) % 4]!;
      return [Math.hypot(q[0] - p[0], q[1] - p[1]), interiorAngle(pts, (i + 1) % 4)];
    }));
    expect(outline(bow).gapMm).toBeLessThan(1);
    expect(crossingWalls(bow)).not.toBeNull();
    expect(crossingWalls(ww([[4000, 90], [3000, 90], [4000, 90], [3000, 90]]))).toBeNull();
  });
});
