import { describe, expect, it } from 'vitest';
import { sampleSchema } from '../product/schema';
import { amountFor, cutLength, finishOf, finishOnAllWalls, layPieces, onEveryWall, surfaceSize, wallDrops, withFinish, type Piece } from './finish';
import type { LayingDesign, LayingDirection, Opening, RoomFile } from './schema';

const room = (openings: Partial<Opening>[] = [], lengthMm = 4000) => ({
  shape: { kind: 'rectangle', lengthMm, widthMm: 3000 },
  ceilingMm: 2600,
  openings: openings.map((o, i) => ({ id: `o${i}`, kind: 'door', wall: 0, fromCornerMm: 0, widthMm: 900, heightMm: 2000, sillMm: 0, hinge: 'left', swing: 'in', hidden: false, locked: false, ...o })),
}) as Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>;

/** How many pieces cover a point (a piece is a rectangle turned about its centre). */
function coverCount(pieces: Piece[], x: number, y: number): number {
  return pieces.filter((p) => {
    const r = (-p.angleDeg * Math.PI) / 180;
    const dx = x - p.x, dy = y - p.y;
    const lx = dx * Math.cos(r) - dy * Math.sin(r), ly = dx * Math.sin(r) + dy * Math.cos(r);
    return Math.abs(lx) < p.w / 2 && Math.abs(ly) < p.h / 2;
  }).length;
}

/** Checks a design covers the whole surface with no gaps and no overlaps, at many odd points. */
function coversOnce(w: number, h: number, piece: { w: number; h: number }, design: LayingDesign, direction: LayingDirection = 'horizontal') {
  const pieces = layPieces(w, h, piece, design, direction);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < 400; k++) {
    const x = rand() * w, y = rand() * h;
    const n = coverCount(pieces, x, y);
    // A point right on a joint can touch two pieces' edges; the odd points never do in practice.
    expect(n, `${design} ${direction} at ${x.toFixed(1)}, ${y.toFixed(1)}`).toBe(1);
  }
  return pieces;
}

describe('FIN-04 where it goes, and in what design', () => {
  it('FIN-04.1 one wall at a time, all walls in one go, the floor, and taken off again', () => {
    const oak = { productId: 'oak', design: 'straight', direction: 'horizontal', second: null } as const;
    let f = withFinish({ walls: {}, areas: [] }, { kind: 'wall', index: 1 }, oak);
    expect(finishOf(f, { kind: 'wall', index: 1 })?.productId).toBe('oak');
    expect(finishOf(f, { kind: 'wall', index: 0 })).toBeUndefined();
    expect(onEveryWall(f, room(), oak)).toBe(false);
    f = finishOnAllWalls(f, room(), oak);
    expect(Object.keys(f.walls).sort()).toEqual(['0', '1', '2', '3']);
    expect(onEveryWall(f, room(), oak)).toBe(true);
    f = withFinish(f, { kind: 'floor' }, { ...oak, design: 'herringbone' });
    expect(finishOf(f, { kind: 'floor' })?.design).toBe('herringbone');
    f = withFinish(f, { kind: 'wall', index: 2 }, undefined);
    expect(Object.keys(f.walls).sort()).toEqual(['0', '1', '3']);
    expect(finishOf(withFinish(f, { kind: 'floor' }, undefined), { kind: 'floor' })).toBeUndefined();
  });

  it('FIN-04.2 straight tiles start in the bottom left corner, whole tiles in rows', () => {
    const pieces = coversOnce(1000, 1000, { w: 250, h: 250 }, 'straight');
    expect(pieces).toHaveLength(16);
    expect(pieces.some((p) => p.x === 125 && p.y === 125)).toBe(true);
  });

  it('FIN-04.2 brick shifts every other row by half a piece (horizontal) or every other column (vertical)', () => {
    const rows = coversOnce(1200, 600, { w: 400, h: 100 }, 'brick');
    expect(rows.filter((p) => p.y === 50).map((p) => p.x).sort((a, b) => a - b)).toEqual([200, 600, 1000]);
    expect(rows.filter((p) => p.y === 150).map((p) => p.x).sort((a, b) => a - b)).toEqual([0, 400, 800, 1200]);
    const cols = coversOnce(600, 1200, { w: 400, h: 100 }, 'brick', 'vertical');
    expect(cols.every((p) => p.angleDeg === 90)).toBe(true);
  });

  it('FIN-04.2 every design covers the surface once, with no gaps or overlaps', () => {
    coversOnce(3000, 2600, { w: 600, h: 600 }, 'diagonal');
    coversOnce(3000, 2600, { w: 300, h: 600 }, 'diagonal', 'vertical');
    coversOnce(4000, 3000, { w: 600, h: 100 }, 'herringbone');
    coversOnce(4000, 3000, { w: 100, h: 600 }, 'herringbone', 'vertical');
    coversOnce(2000, 2600, { w: 530, h: 640 }, 'halfDrop');
    coversOnce(3100, 2700, { w: 1200, h: 190 }, 'straight', 'vertical');
  });

  it('FIN-04.2 herringbone planks lie at right angles to each other, half each way, at 45°', () => {
    const pieces = layPieces(3000, 3000, { w: 900, h: 150 }, 'herringbone');
    const turns = new Set(pieces.map((p) => ((p.angleDeg % 180) + 180) % 180));
    expect([...turns].sort((a, b) => a - b)).toEqual([45, 135]);
  });

  it('FIN-04.2 half-drop slides every other wallpaper drop down by half the pattern', () => {
    const pieces = layPieces(1060, 1280, { w: 530, h: 640 }, 'halfDrop');
    const firstY = (x: number) => Math.min(...pieces.filter((p) => p.x === x).map((p) => p.y));
    expect(firstY(265)).toBe(320);
    expect(firstY(795)).toBe(0);
  });

  it('FIN-04.2 nothing to lay on an empty surface or with a zero-size piece', () => {
    expect(layPieces(0, 2600, { w: 600, h: 600 }, 'straight')).toEqual([]);
    expect(layPieces(3000, 2600, { w: 0, h: 600 }, 'herringbone')).toEqual([]);
  });

  it('FIN-04 the floor surface is the outline\'s box; a wall is its length by the ceiling height', () => {
    expect(surfaceSize(room(), { kind: 'floor' })).toMatchObject({ widthMm: 4000, heightMm: 3000 });
    expect(surfaceSize(room(), { kind: 'wall', index: 1 })).toMatchObject({ widthMm: 3000, heightMm: 2600 });
  });
});

