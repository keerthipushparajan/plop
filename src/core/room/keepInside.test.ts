import { describe, expect, it } from 'vitest';
import type { Point } from './geometry';
import { copySpot, keepInside, settle } from './keepInside';
import { newPlacement, wallGaps, type Footprint } from './products';
import type { RoomShape } from './schema';

// A room 4200 × 3600: x 0 to 4200, y 0 down to -3600.
const room: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
// L-shape: the notch is the top right, x over 3000 and y above -2000.
const ell: RoomShape = { kind: 'l-shape', wallsMm: [3000, 2000, 2000, 2000, 5000, 4000] };
const sofa: Footprint = { widthMm: 2000, depthMm: 900, round: false };
const stool: Footprint = { widthMm: 400, depthMm: 400, round: true };
const inWalls = (shape: RoomShape, at: Point, turn: number, f: Footprint) => (wallGaps(shape, at, turn, f)[0]?.mm ?? 0) > -1.1;

describe('PLACE-02.7 products stop at the walls', () => {
  it('PLACE-02.7 leaves a product alone while it is inside', () => {
    expect(keepInside(room, [2100, -1800], 0, sofa)).toEqual([2100, -1800]);
    expect(keepInside(room, [1000, -450], 0, sofa)).toEqual([1000, -450]);
  });

  it('PLACE-02.7 stops flush against a wall, however far past it is dragged, and slides along it', () => {
    expect(keepInside(room, [2100, 50], 0, sofa)).toEqual([2100, -450]);
    expect(keepInside(room, [2500, 90000], 0, sofa)).toEqual([2500, -450]);
    expect(keepInside(room, [9000, -1800], 0, sofa)).toEqual([3200, -1800]);
    expect(keepInside(room, [9000, 9000], 0, sofa)).toEqual([3200, -450]);
    expect(keepInside(room, [-50, -3700], 0, stool)).toEqual([200, -3400]);
  });

  it('PLACE-02.7 a turned product stops where its corner touches', () => {
    const [x, y] = keepInside(room, [2100, 500], 45, sofa);
    expect(x).toBeCloseTo(2100, 0);
    expect(y).toBeCloseTo(-(1000 + 450) * Math.SQRT1_2, 0);
    expect(keepInside(room, [2100, 0], 90, sofa)).toEqual([2100, -1000]);
  });

  it('PLACE-02.7 goes round the inside corner of an L-shape and never into the notch', () => {
    expect(keepInside(ell, [3100, -500], 0, stool)[0]).toBeCloseTo(2800, 0);
    expect(keepInside(ell, [4000, -1900], 0, stool)[1]).toBeCloseTo(-2200, 0);
    for (let x = -500; x <= 5500; x += 250) for (let y = 500; y >= -4500; y -= 250) for (const turn of [0, 30, 90]) for (const f of [sofa, stool]) {
      const at = keepInside(ell, [x, y], turn, f);
      expect(inWalls(ell, at, turn, f), `${x},${y} turned ${turn}`).toBe(true);
      // Settled once, it stays put.
      const again = keepInside(ell, at, turn, f);
      expect(Math.hypot(again[0] - at[0], again[1] - at[1])).toBeLessThan(0.2);
    }
  });

  it('PLACE-02.7 a product bigger than the room keeps its middle inside', () => {
    const [x, y] = keepInside(room, [9000, -1800], 0, { widthMm: 5000, depthMm: 500, round: false });
    expect(x).toBeLessThanOrEqual(4200);
    expect(y).toBe(-1800);
  });

  it('PLACE-02.7 an open side has no wall: a product can stand half across it, not further', () => {
    const open: RoomShape = { kind: 'walls', drawn: false, openSide: true, walls: [{ lengthMm: 4000, cornerDeg: 90 }, { lengthMm: 3000, cornerDeg: 90 }, { lengthMm: 4000, cornerDeg: 90 }] };
    expect(keepInside(open, [100, -1500], 0, stool)).toEqual([100, -1500]);
    expect(keepInside(open, [-900, -1500], 0, stool)[0]).toBeCloseTo(0, 0);
    expect(keepInside(open, [3950, -1500], 0, stool)[0]).toBeCloseTo(3800, 0);
  });

  it('PLACE-02.7 settle keeps wall things flush and hanging things inside', () => {
    const base = newPlacement('p', 'lib', room, []);
    expect(settle(room, { ...base, mount: 'ceiling', fromFloorMm: 1800, xMm: 5000, yMm: -100 }, stool)).toMatchObject({ xMm: 4000, yMm: -200, fromFloorMm: 1800 });
    expect(settle(room, { ...base, mount: 'wall', xMm: 1000, yMm: 700 }, { widthMm: 600, depthMm: 40, round: false })).toMatchObject({ xMm: 1000, yMm: -20 });
  });

  it('PLACE-06.1 a copy steps to the side where there is room', () => {
    const base = newPlacement('p', 'lib', room, []);
    expect(copySpot(room, base, stool)).toMatchObject({ xMm: 2200, yMm: -1900 });
    // In the bottom right corner the copy steps back along the wall it stands against.
    expect(copySpot(room, { ...base, xMm: 4000, yMm: -3400 }, stool)).toMatchObject({ xMm: 3900, yMm: -3400 });
    // A mirror's copy stays on its wall.
    expect(copySpot(room, { ...base, mount: 'wall', xMm: 1000, yMm: -20 }, { widthMm: 600, depthMm: 40, round: false })).toMatchObject({ xMm: 1100, yMm: -20 });
  });
});
