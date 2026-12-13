import { describe, expect, it } from 'vitest';
import { outline, walls } from './geometry';
import { moveWall } from './moveWall';
import type { RoomShape } from './schema';

type Walls = Extract<RoomShape, { kind: 'walls' }>;
const ww = (list: [number, number][]): Walls => ({ kind: 'walls', drawn: false, walls: list.map(([lengthMm, cornerDeg]) => ({ lengthMm, cornerDeg })) });
const lengths = (s: RoomShape | null) => (s as Walls).walls.map((w) => Math.round(w.lengthMm));

describe('ROOM-03.6 drag a wall in the add-a-room plan', () => {
  it('a rectangle: moving wall B in makes the room shorter; wall A in makes it narrower', () => {
    const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
    expect(moveWall(rect, 1, 200)).toEqual({ kind: 'rectangle', lengthMm: 4000, widthMm: 3600 });
    expect(moveWall(rect, 0, -300)).toEqual({ kind: 'rectangle', lengthMm: 4200, widthMm: 3900 });
  });

  it('a closed room: the walls either side change, angles stay, it still closes', () => {
    const room = ww([[4000, 90], [3000, 90], [4000, 90], [3000, 90]]);
    const moved = moveWall(room, 1, 500)!;
    expect(lengths(moved)).toEqual([3500, 3000, 3500, 3000]);
    expect(outline(moved).gapMm).toBeLessThan(0.5);
  });

  it('a slanted neighbour: the corner slides along it', () => {
    // A trapezium: wall B leans in.
    const room = ww([[3000, 90], [2000, 90], [4000, 63.43494882], [2236.0679775, 116.56505118]]);
    expect(outline(room).gapMm).toBeLessThan(1);
    const moved = moveWall(room, 0, 500)!;
    expect(outline(moved).gapMm).toBeLessThan(1);
    expect(lengths(moved)[1]).toBe(1500);
  });

  it('Keerthi\'s entry space with an open side: sliding the far wall changes the walls either side', () => {
    const entry = ww([[2040, 90], [1270, 90], [2680, 90]]);
    const moved = moveWall(entry, 1, 300)!;
    expect(lengths(moved)).toEqual([1740, 1270, 2380]);
    expect(walls(moved)).toHaveLength(3);
  });

  it('refuses moves that leave a wall too short, and L-shapes', () => {
    expect(moveWall({ kind: 'rectangle', lengthMm: 4200, widthMm: 3600 }, 1, 4150)).toBeNull();
    expect(moveWall({ kind: 'l-shape', wallsMm: [3000, 1500, 2000, 2000, 5000, 3500] }, 0, 100)).toBeNull();
  });
});
