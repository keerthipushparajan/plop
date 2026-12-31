import { describe, expect, it } from 'vitest';
import { fitProblems, overlaps, type FitProduct, type FitRoom, type FitWords } from './fit';
import type { PlacedProduct } from './schema';

// A 4200 × 3600 room: x 0..4200, y -3600..0. Wall A is the top (y = 0), C the bottom.
const words: FitWords = {
  wall: (n, w) => `${n} goes through wall ${w}.`, wallFix: (mm) => `Move it ${mm} mm into the room.`,
  ceiling: (n) => `${n} is taller than the ceiling.`, ceilingFix: (mm) => `Lower it by ${mm} mm.`,
  overlap: (n, o) => `${n} overlaps the ${o}.`, overlapFix: 'Drag one of them apart.',
  door: (n, w) => `${n} is in the way of the door on wall ${w}.`, doorFix: (mm, w) => `Slide it ${mm} mm along wall ${w}.`,
  window: (n, w) => `${n} blocks the window on wall ${w}.`, windowFix: (sill) => `Lower than ${sill} mm.`,
  fixed: (n, x) => `${n} clashes with the ${x}.`, fixedFix: (x, r) => (r ? `Keep the ${x} clear.` : `Move it off the ${x}.`),
  front: (n) => `${n} needs space in front.`, frontFix: 'Leave 500 mm in front.',
};
const products: Record<string, FitProduct> = {
  sofa: { name: 'Linen sofa', widthMm: 2000, depthMm: 900, heightMm: 820, round: false, flat: false, needsFront: false },
  table: { name: 'Coffee table', widthMm: 1000, depthMm: 600, heightMm: 420, round: false, flat: false, needsFront: false },
  rug: { name: 'Rug', widthMm: 2000, depthMm: 1400, heightMm: 10, round: false, flat: true, needsFront: false },
  shelf: { name: 'Tall shelf', widthMm: 800, depthMm: 350, heightMm: 1900, round: false, flat: false, needsFront: false },
  wardrobe: { name: 'Wardrobe', widthMm: 1000, depthMm: 600, heightMm: 2000, round: false, flat: false, needsFront: true },
  curtain: { name: 'Linen curtains', widthMm: 1400, depthMm: 120, heightMm: 2300, round: false, flat: false, needsFront: false, curtain: true },
  corner: { name: 'Corner sofa', widthMm: 2560, depthMm: 1520, heightMm: 840, round: false, flat: false, needsFront: false, corner: { longSide: 'left', longWidthMm: 740, seatDepthMm: 860, seatHeightMm: 430 } },
  lamp: { name: 'Lamp', widthMm: 400, depthMm: 400, heightMm: 1500, round: true, flat: false, needsFront: false },
};
const look = (id: string) => products[id]!;
const put = (id: string, productId: string, x: number, y: number, extra: Partial<PlacedProduct> = {}): PlacedProduct =>
  ({ id, productId, xMm: x, yMm: y, fromFloorMm: 0, turnDeg: 0, mount: 'floor', dismissed: [], hidden: false, locked: false, ...extra });
const room = (products: PlacedProduct[], more: Partial<FitRoom> = {}): FitRoom => ({
  shape: { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 }, ceilingMm: 2400, openings: [], fixed: [], products, ...more,
});
const kinds = (r: FitRoom) => fitProblems(r, look, words, () => 'radiator').map((p) => `${p.placedId}:${p.kind}`);