describe('FIN-03 how much to buy', () => {
  const tile = sampleSchema.parse({ kind: 'tile', widthMm: 600, lengthMm: 600 });
  const wood = sampleSchema.parse({ kind: 'wood', widthMm: 190, lengthMm: 1200, priceFor: 'box', perBox: 8 });
  const paper = sampleSchema.parse({ kind: 'wallpaper', widthMm: 530, lengthMm: 10050, repeatMm: 640, priceFor: 'roll' });

  it('FIN-03.4 tiles by area plus 10% (15% for diagonal and herringbone), rounded up', () => {
    // Wall B: 3 m × 2.6 m = 7.8 m² of 0.36 m² tiles: 21.67 tiles, +10% = 23.8, so 24.
    const a = amountFor(room(), [{ kind: 'wall', index: 1 }], tile, ['straight'], 18000);
    expect(a.pieces).toBe(24);
    expect(a.costMinor).toBe(24 * 18000);
    expect(amountFor(room(), [{ kind: 'wall', index: 1 }], tile, ['diagonal'], null).pieces).toBe(25);
  });

  it('FIN-03.4 planks sold by the box are counted as boxes, and the price is per box', () => {
    // Floor 4 m × 3 m = 12 m² of 0.228 m² planks: 52.6, +15% (herringbone) = 60.5, so 61 planks, 8 a box: 8 boxes.
    const a = amountFor(room(), [{ kind: 'floor' }], wood, ['herringbone'], 290000);
    expect(a.pieces).toBe(61);
    expect(a.boxes).toBe(8);
    expect(a.costMinor).toBe(8 * 290000);
  });

  it('FIN-03.4 wallpaper rolls drop by drop with the pattern repeat', () => {
    // Wall A 4 m: 8 drops; each 2.6 m + 10 cm trim = 2.7 m, rounded up to 5 repeats of 64 cm = 3.2 m; 3 drops a roll: 3 rolls.
    expect(cutLength(2600, 640)).toBe(3200);
    expect(cutLength(2600, 0)).toBe(2700);
    const a = amountFor(room(), [{ kind: 'wall', index: 0 }], paper, ['straight'], 240000);
    expect(a.drops).toBe(8);
    expect(a.pieces).toBe(3);
    expect(a.costMinor).toBe(3 * 240000);
  });

  it('FIN-03.4 a door that spans a whole drop leaves only the paper above it', () => {
    const withDoor = room([{ fromCornerMm: 0, widthMm: 1100 }]);
    const drops = wallDrops(withDoor, 0, 530);
    expect(drops).toHaveLength(8);
    expect(drops.slice(0, 2)).toEqual([600, 600]);
    expect(drops[2]).toBe(2600);
  });

  it('FIN-03.4 several walls with the same paper are bought together', () => {
    const one = amountFor(room(), [{ kind: 'wall', index: 0 }], paper, ['straight'], null).pieces;
    const all = amountFor(room(), [0, 1, 2, 3].map((index) => ({ kind: 'wall' as const, index })), paper, ['straight'], null);
    expect(all.drops).toBe(8 + 6 + 8 + 6);
    expect(all.pieces).toBeGreaterThan(one);
    expect(all.pieces).toBe(Math.ceil(28 / 3));
  });
});
