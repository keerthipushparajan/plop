import type { Point } from './geometry';
import { tidyTurn, type Footprint } from './products';
import type { PlacedProduct } from './schema';
import type { ProductShape } from '../product/schema';

// PLACE-09: putting things on top of other things. Plan coordinates (CLAUDE.md 9.3): x right,
// y up, millimetres; heights up from the finished floor. Nothing about stacking is saved: an
// item rests on another when it stands on its top (within ON_TOP_MM) with its middle over it
// (PLACE-09.1a). That keeps old rooms working and means a typed height can also stack things.

/** What stacking needs to know about a placed product's library item. */
export interface StackLook extends Footprint {
  heightMm: number;
  shape: ProductShape;
}

/** PLACE-09.1: these never carry anything on top. */
const NOT_SURFACES: readonly ProductShape[] = ['sofa', 'lsofa', 'chair', 'lamp', 'plant', 'curtain', 'cushion', 'rug', 'mirror', 'art'];
export const isSurface = (shape: ProductShape) => !NOT_SURFACES.includes(shape);

/** Within this height an item counts as standing on the top below it. */
export const ON_TOP_MM = 5;
const DEG = Math.PI / 180;

/** Is the plan point over the item's footprint (its ellipse when round)? */
export function isOver(at: Point, p: PlacedProduct, f: Footprint): boolean {
  const c = Math.cos(p.turnDeg * DEG);
  const s = Math.sin(p.turnDeg * DEG);
  const dx = at[0] - p.xMm;
  const dy = at[1] - p.yMm;
  // Into the product's own sideways (u) and front-to-back (v) directions, as products.ts axes().
  const u = dx * c + dy * s;
  const v = -dx * s + dy * c;
  const hw = f.widthMm / 2;
  const hd = f.depthMm / 2;
  if (hw <= 0 || hd <= 0) return false;
  return f.round ? (u / hw) ** 2 + (v / hd) ** 2 <= 1 : Math.abs(u) <= hw && Math.abs(v) <= hd;
}

const topOf = (p: PlacedProduct, look: StackLook) => p.fromFloorMm + look.heightMm;

/** PLACE-09.1a: does `child` stand on top of `below`? */
export function restsOn(child: PlacedProduct, below: PlacedProduct, look: (p: PlacedProduct) => StackLook): boolean {
  if (child.id === below.id || child.mount !== 'floor' || below.mount !== 'floor') return false;
  const b = look(below);
  if (!isSurface(b.shape) || child.fromFloorMm < 1) return false;
  return Math.abs(child.fromFloorMm - topOf(below, b)) <= ON_TOP_MM && isOver([child.xMm, child.yMm], below, b);
}

/** Is it standing on anything at all? */
export const isStacked = (p: PlacedProduct, all: readonly PlacedProduct[], look: (p: PlacedProduct) => StackLook) =>
  all.some((o) => restsOn(p, o, look));

/**
 * What `child` stands on. When it is over two tops at the same height (a copied table still
 * overlapping the original) it belongs to the one whose middle is nearest.
 */
export function supportOf(child: PlacedProduct, all: readonly PlacedProduct[], look: (p: PlacedProduct) => StackLook): PlacedProduct | null {
  let best: PlacedProduct | null = null;
  let bestDist = Infinity;
  for (const o of all) {
    if (!restsOn(child, o, look)) continue;
    const d = Math.hypot(child.xMm - o.xMm, child.yMm - o.yMm);
    if (d < bestDist) { best = o; bestDist = d; }
  }
  return best;
}

/** PLACE-09.2: everything resting on this item, and on those, and so on (ids, nearest first). */
export function carriedBy(all: readonly PlacedProduct[], id: string, look: (p: PlacedProduct) => StackLook): string[] {
  const found: string[] = [];
  const queue = [id];
  while (queue.length) {
    const next = queue.shift();
    const below = all.find((p) => p.id === next);
    if (!below) continue;
    for (const p of all) {
      if (p.id === id || found.includes(p.id) || !restsOn(p, below, look) || supportOf(p, all, look)?.id !== below.id) continue;
      found.push(p.id);
      queue.push(p.id);
    }
  }
  return found;
}

/** PLACE-09.1: the highest top under a plan point, leaving out `skip` (the item and what it carries). */
export function surfaceAt(all: readonly PlacedProduct[], at: Point, look: (p: PlacedProduct) => StackLook, skip: ReadonlySet<string>): { below: PlacedProduct; topMm: number } | null {
  let best: { below: PlacedProduct; topMm: number } | null = null;
  for (const p of all) {
    if (skip.has(p.id) || p.mount !== 'floor') continue;
    const l = look(p);
    if (!isSurface(l.shape) || l.heightMm <= 0 || !isOver(at, p, l)) continue;
    const top = topOf(p, l);
    if (!best || top > best.topMm) best = { below: p, topMm: Math.round(top * 10) / 10 };
  }
  return best;
}

/** How the item below moved: along the plan, up, and turned about its own middle. */
export interface StackMove { from: PlacedProduct; to: PlacedProduct }

/** PLACE-09.2: moves the carried items the same way the item below moved, keeping their place on it. */
export function carryAlong(all: readonly PlacedProduct[], carried: ReadonlySet<string>, move: StackMove): PlacedProduct[] {
  const { from, to } = move;
  const turn = to.turnDeg - from.turnDeg;
  const c = Math.cos(turn * DEG);
  const s = Math.sin(turn * DEG);
  const dz = to.fromFloorMm - from.fromFloorMm;
  return all.map((p) => {
    if (!carried.has(p.id)) return p;
    const ox = p.xMm - from.xMm;
    const oy = p.yMm - from.yMm;
    // Turning is anticlockwise on the plan, as the footprint axes in products.ts.
    const x = to.xMm + ox * c - oy * s;
    const y = to.yMm + ox * s + oy * c;
    return { ...p, xMm: Math.round(x * 10) / 10, yMm: Math.round(y * 10) / 10, fromFloorMm: Math.max(0, Math.round((p.fromFloorMm + dz) * 10) / 10), turnDeg: tidyTurn(p.turnDeg + turn) };
  });
}

/** PLACE-09.2 "Keep them": what stood on a removed item drops by its height, keeping their own stacks. */
export function dropCarried(all: readonly PlacedProduct[], removed: PlacedProduct, carried: ReadonlySet<string>, removedHeightMm: number): PlacedProduct[] {
  return all
    .filter((p) => p.id !== removed.id)
    .map((p) => (carried.has(p.id) ? { ...p, fromFloorMm: Math.max(0, Math.round((p.fromFloorMm - removedHeightMm) * 10) / 10) } : p));
}
