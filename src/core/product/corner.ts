import { z } from 'zod';
import type { Outline } from './silhouette';

// VIEW-05.19: L-shaped sofas. A photo's outline can't be grown into one (the long part comes
// towards you, so a flat outline of it turns into a lump), so an L-shaped sofa is built from its
// own few measurements instead, and the photos fill those in and colour it.
//
// Coordinates are the product's own (see cartoon.ts): x to the right as you look at its front,
// z towards its front, y up. "Left" is always the left as you look at the sofa.

const length = z.number().min(1).max(20000);
export const cornerSchema = z.object({
  /** Which end the long part (the chaise) is on, as you look at the sofa. */
  longSide: z.enum(['left', 'right']),
  /** How wide the long part is. */
  longWidthMm: length,
  /** How deep the rest of the sofa is, back to front. */
  seatDepthMm: length,
  /** How high the seat is off the floor. */
  seatHeightMm: length,
});
export type Corner = z.infer<typeof cornerSchema>;

/** What the photos say, as shares of the sofa's own width, depth and height. Anything unclear is left out. */
export interface CornerReading {
  longSide?: Corner['longSide'];
  longWidth?: number;
  seatDepth?: number;
  seatHeight?: number;
  /** Used for the cartoon only. */
  armHeight?: number;
  legHeight?: number;
}

/** A usual L-shaped sofa, for anything the photos don't show. */
const USUAL = { longWidth: 0.3, seatDepth: 0.58, seatHeight: 0.52 };
const LIMITS = { longWidth: [0.15, 0.6], seatDepth: [0.3, 0.85], seatHeight: [0.25, 0.75] } as const;
/** VIEW-05.19d: the size an L-shaped sofa starts at in Add product, until its own is typed. */
export const USUAL_CORNER_SIZE = { widthMm: 2500, depthMm: 1500, heightMm: 850 };

/** The smallest and largest each measurement can be for a sofa of this size, in whole millimetres. */
export function cornerLimits(size: Size): Record<'longWidthMm' | 'seatDepthMm' | 'seatHeightMm', readonly [number, number]> {
  const of = (key: keyof typeof LIMITS, whole: number) => [Math.max(1, Math.ceil(whole * LIMITS[key][0])), Math.max(1, Math.floor(whole * LIMITS[key][1]))] as const;
  return { longWidthMm: of('longWidth', size.widthMm), seatDepthMm: of('seatDepth', size.depthMm), seatHeightMm: of('seatHeight', size.heightMm) };
}

interface Size { widthMm: number; depthMm: number; heightMm: number }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The sofa's own measurements: typed ones first, then what the photos show, then the usual; always possible for its size. */
export function cornerDims(size: Size, typed?: Partial<Corner> | null, read?: CornerReading | null): Corner {
  const limits = cornerLimits(size);
  const one = (key: keyof typeof USUAL, given: number | undefined, whole: number) =>
    clamp(given ?? Math.round((whole * (read?.[key] ?? USUAL[key])) / 10) * 10, ...limits[`${key}Mm`]);
  return {
    longSide: typed?.longSide ?? read?.longSide ?? 'left',
    longWidthMm: one('longWidth', typed?.longWidthMm, size.widthMm),
    seatDepthMm: one('seatDepth', typed?.seatDepthMm, size.depthMm),
    seatHeightMm: one('seatHeight', typed?.seatHeightMm, size.heightMm),
  };
}

/** One upright block of a footprint: its middle and size on the product's own x and z, and its height. */
export interface Block { x: number; z: number; widthMm: number; depthMm: number; topMm: number }

/** The two blocks an L-shaped sofa really takes up: the sofa along the back, and the low end of its long part. */
export function cornerBlocks(size: Size, c: Corner): Block[] {
  const rest = size.depthMm - c.seatDepthMm, side = c.longSide === 'left' ? -1 : 1;
  return [
    { x: 0, z: -rest / 2, widthMm: size.widthMm, depthMm: c.seatDepthMm, topMm: size.heightMm },
    { x: (side * (size.widthMm - c.longWidthMm)) / 2, z: c.seatDepthMm / 2, widthMm: c.longWidthMm, depthMm: rest, topMm: c.seatHeightMm },
  ];
}

