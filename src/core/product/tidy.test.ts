import { describe, expect, it } from 'vitest';
import { splitIntoPieces } from './pieces';
import { productSchema } from './schema';
import { guessKeep, maskOfKeep, replayKeep, resampleMask, tidiedMask, tidyGrid, tidyStepsSchema, type TidySteps } from './tidy';

type Rgb = [number, number, number];
/** A test photo: `bg` everywhere, then filled rectangles [x0, y0, x1, y1, colour]. */
function photo(w: number, h: number, bg: (x: number, y: number) => Rgb, rects: [number, number, number, number, Rgb][]): Uint8ClampedArray {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = bg(x, y);
    for (const [x0, y0, x1, y1, col] of rects) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) c = col;
    px.set([...c, 255], (y * w + x) * 4);
  }
  return px;
}
const wall = (x: number): Rgb => { const v = 225 - x * 0.5; return [v, v - 10, v - 25]; };
const room = (x: number, y: number): Rgb => (y < 100 ? wall(x) : [150, 110, 80]);
const GREEN: Rgb = [46, 92, 64], RED: Rgb = [200, 60, 50], GOLD: Rgb = [190, 150, 60];
// A green vase (with a gold band) in the middle, and a red plant pot that the guess also keeps.
const W = 120, H = 160;
const busy = () => photo(W, H, room, [[45, 40, 75, 120, GREEN], [45, 70, 75, 78, GOLD], [82, 60, 100, 118, RED]]);
const at = (mask: Uint8Array, x: number, y: number) => mask[y * W + x];

