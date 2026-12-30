import { describe, expect, it } from 'vitest';
import type { ShownProduct } from '../room/products';
import type { FixedFeature, RoomShape } from '../room/schema';
import { insideView, pictureSize, sideOf, type RevealView } from './view';

const shape: RoomShape = { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 };
const room = { shape, ceilingMm: 2400, fixed: [] as FixedFeature[] };
/** Looking in from well outside, towards wall a (the top of the plan). */
const outside: RevealView = { at: [2000, -9000, 1500], to: [2000, -1500, 1500], fov: 50 };
const thing = (o: Partial<ShownProduct>) => ({ id: 'x', name: 'x', xMm: 0, yMm: 0, fromFloorMm: 0, turnDeg: 0, widthMm: 600, depthMm: 600, heightMm: 2000, shape: 'box', category: 'Storage', round: false, flat: false, pictures: {}, ...o }) as ShownProduct;

describe('where the reveal looks from', () => {
  it('REND-04.9 knows inside from outside', () => {
    expect(sideOf(room, [2000, -1500, 1500])).toBe('inside');
    expect(sideOf(room, [2000, -9000, 1500])).toBe('outside');
    // Over the ceiling, looking down.
    expect(sideOf(room, [2000, -1500, 5000])).toBe('outside');
  });

  it('REND-04.9 stepping inside stands at the back of the room at eye height, facing the same way', () => {
    const v = insideView(room, [], outside);
    expect(sideOf(room, v.at)).toBe('inside');
    expect(Math.abs(v.at[0] - 2000)).toBeLessThanOrEqual(50);
    expect(Math.abs(v.at[1] + 2750)).toBeLessThanOrEqual(50);
    expect(v.at[2]).toBe(1500);
    expect(v.to[0]).toBeCloseTo(v.at[0], 3);
    expect(v.to[1]).toBeGreaterThan(v.at[1]);
  });

  it('REND-04.9 stands clear of tall furniture and built-in cupboards, but not of a low table', () => {
    const wardrobe = thing({ xMm: 2000, yMm: -2700 });
    const v = insideView(room, [wardrobe], outside);
    expect(Math.abs(v.at[0] - 2000) >= 640 || Math.abs(v.at[1] + 2700) >= 640).toBe(true);
    const low = insideView(room, [thing({ xMm: 2000, yMm: -2700, heightMm: 450 })], outside);
    expect(Math.abs(low.at[1] + 2750)).toBeLessThanOrEqual(50);
    const cupboard = { id: 'c', kind: 'cupboard', wall: 2, fromCornerMm: 0, widthMm: 4000, depthMm: 600, heightMm: 2200, fromFloorMm: 0, outMm: 0, locked: true, hidden: false } as unknown as FixedFeature;
    expect(insideView({ ...room, fixed: [cupboard] }, [], outside).at[1]).toBeGreaterThan(-2060);
  });

  it('REND-04.9 always stands in the room, for l-shaped, tiny and full rooms, and looking straight down', () => {
    const l: RoomShape = { kind: 'l-shape', wallsMm: [2000, 2000, 2000, 2000, 4000, 4000] };
    for (const to of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      expect(sideOf({ shape: l, ceilingMm: 2400 }, insideView({ ...room, shape: l }, [], { at: [0, 0, 1500], to: [to[0], to[1] === 0 ? 0 : to[1] * 100, 1500], fov: 50 }).at)).toBe('inside');
    }
    const tiny: RoomShape = { kind: 'rectangle', lengthMm: 400, widthMm: 400 };
    expect(sideOf({ shape: tiny, ceilingMm: 2400 }, insideView({ ...room, shape: tiny }, [], outside).at)).toBe('inside');
    expect(sideOf(room, insideView(room, [thing({ xMm: 2000, yMm: -1500, widthMm: 4000, depthMm: 3000 })], outside).at)).toBe('inside');
    const down = insideView(room, [], { at: [2000, -1500, 9000], to: [2000, -1500, 0], fov: 50 });
    expect(down.to[1]).toBeGreaterThan(down.at[1]);
  });

  it('REND-04.9 in a hallway it looks along the room instead of at a wall right in front', () => {
    const hall: RoomShape = { kind: 'rectangle', lengthMm: 3000, widthMm: 1200 };
    const v = insideView({ ...room, shape: hall }, [], { at: [1500, -9000, 1500], to: [1500, -600, 1500], fov: 50 });
    expect(Math.abs(v.to[0] - v.at[0])).toBeGreaterThan(800);
    expect(Math.abs(v.at[0] - 1500)).toBeGreaterThan(900);
  });

  it('REND-04.9 with a side left open it looks in through that side, never out of it', () => {
    // Three walls round a small entry: a, b and c, open on the left.
    const entry: RoomShape = { kind: 'walls', walls: [{ lengthMm: 2000, cornerDeg: 90 }, { lengthMm: 1200, cornerDeg: 90 }, { lengthMm: 2000, cornerDeg: 90 }] } as RoomShape;
    for (const from of [[1000, -9000], [1000, 9000]] as const) {
      const v = insideView({ ...room, shape: entry }, [], { at: [from[0], from[1], 1500], to: [1000, -600, 1500], fov: 50 });
      expect(v.to[0]).toBeGreaterThan(v.at[0] + 500);
      expect(v.at[0]).toBeLessThan(0);
      expect(v.at[0]).toBeGreaterThan(-1200);
    }
  });

  it('REND-04.12 the picture keeps the view\'s own shape', () => {
    expect(pictureSize({ width: 900, height: 704 }, 1280)).toEqual({ width: 1280, height: 1001 });
    expect(pictureSize({ width: 300, height: 600 }, 900)).toEqual({ width: 450, height: 900 });
  });
});