/** The outline of its footprint as [x, z] corners, clockwise seen from above with the front towards you. */
export function cornerOutline(size: Pick<Size, 'widthMm' | 'depthMm'>, c: Corner): [number, number][] {
  const w = size.widthMm / 2, d = size.depthMm / 2, step = -d + c.seatDepthMm, inner = -w + c.longWidthMm;
  const left: [number, number][] = [[-w, -d], [w, -d], [w, step], [inner, step], [inner, d], [-w, d]];
  return c.longSide === 'left' ? left : left.map(([x, z]) => [-x, z] as [number, number]).reverse();
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** How high the product reaches in each column of its outline, as a share of its height, left to right. */
function tops({ w, mask, box }: Outline): number[] {
  const h = box.y1 - box.y0 + 1;
  return Array.from({ length: box.x1 - box.x0 + 1 }, (_, i) => {
    for (let y = box.y0; y <= box.y1; y++) if (mask[y * w + box.x0 + i]) return (box.y1 + 1 - y) / h;
    return 0;
  });
}

/** How far down the product reaches in each column: 0 at its top, 1 at its lowest point. */
function bottoms({ w, mask, box }: Outline): number[] {
  const h = box.y1 - box.y0 + 1;
  return Array.from({ length: box.x1 - box.x0 + 1 }, (_, i) => {
    for (let y = box.y1; y >= box.y0; y--) if (mask[y * w + box.x0 + i]) return (y + 1 - box.y0) / h;
    return 0;
  });
}

/** From the side, an L-shaped sofa is a tall block (its arm and back) with a long low part in front. */
function readSide(side: Outline): CornerReading {
  const top = tops(side), n = top.length;
  if (n < 12) return {};
  const end = (from: number, to: number) => median(top.slice(Math.floor(n * from), Math.ceil(n * to)));
  const a = end(0.04, 0.24), b = end(0.76, 0.96);
  const [low, tall] = a < b ? [a, b] : [b, a];
  if (low > 0.72 || tall - low < 0.15) return {};
  const line = (low + tall) / 2, high = top.filter((t) => t > line);
  const seatDepth = high.length / n;
  // A plain sofa seen from the side is only tall at its thin back.
  if (seatDepth < 0.4 || seatDepth > 0.82) return {};
  const rows = legRows(side);
  return { seatDepth, seatHeight: low, armHeight: median(high), ...(rows ? { legHeight: rows / (side.box.y1 - side.box.y0 + 1) } : {}) };
}

/** How many rows at the bottom show only thin legs; 0 when that isn't clear. */
export function legRows({ w, mask, box }: Outline): number {
  const across = box.x1 - box.x0 + 1;
  let rows = 0;
  for (let y = box.y1; y >= box.y0; y--, rows++) {
    let filled = 0;
    for (let x = box.x0; x <= box.x1; x++) filled += mask[y * w + x]!;
    if (filled > across * 0.45) break;
  }
  return rows / (box.y1 - box.y0 + 1) <= 0.35 ? rows : 0;
}

/** From the front, the long part comes towards you, so its end reaches lower in the photo. */
function readFront(front: Outline): CornerReading {
  const low = bottoms(front), n = low.length;
  if (n < 12) return {};
  const third = Math.ceil(n / 3), left = Math.max(...low.slice(0, third)), right = Math.max(...low.slice(-third));
  if (Math.abs(left - right) < 0.08) return {};
  const longSide = left > right ? 'left' : 'right';
  const line = (left + right) / 2, columns = longSide === 'left' ? low : [...low].reverse();
  let far = 0;
  columns.forEach((v, i) => { if (v > line && i < n * 0.7) far = i + 1; });
  // The end nearest to you looks a little wider than it is.
  return { longSide, longWidth: (far / n) * 0.95 };
}

/** VIEW-05.19b: the sofa's own proportions, as far as its photos show them. */
export function readCorner(front: Outline | null, side: Outline | null): CornerReading {
  return { ...(front ? readFront(front) : {}), ...(side ? readSide(side) : {}) };
}

/** VIEW-05.19d: both photos clearly show an L-shaped sofa. One alone could be a plain sofa seen at a slant. */
export const looksLikeCorner = (r: CornerReading): boolean => r.longSide !== undefined && r.seatDepth !== undefined;

/** The biggest square wholly inside the product, in grid cells: a clean patch of its fabric. */
export function largestSquare({ w, h, mask }: Pick<Outline, 'w' | 'h' | 'mask'>): { x: number; y: number; size: number } {
  const run = new Uint16Array(w * h);
  let best = { x: 0, y: 0, size: 0 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (!mask[k]) continue;
    run[k] = x && y ? Math.min(run[k - 1]!, run[k - w]!, run[k - w - 1]!) + 1 : 1;
    if (run[k]! > best.size) best = { x: x - run[k]! + 1, y: y - run[k]! + 1, size: run[k]! };
  }
  return best;
}
