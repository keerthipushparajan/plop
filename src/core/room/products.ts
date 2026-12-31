import { bounds, floorOutline, wallLetter, walls, type Point } from './geometry';
import type { Flowers, PlacedLight, PlacedProduct, RoomShape } from './schema';
import type { Corner } from '../product/corner';
import type { CartoonColours, Cutouts, ProductCategory, ProductShape } from '../product/schema';

// PLACE-01 to PLACE-04: placing library products in a room. Plan coordinates (CLAUDE.md 9.3):
// x right, y up, millimetres. A placed product's x/y is the centre of its footprint. People
// read positions measured from the room's centre (PLACE-02.0), which is the middle of the
// box that holds the room's outline.

/** What placement needs to know about a product: its footprint and whether it is round. */
export interface Footprint {
  widthMm: number;
  depthMm: number;
  round: boolean;
}

/** PLACE-02.1: within this distance an item snaps flush to a wall or a centre line. */
export const SNAP_DISTANCE_MM = 100;
/** PLACE-03.1: turning snaps every 15°. */
export const TURN_STEP_DEG = 15;
const DEG = Math.PI / 180;

export function roomCentre(shape: RoomShape): Point {
  const b = bounds(floorOutline(shape));
  return [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
}

/** Position measured from the room's centre (PLACE-02.0), and back. */
export const fromCentre = (shape: RoomShape, p: Point): Point => { const c = roomCentre(shape); return [p[0] - c[0], p[1] - c[1]]; };
export const toPlan = (shape: RoomShape, p: Point): Point => { const c = roomCentre(shape); return [p[0] + c[0], p[1] + c[1]]; };

/** Keeps an angle between 0 and 360 (exclusive), tidy to 0.1°. */
export const tidyTurn = (deg: number) => Math.round((((deg % 360) + 360) % 360) * 10) / 10 % 360;

/** The product's own sideways (width) and front-to-back (depth) directions on the plan. */
function axes(turnDeg: number): { ex: Point; ey: Point } {
  const c = Math.cos(turnDeg * DEG);
  const s = Math.sin(turnDeg * DEG);
  return { ex: [c, s], ey: [-s, c] };
}

/** The four corners of the footprint (a round product uses the box it fits in). */
export function footprintCorners(at: Point, turnDeg: number, f: Footprint): Point[] {
  const { ex, ey } = axes(turnDeg);
  const hw = f.widthMm / 2;
  const hd = f.depthMm / 2;
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]) => [at[0] + ex[0] * hw * u + ey[0] * hd * v, at[1] + ex[1] * hw * u + ey[1] * hd * v]);
}

/** How far the footprint reaches from its centre in direction `u` (a unit vector). */
export function reach(turnDeg: number, f: Footprint, u: Point): number {
  const { ex, ey } = axes(turnDeg);
  const a = (u[0] * ex[0] + u[1] * ex[1]) * (f.widthMm / 2);
  const b = (u[0] * ey[0] + u[1] * ey[1]) * (f.depthMm / 2);
  return f.round ? Math.hypot(a, b) : Math.abs(a) + Math.abs(b);
}

