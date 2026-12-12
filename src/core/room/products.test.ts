import { describe, expect, it } from 'vitest';
import { duplicatePlacement, footprintCorners, fromCentre, newPlacement, reach, roomCentre, snapPlacement, tidyTurn, wallGaps } from './products';
import type { RoomShape } from './schema';

// A 4200 × 3600 room: corner A at (0, 0), so it spans x 0..4200 and y -3600..0. Centre (2100, -1800).
const room: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const sofa = { widthMm: 2000, depthMm: 900, round: false };

describe('PLACE products in the room', () => {
  it('PLACE-02.0 positions are measured from the centre of the room', () => {
    expect(roomCentre(room)).toEqual([2100, -1800]);
    expect(fromCentre(room, [2550, -1850])).toEqual([450, -50]);
  });

  it('PLACE-01.1 a new product lands in the middle, the next one a little along', () => {
    const a = newPlacement('a', 'sofa', room, []);
    expect([a.xMm, a.yMm, a.turnDeg, a.fromFloorMm]).toEqual([2100, -1800, 0, 0]);
    const b = newPlacement('b', 'sofa', room, [a]);
    expect([b.xMm, b.yMm]).toEqual([2250, -1950]);
  });

  it('PLACE-03.1 turning reshapes the footprint; angles stay between 0 and 360', () => {
    const turned = footprintCorners([0, 0], 90, sofa).map(([x, y]) => [Math.round(x), Math.round(y)]);
    expect(turned).toEqual(expect.arrayContaining([[450, -1000], [-450, 1000]]));
    expect(reach(90, sofa, [1, 0])).toBeCloseTo(450);
    expect(reach(0, { widthMm: 400, depthMm: 400, round: true }, [Math.SQRT1_2, Math.SQRT1_2])).toBeCloseTo(200);
    expect(tidyTurn(-15)).toBe(345);
    expect(tidyTurn(375)).toBe(15);
  });

  it('PLACE-02.2 gaps to the walls ahead, nearest first; negative means through the wall', () => {
    const gaps = wallGaps(room, [2100, -500], 0, sofa);
    expect(gaps[0]).toEqual({ wall: 'A', mm: 50 });
    expect(gaps.find((g) => g.wall === 'C')!.mm).toBe(2650);
    expect(wallGaps(room, [2100, -300], 0, sofa)[0]!.mm).toBe(-150);
  });

  it('PLACE-02.1 snaps flush to a nearby wall, and into a corner; far from walls it snaps to the centre lines', () => {
    expect(snapPlacement(room, [2333, -520], 0, sofa).at).toEqual([2330, -450]);
    const corner = snapPlacement(room, [1060, -520], 0, sofa);
    expect(corner.at).toEqual([1000, -450]);
    expect(corner.snapped).toEqual(['wall A', 'wall D']);
    expect(snapPlacement(room, [2120, -1790], 0, sofa).at).toEqual([2100, -1800]);
    expect(snapPlacement(room, [1500, -1200], 0, sofa).snapped).toEqual([]);
  });

  it('PLACE-06.1 duplicate places a copy 100 mm away, unlocked', () => {
    const a = { ...newPlacement('a', 'sofa', room, []), locked: true };
    expect(duplicatePlacement('b', a)).toMatchObject({ id: 'b', xMm: 2200, yMm: -1900, locked: false, productId: 'sofa' });
  });
});
