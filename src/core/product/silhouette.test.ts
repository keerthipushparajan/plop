import { describe, expect, it } from 'vitest';
import { cartoonParts } from './cartoon';
import { cleanMask, flatColours, outlineFromMask, outlineOf, shapeFromOutline, sideOutlineOfParts } from './silhouette';
import { cutOut } from './cutout';

type Rgb = [number, number, number];
/** A test photo: `bg` everywhere, then filled rectangles [x0, y0, x1, y1, colour]. */
function photo(w: number, h: number, bg: Rgb | ((x: number, y: number) => Rgb), rects: [number, number, number, number, Rgb][]): Uint8ClampedArray {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = typeof bg === 'function' ? bg(x, y) : bg;
    for (const [x0, y0, x1, y1, col] of rects) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) c = col;
    px.set([...c, 255], (y * w + x) * 4);
  }
  return px;
}
const WHITE: Rgb = [255, 255, 255], GOLD: Rgb = [170, 140, 70], GLASS: Rgb = [120, 160, 150];
// A side table: a wide top (rows 10-13) on a narrow stand (rows 14-69), on white.
const table = () => photo(60, 80, WHITE, [[5, 10, 54, 13, GLASS], [24, 14, 35, 69, GOLD]]);

function bounds(p: Float32Array) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a]!, p[i + a]!); max[a] = Math.max(max[a]!, p[i + a]!); }
  return { min, max };
}

