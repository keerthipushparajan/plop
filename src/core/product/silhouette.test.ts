import { describe, expect, it } from 'vitest';
import { cartoonParts } from './cartoon';
import { flatColours, outlineOf, shapeFromOutline, sideOutlineOfParts } from './silhouette';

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
