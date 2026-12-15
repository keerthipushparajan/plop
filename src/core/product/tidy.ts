import { z } from 'zod';
import { productMask } from './cutout';
import { pieceAt, splitIntoPieces, type Pieces } from './pieces';

// PROD-02.9: Tidy the cut-out. The user's choices are saved with the product as a short list of
// steps (PROD-02.9.6), never as a picture: flips of the pieces under some points, and boxes.
// Points and boxes are shares of the photo's width and height (0 to 1, from the top left), so the
// steps replay the same on the photo whatever size it is read at.

const share = z.number().min(0).max(1);
const point = z.tuple([share, share]);

export const tidyStepSchema = z.union([
  /** PROD-02.9.2: every piece under these points becomes kept ("keep") or left out ("out"). */
  z.object({ flip: z.enum(['keep', 'out']), pieces: z.enum(['big', 'small']), at: z.array(point).min(1).max(4000) }),
  /** PROD-02.9.4: everything outside the box is left out, and plop. guesses again inside it. */
  z.object({ box: z.tuple([share, share, share, share]) }),
]);
export type TidyStep = z.infer<typeof tidyStepSchema>;
export const tidyStepsSchema = z.array(tidyStepSchema).max(500);
export type TidySteps = z.infer<typeof tidyStepsSchema>;

/** The longer side of the grid the photo is split and tidied on. */
export const TIDY_GRID = 240;
/** The automatic guess inside a box looks at a slightly bigger box, so a snug box doesn't cut the product. */
const BOX_ROOM = 0.06;
/** Steps' numbers are kept to this many decimals (a tenth of a pixel on a big photo). */
const DECIMALS = 4;

export const roundShare = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10 ** DECIMALS) / 10 ** DECIMALS;

/** The grid size for a photo of this shape: TIDY_GRID along its longer side. */
export function tidyGrid(photoW: number, photoH: number): { w: number; h: number } {
  const s = TIDY_GRID / Math.max(photoW, photoH, 1);
  return { w: Math.max(8, Math.round(photoW * s)), h: Math.max(8, Math.round(photoH * s)) };
}

/** The automatic guess for each small piece (1 = kept), from PROD-02.8's cut-out, inside a box of grid cells if given. */
export function guessKeep(px: ArrayLike<number>, pieces: Pieces, box?: [number, number, number, number]): Uint8Array {
  const { w, h, label, n } = pieces;
  const [x0, y0, x1, y1] = box ?? [0, 0, w, h];
  const bw = x1 - x0, bh = y1 - y0;
  const crop = new Uint8ClampedArray(bw * bh * 4);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const from = ((y + y0) * w + x + x0) * 4, to = (y * bw + x) * 4;
    crop[to] = px[from]!; crop[to + 1] = px[from + 1]!; crop[to + 2] = px[from + 2]!; crop[to + 3] = px[from + 3]!;
  }
  const mask = productMask(crop, bw, bh);
  const kept = new Float32Array(n), all = new Float32Array(n);
  for (let p = 0; p < w * h; p++) {
    const x = p % w, y = (p - x) / w;
    all[label[p]!]!++;
    if (x >= x0 && x < x1 && y >= y0 && y < y1 && mask[(y - y0) * bw + (x - x0)]) kept[label[p]!]!++;
  }
  // A piece is kept when most of it is product.
  return Uint8Array.from(kept, (v, i) => (v / all[i]! > 0.5 ? 1 : 0));
}

/** Sets every small piece in the same piece (big or small) as `piece`; true when anything changed. */
export function setPiece(keep: Uint8Array, pieces: Pieces, piece: number, big: boolean, value: 0 | 1): boolean {
  let changed = false;
  if (!big) { if (keep[piece] !== value) { keep[piece] = value; changed = true; } return changed; }
  const g = pieces.group[piece];
  for (let i = 0; i < pieces.n; i++) if (pieces.group[i] === g && keep[i] !== value) { keep[i] = value; changed = true; }
  return changed;
}

/** PROD-02.9.4: what a box gives: everything with its middle outside is left out; inside, a new guess. */
export function boxKeep(px: ArrayLike<number>, pieces: Pieces, box: readonly [number, number, number, number]): Uint8Array {
  const { w, h, label, n } = pieces;
  const x0 = Math.round(Math.min(box[0], box[2]) * w), x1 = Math.round(Math.max(box[0], box[2]) * w);
  const y0 = Math.round(Math.min(box[1], box[3]) * h), y1 = Math.round(Math.max(box[1], box[3]) * h);
  const room = Math.round(Math.max(x1 - x0, y1 - y0) * BOX_ROOM);
  const keep = guessKeep(px, pieces, [Math.max(0, x0 - room), Math.max(0, y0 - room), Math.min(w, x1 + room), Math.min(h, y1 + room)]);
  const cx = new Float32Array(n), cy = new Float32Array(n), count = new Float32Array(n);
  for (let p = 0; p < w * h; p++) { const l = label[p]!; cx[l]! += p % w; cy[l]! += Math.floor(p / w); count[l]!++; }
  for (let i = 0; i < n; i++) {
    const x = cx[i]! / count[i]!, y = cy[i]! / count[i]!;
    if (x < x0 || x > x1 || y < y0 || y > y1) keep[i] = 0;
  }
  return keep;
}

/** Applies one step to the kept pieces (changing `keep`, or returning a new one for a box). */
export function applyStep(px: ArrayLike<number>, pieces: Pieces, keep: Uint8Array, step: TidyStep): Uint8Array {
  if ('box' in step) {
    const [a, b, c, d] = step.box;
    // A box too small to mean anything (a slip of the mouse) changes nothing.
    if (Math.abs(c - a) * pieces.w <= 8 || Math.abs(d - b) * pieces.h <= 8) return keep;
    return boxKeep(px, pieces, step.box);
  }
  const value = step.flip === 'keep' ? 1 : 0;
  for (const [u, v] of step.at) setPiece(keep, pieces, pieceAt(pieces, u, v), step.pieces === 'big', value);
  return keep;
}

/** PROD-02.9.6: the kept pieces after replaying the steps on the automatic guess. */
export function replayKeep(px: ArrayLike<number>, pieces: Pieces, steps: TidySteps): Uint8Array {
  let keep = guessKeep(px, pieces);
  for (const step of steps) keep = applyStep(px, pieces, keep, step);
  return keep;
}

/** 1 for every pixel of a kept piece. */
export function maskOfKeep(pieces: Pieces, keep: Uint8Array): Uint8Array {
  const out = new Uint8Array(pieces.w * pieces.h);
  for (let p = 0; p < out.length; p++) out[p] = keep[pieces.label[p]!]!;
  return out;
}

/** PROD-02.9: the tidied cut-out of a photo read on its tidy grid (see tidyGrid). */
export function tidiedMask(px: ArrayLike<number>, w: number, h: number, steps: TidySteps): Uint8Array {
  const pieces = splitIntoPieces(px, w, h);
  return maskOfKeep(pieces, replayKeep(px, pieces, steps));
}

/** A mask read at another size (nearest cell), e.g. from the tidy grid to the outline grid. */
export function resampleMask(mask: Uint8Array, w: number, h: number, toW: number, toH: number): Uint8Array {
  const out = new Uint8Array(toW * toH);
  for (let y = 0; y < toH; y++) {
    const sy = Math.min(h - 1, Math.floor(((y + 0.5) * h) / toH));
    for (let x = 0; x < toW; x++) out[y * toW + x] = mask[sy * w + Math.min(w - 1, Math.floor(((x + 0.5) * w) / toW))]!;
  }
  return out;
}