describe('VIEW-05.16 cartoons shaped from the photo\'s outline', () => {
  it('finds the product on a white background', () => {
    const o = outlineOf(table(), 60, 80)!;
    expect(o.box).toEqual({ x0: 5, x1: 54, y0: 10, y1: 69 });
    expect(o.mask[12 * 60 + 30]).toBe(1);
    expect(o.mask[30 * 60 + 10]).toBe(0);
  });

  it('finds the product in a photo taken at home (wall above, floor below)', () => {
    const room = (_x: number, y: number): Rgb => (y < 50 ? [214, 200, 180] : [150, 110, 80]);
    const o = outlineOf(photo(60, 80, room, [[20, 20, 39, 69, [40, 90, 60]]]), 60, 80)!;
    expect(o.box).toEqual({ x0: 20, x1: 39, y0: 20, y1: 69 });
  });

  // PROD-02.8: busy photos taken at home.
  const shadedWall = (x: number): Rgb => { const v = 225 - x * 1.2; return [v, v - 10, v - 25]; };
  const woodFloor = (x: number, y: number): Rgb => ((Math.floor(y / 3) + (x > 30 ? 1 : 0)) % 2 ? [160, 118, 80] : [132, 94, 62]);
  const busyRoom = (x: number, y: number): Rgb => (y < 50 ? shadedWall(x) : y < 52 ? [245, 242, 236] : woodFloor(x, y));
  const sofaGreen: Rgb = [46, 92, 64];

  it('PROD-02.8 a wall with light and shade and a patterned wood floor are both left out', () => {
    const o = outlineOf(photo(60, 80, busyRoom, [[18, 24, 41, 66, sofaGreen]]), 60, 80)!;
    expect(o.box).toEqual({ x0: 18, x1: 41, y0: 24, y1: 66 });
  });

  it('PROD-02.8 other furniture poking in at the edge of the photo is left out', () => {
    const lampAtEdge: [number, number, number, number, Rgb] = [0, 10, 6, 70, [200, 60, 50]];
    const o = outlineOf(photo(60, 80, busyRoom, [lampAtEdge, [18, 24, 41, 66, sofaGreen]]), 60, 80)!;
    expect(o.box).toEqual({ x0: 18, x1: 41, y0: 24, y1: 66 });
  });

  it('PROD-02.8 the soft shadow under the product is left out', () => {
    const shadowed = (x: number, y: number): Rgb => {
      const [r, g, b] = busyRoom(x, y);
      if (y < 52) return [r, g, b];
      // Darkest right under the product, fading out over a few pixels each side.
      const d = Math.max(0, Math.min(Math.abs(x - 30) - 12, 6)) / 6;
      const k = y >= 66 && y <= 72 ? 0.62 + 0.38 * d + (y - 66) * 0.05 : 1;
      return [r * Math.min(1, k), g * Math.min(1, k), b * Math.min(1, k)];
    };
    const o = outlineOf(photo(60, 80, shadowed, [[18, 24, 41, 66, sofaGreen]]), 60, 80)!;
    expect(o.box.y1).toBeLessThanOrEqual(67);
    expect(o.box.x0).toBeGreaterThanOrEqual(17);
    expect(o.box.x1).toBeLessThanOrEqual(42);
  });

  it('PROD-02.8 legs that do not quite touch the top in the photo stay part of the product', () => {
    const top: [number, number, number, number, Rgb] = [14, 20, 45, 24, [70, 90, 130]];
    const legs: [number, number, number, number, Rgb][] = [[15, 26, 17, 62, [60, 40, 30]], [42, 26, 44, 62, [60, 40, 30]]];
    const o = outlineOf(photo(60, 80, busyRoom, [top, ...legs]), 60, 80)!;
    expect(o.box).toEqual({ x0: 14, x1: 45, y0: 20, y1: 62 });
    expect(o.mask[40 * 60 + 16]).toBe(1);
  });

  it('PROD-02.8 the cut-out keeps only the product, so its colours come from the product alone', () => {
    const px = photo(60, 80, busyRoom, [[18, 24, 41, 66, sofaGreen]]);
    const cut = cutOut(px, 60, 80);
    expect(cut[(40 * 60 + 30) * 4 + 3]).toBe(255);
    expect(cut[(10 * 60 + 30) * 4 + 3]).toBe(0);
    expect(cut[(75 * 60 + 30) * 4 + 3]).toBe(0);
    // A plain photo with nothing in it comes back unchanged.
    expect(cutOut(photo(20, 20, WHITE, []), 20, 20)[3]).toBe(255);
  });

  it('a photo with no product in it gives no outline, so the ready-made shape is used', () => {
    expect(outlineOf(photo(40, 40, WHITE, []), 40, 40)).toBeNull();
  });

  it('VIEW-05.7 the shape is exactly the product\'s width and height and never deeper than its depth', () => {
    const o = outlineOf(table(), 60, 80)!;
    const m = shapeFromOutline(o, null, 500, 500, 620);
    const { min, max } = bounds(m.positions);
    expect(max[0]! - min[0]!).toBeCloseTo(500, 3);
    expect(min[1]).toBeCloseTo(0, 3);
    expect(max[1]).toBeCloseTo(620, 3);
    expect(max[2]! - min[2]!).toBeLessThanOrEqual(500);
    // With no side photo, the top is about as deep as it is wide (a round top), the stand much less.
    expect(max[2]! - min[2]!).toBeGreaterThan(400);
    expect(m.indices.length % 3).toBe(0);
    expect(Math.max(...m.indices)).toBeLessThan(m.positions.length / 3);
  });

  it('a side photo sets the depth at each height', () => {
    const front = outlineOf(table(), 60, 80)!;
    // Seen from the side, the top is narrower, so the stand is a bigger share of the depth.
    const side = outlineOf(photo(60, 80, WHITE, [[17, 10, 42, 13, GLASS], [24, 14, 35, 69, GOLD]]), 60, 80)!;
    const standDepth = (p: Float32Array) => { let z = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 1]! > 100 && p[i + 1]! < 500) z = Math.max(z, p[i + 2]!); return 2 * z; };
    const guessed = standDepth(shapeFromOutline(front, null, 500, 500, 620).positions);
    const measured = standDepth(shapeFromOutline(front, side, 500, 500, 620).positions);
    expect(guessed).toBeLessThan(130);
    expect(measured).toBeGreaterThan(200);
    expect(measured).toBeLessThanOrEqual(500 * 12 / 26 + 1);
  });

  it('the cartoon colours are a few flat colours, with near-white left alone', () => {
    const px = photo(40, 40, WHITE, []);
    for (let i = 0; i < 40 * 30 * 4; i += 4) px.set([(i * 7) % 200, (i * 3) % 180, (i * 5) % 160, 255], i);
    flatColours(px, 6);
    const colours = new Set<string>();
    for (let i = 0; i < 40 * 30 * 4; i += 4) colours.add(`${px[i]},${px[i + 1]},${px[i + 2]}`);
    expect(colours.size).toBeLessThanOrEqual(6);
    expect([...px.slice(40 * 39 * 4, 40 * 39 * 4 + 3)]).toEqual([255, 255, 255]);
  });
});

