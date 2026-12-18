import { describe, expect, it } from 'vitest';
import { sampleSchema } from '../product/schema';
import { areaOn, fitArea, intoArea, spreadArea, withArea, AREA_START_HEIGHT_MM } from './finishArea';
import { roomAmount } from './finishAmount';
import { paintAreaMm2, wallAreaNetMm2 } from './paint';
import type { Opening, RoomFile, SurfaceFinish, WallArea } from './schema';
import { isSecond, secondShare, cellOf } from './twoTile';
import { layPieces } from './finish';

const zellige: SurfaceFinish = { productId: 'zel', design: 'straight', direction: 'horizontal', second: null };
const room = (openings: Partial<Opening>[] = []): Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'finishes'> => ({
  shape: { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 },
  ceilingMm: 2600,
  openings: openings.map((o, i) => ({ id: `o${i}`, kind: 'window', wall: 0, fromCornerMm: 1000, widthMm: 1000, heightMm: 1000, sillMm: 900, hinge: 'left', swing: 'in', hidden: false, locked: false, ...o })) as Opening[],
  finishes: { walls: {}, areas: [] },
});
const tile = sampleSchema.parse({ kind: 'tile', widthMm: 100, lengthMm: 100, priceFor: 'piece' });
const black = sampleSchema.parse({ kind: 'tile', widthMm: 100, lengthMm: 100, priceFor: 'piece' });

describe('FIN-05 part of a wall', () => {
  it('FIN-05.4 Part of this wall moves the wall\'s tile into a half-wall area, the whole width, from the floor up to 1.2 m', () => {
    const r = room();
    const f = intoArea({ walls: { '0': zellige }, areas: [] }, r, 0, zellige, 'a1');
    expect(f.walls['0']).toBeUndefined();
    expect(areaOn(f, 0)).toEqual({ id: 'a1', wall: 0, fromCornerMm: 0, fromFloorMm: 0, widthMm: 4000, heightMm: AREA_START_HEIGHT_MM, finish: zellige });
    expect(areaOn(f, 1)).toBeUndefined();
  });

  it('FIN-05.4 an area is never bigger than its wall, nor outside it', () => {
    const a: WallArea = { id: 'a', wall: 0, fromCornerMm: 3500, fromFloorMm: 2500, widthMm: 9000, heightMm: 800, finish: zellige };
    expect(fitArea(a, 4000, 2600)).toMatchObject({ widthMm: 4000, fromCornerMm: 0, heightMm: 800, fromFloorMm: 1800 });
    expect(fitArea({ ...a, widthMm: 1, heightMm: 0 }, 4000, 2600)).toMatchObject({ widthMm: 50, heightMm: 50 });
  });

  it('FIN-05.5 This wall spreads the area\'s finish over the whole wall again; taking it off removes the area', () => {
    const f = intoArea({ walls: { '0': zellige }, areas: [] }, room(), 0, zellige, 'a1');
    const back = spreadArea(f, 0);
    expect(back.walls['0']).toEqual(zellige);
    expect(back.areas).toEqual([]);
    expect(withArea(f, 0, undefined).areas).toEqual([]);
  });

  it('FIN-05.6 the area is counted less the window inside it, and the wall\'s own paint leaves it out', () => {
    const r = room([{}]); // window 1 m × 1 m from 0.9 m up, 1 m from the corner
    const f = intoArea(r.finishes, r, 0, zellige, 'a1');
    const area = areaOn(f, 0)!;
    // 4 m × 1.2 m, less the 1 m × 0.3 m of window below 1.2 m.
    expect(wallAreaNetMm2(r, area)).toBe(4000 * 1200 - 1000 * 300);
    expect(paintAreaMm2({ ...r, finishes: f }, { kind: 'wall', index: 0 })).toBe(4000 * 2600 - 1000 * 1000 - (4000 * 1200 - 1000 * 300));
    const a = roomAmount({ ...r, finishes: f }, 'zel', tile, () => tile, 100);
    expect(a.use.areaWalls).toEqual([0]);
    expect(a.pieces).toBe(495); // 450 tiles plus 10%
  });
});

describe('FIN-04.3 two tiles in one design', () => {
  it('FIN-04.4 a checkerboard swaps tile every other piece', () => {
    const pieces = layPieces(400, 400, { w: 100, h: 100 }, 'straight');
    const cell = cellOf({ w: 100, h: 100 }, 'horizontal');
    const at = (x: number, y: number) => isSecond(pieces.find((p) => p.x === x && p.y === y)!, cell, 400, 400, 'checker');
    expect([at(50, 50), at(150, 50), at(50, 150), at(150, 150)]).toEqual([false, true, true, false]);
    expect(secondShare(400, 400, { w: 100, h: 100 }, 'checker')).toBe(0.5);
  });

  it('FIN-04.4 a border is one row of the second tile round the edge', () => {
    // 6 × 4 tiles: 16 on the edge, 8 inside.
    expect(secondShare(600, 400, { w: 100, h: 100 }, 'border')).toBeCloseTo(16 / 24);
    // A cut piece at the far edge is a border piece too.
    expect(secondShare(650, 400, { w: 100, h: 100 }, 'border')).toBeCloseTo(18 / 28);
  });

  it('FIN-04.5 each tile is counted on its own, with its own extra for cuts', () => {
    const r = room();
    const f = { ...r.finishes, floor: { ...zellige, second: { productId: 'black', pattern: 'checker' as const } } };
    const lookup = (id: string) => (id === 'zel' ? tile : black);
    const first = roomAmount({ ...r, finishes: f }, 'zel', tile, lookup, null);
    const second = roomAmount({ ...r, finishes: f }, 'black', black, lookup, 50);
    // 4 m × 3 m floor = 1200 tiles, half each, plus 10%.
    expect(first.pieces).toBe(660);
    expect(second.pieces).toBe(660);
    expect(second.costMinor).toBe(660 * 50);
    expect(second.use.floor).toBe(true);
  });
});