describe('PROD-02.9 Tidy the cut-out', () => {
  const px = busy();
  const pieces = splitIntoPieces(px, W, H);

  it('PROD-02.9.1 splits the photo into pieces, every pixel in one, the same every time', () => {
    expect(pieces.n).toBeGreaterThan(100);
    expect(Math.min(...pieces.label)).toBe(0);
    expect(Math.max(...pieces.label)).toBe(pieces.n - 1);
    expect(new Set(pieces.group).size).toBeLessThan(pieces.n);
    expect(splitIntoPieces(px, W, H).label).toEqual(pieces.label);
  });

  it('PROD-02.9.1 starts from plop.\'s own guess, which keeps the vase and leaves the wall out', () => {
    const mask = maskOfKeep(pieces, guessKeep(px, pieces));
    expect(at(mask, 60, 60)).toBe(1);
    expect(at(mask, 10, 20)).toBe(0);
    expect(at(mask, 10, 140)).toBe(0);
  });

  it('PROD-02.9.2 clicking a piece flips it between kept and left out', () => {
    const was = at(maskOfKeep(pieces, guessKeep(px, pieces)), 91, 90)!;
    const flip = (keep: boolean): TidySteps[number] => ({ flip: keep ? 'keep' : 'out', pieces: 'big', at: [[91 / W, 90 / H]] });
    const once: TidySteps = [flip(!was)];
    expect(at(maskOfKeep(pieces, replayKeep(px, pieces, once)), 91, 90)).toBe(was ? 0 : 1);
    expect(at(maskOfKeep(pieces, replayKeep(px, pieces, [...once, flip(!!was)])), 91, 90)).toBe(was);
    // The vase itself is untouched.
    expect(at(maskOfKeep(pieces, replayKeep(px, pieces, once)), 60, 60)).toBe(1);
  });

  it('PROD-02.9.2 a drag flips every piece it passes over the same way', () => {
    const drag: TidySteps = [{ flip: 'out', pieces: 'small', at: [[85 / W, 65 / H], [91 / W, 90 / H], [97 / W, 115 / H]] }];
    const mask = maskOfKeep(pieces, replayKeep(px, pieces, drag));
    expect(at(mask, 85, 65)).toBe(0);
    expect(at(mask, 91, 90)).toBe(0);
    expect(at(mask, 97, 115)).toBe(0);
    expect(at(mask, 60, 60)).toBe(1);
  });

  it('PROD-02.9.3 a big piece covers more of the photo than a small one', () => {
    const count = (steps: TidySteps) => maskOfKeep(pieces, replayKeep(px, pieces, steps)).reduce((n, v) => n + v, 0);
    const keepWall = (size: 'big' | 'small'): TidySteps => [{ flip: 'keep', pieces: size, at: [[20 / W, 30 / H]] }];
    expect(count(keepWall('big'))).toBeGreaterThan(count(keepWall('small')));
  });

  it('PROD-02.9.4 a box leaves out everything outside it and guesses again inside', () => {
    const mask = maskOfKeep(pieces, replayKeep(px, pieces, [{ box: [40 / W, 30 / H, 80 / W, 125 / H] }]));
    expect(at(mask, 91, 90)).toBe(0);
    expect(at(mask, 60, 60)).toBe(1);
    expect(at(mask, 60, 74)).toBe(1);
    expect(at(mask, 10, 20)).toBe(0);
  });

  it('PROD-02.9.4 a box too small to mean anything changes nothing', () => {
    expect(replayKeep(px, pieces, [{ box: [0.5, 0.5, 0.51, 0.51] }])).toEqual(guessKeep(px, pieces));
  });

  it('PROD-02.9.5 Start again (no steps) is plop.\'s own guess', () => {
    expect(replayKeep(px, pieces, [])).toEqual(guessKeep(px, pieces));
  });

  it('PROD-02.9.6 steps are saved as text with the product and replay to the same cut-out', () => {
    const steps: TidySteps = [{ box: [0.3, 0.2, 0.7, 0.8] }, { flip: 'keep', pieces: 'small', at: [[0.5, 0.45]] }];
    const saved = JSON.parse(JSON.stringify(steps));
    expect(tidyStepsSchema.parse(saved)).toEqual(steps);
    expect(tidiedMask(px, W, H, saved)).toEqual(tidiedMask(px, W, H, steps));
    const product = productSchema.parse({ id: 'a', name: 'Vase', category: 'Decor', shape: 'round', widthMm: 200, depthMm: 200, heightMm: 400, createdAt: 'x', updatedAt: 'x', cutouts: { front: steps } });
    expect(product.cutouts.front).toEqual(steps);
    expect(productSchema.parse({ ...product, cutouts: undefined }).cutouts).toEqual({});
  });

  it('PROD-02.9.6 steps from outside the photo or a picture instead of steps are refused', () => {
    expect(() => tidyStepsSchema.parse([{ box: [0, 0, 1.5, 1] }])).toThrow();
    expect(() => tidyStepsSchema.parse([{ flip: 'out', pieces: 'big', at: [] }])).toThrow();
    expect(() => tidyStepsSchema.parse('data:image/png;base64,AAAA')).toThrow();
  });

  it('PROD-02.9.6 the same steps give the same cut-out when the photo is read at another size', () => {
    const steps: TidySteps = [{ flip: 'out', pieces: 'big', at: [[91 / W, 90 / H]] }];
    const small = photo(W / 2, H / 2, (x, y) => room(x * 2, y * 2), [[22, 20, 37, 60, GREEN], [22, 35, 37, 39, GOLD], [41, 30, 50, 59, RED]]);
    const half = tidiedMask(small, W / 2, H / 2, steps);
    const full = resampleMask(tidiedMask(px, W, H, steps), W, H, W / 2, H / 2);
    let same = 0;
    for (let k = 0; k < half.length; k++) if (half[k] === full[k]) same++;
    expect(same / half.length).toBeGreaterThan(0.97);
    expect(half[45 * (W / 2) + 45]).toBe(0);
  });

  it('tidy grid keeps the photo\'s shape, 240 along its longer side', () => {
    expect(tidyGrid(750, 1000)).toEqual({ w: 180, h: 240 });
    expect(tidyGrid(4000, 3000)).toEqual({ w: 240, h: 180 });
    expect(tidyGrid(1, 1)).toEqual({ w: 240, h: 240 });
  });
});