describe('VIEW-05.16 a sofa with only a front photo', () => {
  it('takes its side view from the ready-made sofa: the back stays at the back', () => {
    // Front photo: a full-width sofa; the top rows are the back cushions.
    const front = outlineOf(photo(80, 50, WHITE, [[5, 10, 74, 44, [120, 150, 120]]]), 80, 50)!;
    const side = sideOutlineOfParts(cartoonParts({ shape: 'sofa', category: 'Seating', widthMm: 2000, depthMm: 900, heightMm: 850 }), 900, 850);
    const m = shapeFromOutline(front, side, 2000, 900, 850, 6);
    let topZ = -Infinity;
    for (let i = 0; i < m.positions.length; i += 3) if (m.positions[i + 1]! > 800) topZ = Math.max(topZ, m.positions[i + 2]!);
    // The top of the back is nearer the back (-z) than the front.
    expect(topZ).toBeLessThan(0);
    const { min, max } = bounds(m.positions);
    expect(max[2]! - min[2]!).toBeLessThanOrEqual(900.01);
  });
});

describe('VIEW-05.17 clean, smooth cartoon outlines', () => {
  const grid = (w: number, h: number, inside: (x: number, y: number) => boolean) => {
    const m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = inside(x, y) ? 1 : 0;
    return m;
  };

  it('VIEW-05.17 a nick is filled, a speck dropped, and a thin leg kept', () => {
    const m = grid(40, 40, (x, y) => (x >= 10 && x <= 29 && y >= 5 && y <= 25) || (x === 12 && y > 25 && y <= 38));
    m[5 * 40 + 20] = 0; // a nick in the top edge
    m[2 * 40 + 35] = 1; // a speck
    const clean = cleanMask(m, 40, 40);
    expect(clean[5 * 40 + 20]).toBe(1);
    expect(clean[2 * 40 + 35]).toBe(0);
    for (let y = 26; y <= 38; y++) expect(clean[y * 40 + 12]).toBe(1);
  });

  it('VIEW-05.17 a small hole (a highlight) is filled; a big one (a handle) stays, except in a mirror', () => {
    const m = grid(40, 40, (x, y) => x >= 5 && x <= 34 && y >= 5 && y <= 34 && !(x === 20 && y === 20) && !(x >= 10 && x <= 18 && y >= 10 && y <= 18));
    const clean = cleanMask(m, 40, 40);
    expect(clean[20 * 40 + 20]).toBe(1);
    expect(clean[14 * 40 + 14]).toBe(0);
    expect(cleanMask(m, 40, 40, 'all')[14 * 40 + 14]).toBe(1);
  });

  it('VIEW-05.17 the stair steps of a round outline become a smooth curve, still exactly the product\'s size', () => {
    const n = 40, o = outlineFromMask(grid(n, n, (x, y) => Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) < n / 2 - 2), n, n)!;
    const mesh = shapeFromOutline(o, null, 500, 500, 500);
    const b = bounds(mesh.positions);
    expect(b.min[0]).toBeCloseTo(-250, 3);
    expect(b.max[0]).toBeCloseTo(250, 3);
    expect(b.min[1]).toBeCloseTo(0, 3);
    expect(b.max[1]).toBeCloseTo(500, 3);
    // Points on the outline (z = 0) sit close to a true circle, far closer than a cell's corner would.
    let worst = 0;
    for (let i = 0; i < mesh.positions.length; i += 3) {
      if (Math.abs(mesh.positions[i + 2]!) > 1e-6) continue;
      worst = Math.max(worst, Math.abs(Math.hypot(mesh.positions[i]!, mesh.positions[i + 1]! - 250) - 250));
    }
    expect(worst).toBeLessThan(6);
  });

  it('VIEW-05.17 a square product keeps square sides', () => {
    const o = outlineFromMask(grid(30, 30, (x, y) => x >= 5 && x <= 24 && y >= 5 && y <= 24), 30, 30)!;
    const mesh = shapeFromOutline(o, null, 600, 600, 600);
    // The middle of the left side is still on the side (within 2% of the width).
    let onSide = false;
    for (let i = 0; i < mesh.positions.length; i += 3) if (Math.abs(mesh.positions[i]! + 300) < 12 && Math.abs(mesh.positions[i + 1]! - 300) < 40) onSide = true;
    expect(onSide).toBe(true);
  });
});
