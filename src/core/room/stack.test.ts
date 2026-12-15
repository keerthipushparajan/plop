import { describe, expect, it } from 'vitest';
import type { PlacedProduct } from './schema';
import { carriedBy, carryAlong, dropCarried, isOver, isStacked, restsOn, surfaceAt, type StackLook } from './stack';

const put = (id: string, productId: string, x: number, y: number, fromFloorMm = 0, turnDeg = 0, mount: PlacedProduct['mount'] = 'floor'): PlacedProduct =>
  ({ id, productId, xMm: x, yMm: y, fromFloorMm, turnDeg, mount, dismissed: [], hidden: false, locked: false });

const looks: Record<string, StackLook> = {
  table: { widthMm: 1200, depthMm: 600, heightMm: 750, round: false, shape: 'table' },
  tray: { widthMm: 400, depthMm: 300, heightMm: 40, round: false, shape: 'box' },
  vase: { widthMm: 150, depthMm: 150, heightMm: 300, round: true, shape: 'round' },
  lamp: { widthMm: 400, depthMm: 400, heightMm: 1600, round: true, shape: 'lamp' },
  rug: { widthMm: 2000, depthMm: 1400, heightMm: 10, round: false, shape: 'rug' },
};
const look = (p: PlacedProduct) => looks[p.productId]!;

describe('PLACE-09 stacking', () => {
  it('PLACE-09.1 finds the highest top under a point, skipping the item being moved', () => {
    const table = put('t', 'table', 1000, 1000);
    const tray = put('r', 'tray', 1100, 1000, 750);
    const all = [table, tray, put('rug', 'rug', 1000, 1000)];
    expect(surfaceAt(all, [1100, 1000], look, new Set())).toMatchObject({ below: { id: 'r' }, topMm: 790 });
    expect(surfaceAt(all, [1100, 1000], look, new Set(['r']))).toMatchObject({ below: { id: 't' }, topMm: 750 });
    expect(surfaceAt(all, [1700, 1000], look, new Set())).toBeNull();
  });

  it('PLACE-09.1 lamps, rugs and wall things are not surfaces', () => {
    const all = [put('l', 'lamp', 0, 0), put('rug', 'rug', 3000, 0), put('w', 'table', 6000, 0, 0, 0, 'wall')];
    expect(surfaceAt(all, [0, 0], look, new Set())).toBeNull();
    expect(surfaceAt(all, [3000, 0], look, new Set())).toBeNull();
    expect(surfaceAt(all, [6000, 0], look, new Set())).toBeNull();
  });

  it('PLACE-09.1a an item rests on another when it stands on its top with its middle over it', () => {
    const table = put('t', 'table', 1000, 1000);
    expect(restsOn(put('v', 'vase', 1500, 1200, 750), table, look)).toBe(true);
    expect(restsOn(put('v', 'vase', 1500, 1200, 753), table, look)).toBe(true);
    expect(restsOn(put('v', 'vase', 1700, 1200, 750), table, look)).toBe(false);
    expect(restsOn(put('v', 'vase', 1500, 1200, 0), table, look)).toBe(false);
    expect(restsOn(put('v', 'vase', 1500, 1200, 900), table, look)).toBe(false);
  });

  it('PLACE-09.1a a turned table still holds what is over its turned top', () => {
    const table = put('t', 'table', 0, 0, 0, 90);
    // Turned 90°, the 1200 mm width runs up the plan.
    expect(isOver([0, 550], table, looks.table!)).toBe(true);
    expect(isOver([550, 0], table, looks.table!)).toBe(false);
  });

  it('PLACE-09.2 finds things stacked on things', () => {
    const all = [put('t', 'table', 0, 0), put('r', 'tray', 100, 0, 750), put('v', 'vase', 120, 0, 790), put('x', 'vase', 3000, 0)];
    expect(carriedBy(all, 't', look)).toEqual(['r', 'v']);
    expect(carriedBy(all, 'r', look)).toEqual(['v']);
    expect(isStacked(all[2]!, all, look)).toBe(true);
    expect(isStacked(all[3]!, all, look)).toBe(false);
  });

  it('PLACE-09.2 over two overlapping tables, each vase belongs to the nearer one', () => {
    const all = [put('t', 'table', 0, 0), put('v', 'vase', 0, 0, 750), put('t2', 'table', 100, -100), put('v2', 'vase', 100, -100, 750)];
    expect(carriedBy(all, 't', look)).toEqual(['v']);
    expect(carriedBy(all, 't2', look)).toEqual(['v2']);
  });

  it('PLACE-09.2 carried things move, rise and turn with the table', () => {
    const table = put('t', 'table', 0, 0);
    const all = [table, put('v', 'vase', 400, 0, 750, 10)];
    const moved = carryAlong(all, new Set(['v']), { from: table, to: { ...table, xMm: 1000, yMm: 500, fromFloorMm: 100, turnDeg: 90 } });
    expect(moved[1]).toMatchObject({ xMm: 1000, yMm: 900, fromFloorMm: 850, turnDeg: 100 });
    expect(moved[0]).toBe(table);
  });

  it('PLACE-09.2 "Keep them" drops what was on a removed item by its height', () => {
    const all = [put('t', 'table', 0, 0), put('r', 'tray', 0, 0, 750), put('v', 'vase', 0, 0, 790)];
    const kept = dropCarried(all, all[0]!, new Set(['r', 'v']), 750);
    expect(kept.map((p) => [p.id, p.fromFloorMm])).toEqual([['r', 0], ['v', 40]]);
  });
});
