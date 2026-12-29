import { describe, expect, it } from 'vitest';
import { onSurface, onTarget, paintOver, putFinish, repaint, takeOff } from './onSurface';
import { newPaint } from './paint';
import { READY_COLOURS } from './readyColours';
import type { RoomFile, SurfaceFinish, WallArea } from './schema';

const tile: SurfaceFinish = { productId: 'zel', design: 'straight', direction: 'horizontal', second: null };
const red = newPaint('#C8452E'), blue = newPaint('#A9C4DB');
const area: WallArea = { id: 'a', wall: 0, fromCornerMm: 0, fromFloorMm: 0, widthMm: 2000, heightMm: 1200, finish: tile };
const room = (parts: Partial<Pick<RoomFile, 'paint' | 'finishes'>> = {}): Pick<RoomFile, 'shape' | 'paint' | 'finishes'> => ({
  shape: { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 }, paint: { walls: {} }, finishes: { walls: {}, areas: [] }, ...parts,
});
const wallA = { kind: 'wall', index: 0 } as const, all = { kind: 'walls' } as const;

describe('FIN-10 what is on a surface now', () => {
  it('FIN-10.2 gives the covering, the part and the paint of one wall, and nothing for a bare one', () => {
    const r = room({ paint: { walls: { '0': red } }, finishes: { walls: { '0': tile }, areas: [area] } });
    expect(onSurface(r, wallA)).toEqual({ cover: tile, part: area, paint: red });
    expect(onSurface(r, { kind: 'floor' })).toEqual({ cover: undefined, part: undefined, paint: undefined });
  });

  it('FIN-10.2 all walls: the same everywhere shows once, different ones are null', () => {
    expect(onTarget(room(), all)).toEqual({});
    const same = repaint(room(), all, () => red);
    expect(onTarget(same, all)?.paint).toEqual(red);
    expect(onTarget(repaint(same, wallA, () => blue), all)).toBeNull();
  });

  it('FIN-10.3 takes off one layer at a time: the covering, then the paint under it', () => {
    const r = room({ paint: { walls: { '0': red } }, finishes: { walls: { '0': tile }, areas: [] } });
    const uncovered = takeOff(r, wallA, 'cover');
    expect(onSurface(uncovered, wallA)).toMatchObject({ cover: undefined, paint: red });
    expect(onSurface(takeOff(uncovered, wallA, 'paint'), wallA).paint).toBeUndefined();
    expect(onSurface(takeOff(room({ finishes: { walls: {}, areas: [area] } }), wallA, 'part'), wallA).part).toBeUndefined();
  });

  it('FIN-10.4 a finish on all walls goes on every wall and leaves parts of walls alone', () => {
    const other: SurfaceFinish = { ...tile, productId: 'blk' };
    const r = putFinish(room({ finishes: { walls: {}, areas: [area] } }), all, other);
    expect(Object.values(r.finishes.walls).map((f) => f?.productId)).toEqual(['blk', 'blk', 'blk', 'blk']);
    expect(r.finishes.areas).toEqual([area]);
  });

  it('FIN-05 a finish on a wall with a part set aside goes on the part', () => {
    const r = putFinish(room({ finishes: { walls: {}, areas: [area] } }), wallA, { ...tile, productId: 'blk' });
    expect(r.finishes.walls['0']).toBeUndefined();
    expect(r.finishes.areas[0]?.finish.productId).toBe('blk');
  });

  it('FIN-01.7 painting takes a full covering off, and leaves part of a wall', () => {
    const r = paintOver(room({ finishes: { walls: { '0': tile, '1': tile }, areas: [{ ...area, wall: 1 }] } }), wallA, () => red);
    expect(onSurface(r, wallA)).toEqual({ cover: undefined, part: undefined, paint: red });
    expect(r.finishes.walls['1']).toEqual(tile);
    expect(r.finishes.areas).toHaveLength(1);
  });
});

describe('FIN-01.6 ready-made colours', () => {
  it('FIN-01.6 twelve, each with its own name and a proper code', () => {
    expect(READY_COLOURS.map((c) => c.name)).toEqual(['Oat milk', 'Butter', 'Peach', 'Terracotta', 'Tomato', 'Dusty pink', 'Sage', 'Olive', 'Teal', 'Sky', 'Violet', 'Ink blue']);
    expect(new Set(READY_COLOURS.map((c) => c.hex)).size).toBe(12);
    for (const c of READY_COLOURS) expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
  });
});