/** Distance from `from` along `dir` to the nearest wall, and which wall. */
function rayToWall(shape: RoomShape, from: Point, dir: Point): { wall: number; mm: number } | null {
  let best: { wall: number; mm: number } | null = null;
  for (const w of walls(shape)) {
    const ex = w.end[0] - w.start[0];
    const ey = w.end[1] - w.start[1];
    const den = dir[0] * ey - dir[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const qx = w.start[0] - from[0];
    const qy = w.start[1] - from[1];
    const t = (qx * ey - qy * ex) / den;
    const s = (qx * dir[1] - qy * dir[0]) / den;
    if (t >= 0 && s >= -1e-9 && s <= 1 + 1e-9 && (!best || t < best.mm)) best = { wall: w.index, mm: t };
  }
  return best;
}

/**
 * PLACE-02.2: the gaps between the product and the walls straight ahead in each plan direction
 * (right, up, left, down), nearest first. A negative gap means it pokes through that wall.
 */
export function wallGaps(shape: RoomShape, at: Point, turnDeg: number, f: Footprint): { wall: string; mm: number }[] {
  const dirs: Point[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  return dirs
    .map((d) => { const hit = rayToWall(shape, at, d); return hit ? { wall: wallLetter(hit.wall), mm: hit.mm - reach(turnDeg, f, d) } : null; })
    .filter((g): g is { wall: string; mm: number } => g !== null)
    .sort((a, b) => a.mm - b.mm);
}

/**
 * PLACE-02.1: snaps to 10 mm, then flush to any wall the footprint comes within
 * SNAP_DISTANCE_MM of (on either side), then onto the room's centre lines. Returns where it
 * ends up and what it snapped to, so the plan can draw guide lines.
 */
export function snapPlacement(shape: RoomShape, wanted: Point, turnDeg: number, f: Footprint): { at: Point; snapped: string[] } {
  let at: Point = [Math.round(wanted[0] / 10) * 10, Math.round(wanted[1] / 10) * 10];
  const snapped: string[] = [];
  for (const w of walls(shape)) {
    if (w.lengthMm < 1) continue;
    // Gap between the wall line and the footprint's nearest point, measured into the room.
    const gap = Math.min(...footprintCorners(at, turnDeg, f).map((c) => (c[0] - w.start[0]) * w.inward[0] + (c[1] - w.start[1]) * w.inward[1]));
    const gapRound = f.round ? ((at[0] - w.start[0]) * w.inward[0] + (at[1] - w.start[1]) * w.inward[1]) - reach(turnDeg, f, [-w.inward[0], -w.inward[1]]) : gap;
    // Only walls the product is actually next to: its centre lies alongside the wall.
    const along = (at[0] - w.start[0]) * w.along[0] + (at[1] - w.start[1]) * w.along[1];
    if (along < 0 || along > w.lengthMm) continue;
    if (Math.abs(gapRound) > 0.5 && Math.abs(gapRound) < SNAP_DISTANCE_MM) {
      at = [at[0] - w.inward[0] * gapRound, at[1] - w.inward[1] * gapRound];
      snapped.push(`wall ${wallLetter(w.index)}`);
    }
  }
  const c = roomCentre(shape);
  if (!snapped.length) {
    if (Math.abs(at[0] - c[0]) < SNAP_DISTANCE_MM / 2) { at = [c[0], at[1]]; snapped.push('centre x'); }
    if (Math.abs(at[1] - c[1]) < SNAP_DISTANCE_MM / 2) { at = [at[0], c[1]]; snapped.push('centre y'); }
  }
  return { at: [Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10], snapped };
}

/** PLACE-01.1: a new product lands in the middle of the room, each next one a little further along so none hides another. */
export function newPlacement(id: string, productId: string, shape: RoomShape, existing: readonly PlacedProduct[], at?: Point): PlacedProduct {
  const c = roomCentre(shape);
  const n = existing.length % 6;
  const p = at ?? [c[0] + n * 150, c[1] - n * 150];
  return { id, productId, xMm: Math.round(p[0] / 10) * 10, yMm: Math.round(p[1] / 10) * 10, fromFloorMm: 0, turnDeg: 0, mount: 'floor', dismissed: [], hidden: false, locked: false };
}

/** PLACE-06.1: a copy 100 mm along and 100 mm down. */
export function duplicatePlacement(id: string, p: PlacedProduct): PlacedProduct {
  return { ...p, id, xMm: p.xMm + 100, yMm: p.yMm - 100, locked: false, dismissed: [] };
}

/** A placed product with what the views need to draw it: plain data, pictures as data: URLs. */
export interface ShownProduct {
  id: string;
  name: string;
  xMm: number;
  yMm: number;
  fromFloorMm: number;
  turnDeg: number;
  /** PLACE-05.6: a wall thing can be dragged up and down its wall in 3D. */
  mount?: 'floor' | 'wall' | 'ceiling';
  widthMm: number;
  depthMm: number;
  heightMm: number;
  /** VIEW-05.8: which cartoon shape it is drawn as, and its category (for its colour without photos). */
  shape: ProductShape;
  category: ProductCategory;
  /** VIEW-05.12: cartoon colours picked by hand; these win over the photo's colours. */
  colours?: CartoonColours;
  /** VIEW-05.13: words in the notes can choose the cartoon shape too. */
  notes?: string;
  round: boolean;
  /** Flat products (rugs) lie under everything else. */
  flat: boolean;
  pictures: Partial<Record<'front' | 'side' | 'back' | 'top', string>>;
  /** LIGHT-01: a light's bulb (only lights have one). */
  light?: PlacedLight;
  /** PLACE-11: the flowers standing in a vase. */
  flowers?: Flowers;
  /** PROD-02.9: Tidy the cut-out steps for the front and side photos. */
  cutouts?: Cutouts;
  /** VIEW-05.19: the floor an L-shaped sofa really covers. */
  corner?: Corner;
  /** FIT-06.0: has something to check, so the views give it a warning outline. */
  warned?: boolean;
}