describe('FIT warnings', () => {
  it('a sensible layout has nothing to check', () => {
    expect(kinds(room([put('s', 'sofa', 2100, -450), put('t', 'table', 2100, -1400), put('r', 'rug', 2100, -1200)]))).toEqual([]);
  });

  it('FIT-01.1 two products in the same space are flagged once; rugs and touching edges are not', () => {
    expect(kinds(room([put('s', 'sofa', 2100, -450), put('t', 'table', 2100, -700)]))).toEqual(['t:overlap']);
    expect(kinds(room([put('s', 'sofa', 2100, -450), put('t', 'table', 2100, -1200)]))).toEqual([]);
    expect(overlaps([[0, 0], [10, 0], [10, 10], [0, 10]], [[10, 0], [20, 0], [20, 10], [10, 10]])).toBe(false);
  });

  it('FIT-01.1 a product raised above another does not clash with it', () => {
    expect(kinds(room([put('t', 'table', 2100, -1400), put('s', 'shelf', 2100, -1400, { fromFloorMm: 500 })]))).toEqual([]);
  });

  it('VIEW-05.19e a coffee table fits in the corner of an L-shaped sofa, but not on its long part, whichever way it is turned', () => {
    // The sofa stands against wall A; its long part comes down the plan on the left (x 820..1560, to y -1520).
    const sofa = put('s', 'corner', 2100, -760);
    expect(kinds(room([sofa, put('t', 'table', 2300, -1300)]))).toEqual([]);
    expect(kinds(room([sofa, put('t', 'table', 1700, -1300)]))).toEqual(['t:overlap']);
    expect(kinds(room([sofa, put('t', 'table', 2300, -900)]))).toEqual(['t:overlap']);
    // Turned to stand against wall D (the left one), facing right: the long part is now at the bottom.
    const turned = put('s', 'corner', 760, -1800, { turnDeg: 90 });
    expect(kinds(room([turned, put('t', 'table', 1400, -1700, { turnDeg: 90 })]))).toEqual([]);
    expect(kinds(room([turned, put('t', 'table', 1400, -2700, { turnDeg: 90 })]))).toEqual(['t:overlap']);
  });

  it('VIEW-05.19e only the tall part of an L-shaped sofa can block a window', () => {
    const win = { id: 'w', kind: 'window' as const, wall: 3, fromCornerMm: 0, widthMm: 600, heightMm: 1200, sillMm: 600, hinge: 'left' as const, swing: 'in' as const, glass: false, hidden: false, locked: false };
    // Wall D runs up x = 0; the window is beside the long part's low end.
    const at = put('s', 'corner', 1280, -2840);
    expect(kinds(room([at], { openings: [win] }))).toEqual([]);
    expect(kinds(room([at], { openings: [{ ...win, sillMm: 400 }] }))).toEqual(['s:window']);
    expect(kinds(room([at], { openings: [{ ...win, fromCornerMm: 700 }] }))).toEqual(['s:window']);
  });

  it('FIT-04.1 through a wall or above the ceiling, with how far to move it', () => {
    const r = room([put('s', 'sofa', 2100, -300), put('h', 'shelf', 3000, -2000, { fromFloorMm: 800 })]);
    const found = fitProblems(r, look, words, () => '');
    expect(found.map((p) => `${p.placedId}:${p.kind}`)).toEqual(['s:wall', 'h:ceiling']);
    expect(found[0]!.fix).toBe('Move it 150 mm into the room.');
    expect(found[1]!.fix).toBe('Lower it by 300 mm.');
  });

  it('FIT-03.1 in the way of a door swing (with how far to slide it), or taller than the sill in front of a window', () => {
    const door = { id: 'd', kind: 'door' as const, wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2100, sillMm: 0, hinge: 'left' as const, swing: 'in' as const, glass: false, hidden: false, locked: false };
    const win = { ...door, id: 'w', kind: 'window' as const, wall: 0, fromCornerMm: 1350, widthMm: 1500, heightMm: 1200, sillMm: 900 };
    // Wall C runs right to left along y = -3600, so 300..1200 along it is x 3900..3000.
    const r = room([put('t', 'table', 3300, -3200), put('h', 'shelf', 2100, -200), put('s', 'sofa', 1000, -1500)], { openings: [door, win] });
    const found = fitProblems(r, look, words, () => '');
    expect(found.map((p) => `${p.placedId}:${p.kind}`)).toEqual(['t:door', 'h:window']);
    expect(found[0]!.fix).toBe('Slide it 800 mm along wall c.');
  });

  it('FIT-03.2 only the quarter circle the door sweeps counts, not the square around it', () => {
    const door = { id: 'd', kind: 'door' as const, wall: 2, fromCornerMm: 300, widthMm: 900, heightMm: 2100, sillMm: 0, hinge: 'left' as const, swing: 'in' as const, glass: false, hidden: false, locked: false };
    // Hinge at x 3900 on wall C; the arc reaches 900 mm from it. This table's nearest corner
    // (3050, -2850) is inside the old square strip but about 1130 mm from the hinge.
    expect(kinds(room([put('t', 'table', 2550, -2550)], { openings: [door] }))).toEqual([]);
    expect(kinds(room([put('t', 'table', 2550, -2550)], { openings: [{ ...door, hinge: 'right' as const }] }))).toEqual(['t:door']);
  });

  it('PLACE-05 curtains drape behind floor furniture without a warning, but still clash with other wall things', () => {
    const sofa = put('s', 'sofa', 2100, -460);
    const curtains = put('c', 'curtain', 2100, -60, { mount: 'wall', fromFloorMm: 50 });
    expect(kinds(room([sofa, curtains]))).toEqual([]);
    const shelf = put('h', 'shelf', 2100, -175, { mount: 'wall', fromFloorMm: 300 });
    expect(kinds(room([curtains, shelf]))).toEqual(['h:overlap']);
  });

  it('FIT-05.2 a beam out in the room only clashes with what stands under it, not with things by its wall', () => {
    const beam = { id: 'x', kind: 'beam' as const, name: '', wall: 1, fromCornerMm: 0, widthMm: 3000, depthMm: 300, heightMm: 2300, fromFloorMm: 0, outMm: 1950, hidden: false, locked: false };
    expect(kinds({ ...room([put('t', 'table', 2100, -1400)]), fixed: [beam] })).toContain('t:fixed');
    expect(kinds({ ...room([put('t', 'table', 3500, -1400)]), fixed: [beam] })).not.toContain('t:fixed');
  });

  it('FIT-05.1 clashing with a fixed feature, and radiators need 150 mm in front', () => {
    const radiator = { id: 'x', kind: 'radiator' as const, name: '', wall: 1, fromCornerMm: 1000, widthMm: 1000, depthMm: 100, heightMm: 600, fromFloorMm: 150, outMm: 0, hidden: false, locked: false };
    // Wall B is the right wall (x = 4200), running down; 1000..2000 along it is y -1000..-2000.
    expect(kinds(room([put('s', 'sofa', 3750, -1500, { turnDeg: 90 })], { fixed: [radiator] }))).toEqual(['s:fixed']);
    expect(kinds(room([put('s', 'sofa', 3450, -1500, { turnDeg: 90 })], { fixed: [radiator] }))).toEqual([]);
  });

  it('FIT-03.1 a product with doors or drawers needs space in front', () => {
    expect(kinds(room([put('w', 'wardrobe', 2100, -3300, { turnDeg: 180 })]))).toEqual([]);
    expect(kinds(room([put('w', 'wardrobe', 2100, -3300)]))).toEqual(['w:front']);
    expect(kinds(room([put('w', 'wardrobe', 2100, -300), put('t', 'table', 2100, -1000)]))).toEqual(['w:front']);
  });

  it('round products clash by their real outline, not their box', () => {
    expect(kinds(room([put('l', 'lamp', 2100, -2000), put('k', 'lamp', 2470, -2370)]))).toEqual([]);
    expect(kinds(room([put('l', 'lamp', 2100, -2000), put('k', 'lamp', 2300, -2000)]))).toEqual(['k:overlap']);
  });

  it('a dismissed warning stays dismissed for that product; hidden products are left out', () => {
    expect(kinds(room([put('s', 'sofa', 2100, -450), put('t', 'table', 2100, -700, { dismissed: ['overlap:s'] })]))).toEqual([]);
    expect(kinds(room([put('s', 'sofa', 2100, -450, { hidden: true }), put('t', 'table', 2100, -700)]))).toEqual([]);
  });
});
