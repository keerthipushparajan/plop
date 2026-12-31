import { describe, expect, it } from 'vitest';
import { cartoonParts, cornerFor, partsBounds } from './cartoon';
import { cornerBlocks, cornerDims, cornerOutline, largestSquare, looksLikeCorner, readCorner } from './corner';
import type { Outline } from './silhouette';

const W = 120, H = 60;
/** An outline from a rule in shares of the picture (u across, v down). */
function outline(inside: (u: number, v: number) => boolean): Outline {
  const mask = new Uint8Array(W * H);
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside((x + 0.5) / W, (y + 0.5) / H)) {
    mask[y * W + x] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { w: W, h: H, mask, box: { x0, x1, y0, y1 } };
}
const leg = (u: number, v: number, ...at: number[]) => v > 0.8 && at.some((a) => Math.abs(u - a) < 0.02);
/** From the side: an arm 56% deep, then the low long part, on four thin legs. */
const side = outline((u, v) => (v < 0.8 && v > (u < 0.56 ? 0 : 0.45)) || leg(u, v, 0.05, 0.95));
const plainSofaSide = outline((u, v) => (v < 0.8 && v > (u < 0.25 ? 0 : 0.3)) || leg(u, v, 0.05, 0.95));
/** From the front, slightly from above: the long part comes down on one side. */
const front = (long: 'left' | 'right') => outline((x, v) => { const u = long === 'left' ? x : 1 - x; return v < (u < 0.32 ? 1 : 0.7) && v > (u < 0.08 ? 0.3 : 0); });
const plainFront = outline((_, v) => v < 0.9);
const size = { widthMm: 2560, depthMm: 1520, heightMm: 840 };

describe('VIEW-05.19 L-shaped sofas', () => {
  it('VIEW-05.19b the side photo gives the depths and heights, the front photo which end is long and how wide', () => {
    const r = readCorner(front('left'), side);
    expect(r.longSide).toBe('left');
    expect(r.longWidth).toBeCloseTo(0.3, 1);
    expect(r.seatDepth).toBeCloseTo(0.56, 1);
    expect(r.seatHeight).toBeCloseTo(0.55, 1);
    expect(r.armHeight).toBeCloseTo(1, 1);
    expect(r.legHeight).toBeCloseTo(0.2, 1);
    expect(readCorner(front('right'), null).longSide).toBe('right');
  });

  it('VIEW-05.19b a side photo taken from the other side reads the same', () => {
    const flipped = outline((u, v) => (v < 0.8 && v > (1 - u < 0.56 ? 0 : 0.45)) || leg(u, v, 0.05, 0.95));
    expect(readCorner(null, flipped).seatDepth).toBeCloseTo(readCorner(null, side).seatDepth!, 1);
  });

  it('VIEW-05.19d only both photos together make plop. think of an L-shape, and a plain sofa never does', () => {
    expect(looksLikeCorner(readCorner(front('left'), side))).toBe(true);
    expect(looksLikeCorner(readCorner(front('left'), null))).toBe(false);
    expect(looksLikeCorner(readCorner(null, side))).toBe(false);
    expect(looksLikeCorner(readCorner(front('left'), plainSofaSide))).toBe(false);
    expect(looksLikeCorner(readCorner(plainFront, side))).toBe(false);
  });

  it('VIEW-05.19c typed measurements win over the photos, and always stay possible for the sofa', () => {
    const read = readCorner(front('left'), side);
    expect(cornerDims(size, { longSide: 'right', longWidthMm: 737, seatDepthMm: 864, seatHeightMm: 430 }, read)).toEqual({ longSide: 'right', longWidthMm: 737, seatDepthMm: 864, seatHeightMm: 430 });
    const tiny = cornerDims({ widthMm: 1, depthMm: 1, heightMm: 1 }, { longWidthMm: 737 });
    expect([tiny.longWidthMm, tiny.seatDepthMm, tiny.seatHeightMm].every((v) => v > 0 && v <= 1)).toBe(true);
    expect(cornerDims(size, { seatDepthMm: 5000 }).seatDepthMm).toBeLessThan(size.depthMm);
  });

  it('VIEW-05.19a the cartoon is exactly its size, low at the end of the long part, on the chosen side', () => {
    for (const longSide of ['left', 'right'] as const) {
      const corner = { longSide, longWidthMm: 737, seatDepthMm: 864, seatHeightMm: 430 };
      const parts = cartoonParts({ shape: 'lsofa', category: 'Seating', ...size, corner });
      const { min, max } = partsBounds(parts);
      [-1280, 0, -760].forEach((v, i) => expect(min[i]).toBeCloseTo(v, 0));
      [1280, 840, 760].forEach((v, i) => expect(max[i]).toBeCloseTo(v, 0));
      // Whatever reaches past the rest of the sofa's depth is on the long side, and no higher than the seat.
      const forward = parts.filter((p) => p.at[2] + p.size[2] / 2 > -760 + 864 + 1);
      expect(forward.length).toBeGreaterThan(0);
      for (const p of forward) {
        expect(p.at[1] + p.size[1] / 2).toBeLessThanOrEqual(430.1);
        if (longSide === 'left') expect(p.at[0] + p.size[0] / 2).toBeLessThanOrEqual(-1280 + 737 + 0.1);
        else expect(p.at[0] - p.size[0] / 2).toBeGreaterThanOrEqual(1280 - 737 - 0.1);
      }
    }
  });

  it('VIEW-05.19e the floor it covers is the L itself, the same on the plan and in the fit checks', () => {
    const c = cornerFor({ shape: 'box', name: 'L-shaped sofa', category: 'Seating', ...size })!;
    const area = cornerBlocks(size, c).reduce((sum, b) => sum + b.widthMm * b.depthMm, 0);
    for (const longSide of ['left', 'right'] as const) {
      const pts = cornerOutline(size, { ...c, longSide });
      const shoelace = Math.abs(pts.reduce((sum, [x, z], i) => { const [x2, z2] = pts[(i + 1) % pts.length]!; return sum + x * z2 - x2 * z; }, 0)) / 2;
      expect(shoelace).toBeCloseTo(area, 0);
    }
    expect(cornerFor({ shape: 'sofa', category: 'Seating', ...size })).toBeUndefined();
  });

  it('VIEW-05.19b the fabric comes from the biggest clean square inside the product', () => {
    const s = largestSquare(side);
    expect(s.size).toBeGreaterThan(20);
    for (let y = s.y; y < s.y + s.size; y++) for (let x = s.x; x < s.x + s.size; x++) expect(side.mask[y * W + x]).toBe(1);
  });
});
