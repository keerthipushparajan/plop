import { cornerBlocks, type Corner } from '../product/corner';
import { floorOutline, onWall, wallLetter, walls, type Point } from './geometry';
import { fixedHeights } from './items';
import { footprintCorners, reach, wallGaps } from './products';
import type { PlacedProduct, RoomFile } from './schema';

// FIT-01, 03, 04, 05: fit warnings. Helpful, never restrictive: they explain and suggest a
// fix, and the person can dismiss each one for that product. Plan coordinates, millimetres.

/** What fit checks need to know about a placed product's product. */
export interface FitProduct {
  name: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  round: boolean;
  /** Rugs and other flat things lie under everything and never clash. */
  flat: boolean;
  /** "Needs space in front (doors, drawers)" (PROD-01.4). */
  needsFront: boolean;
  /** PLACE-05: curtains are soft and drape behind furniture, so they don't clash with what stands on the floor. */
  curtain?: boolean;
  /** VIEW-05.19: an L-shaped sofa covers only its L, not the whole rectangle it fits in. */
  corner?: Corner;
}

export type FitKind = 'wall' | 'ceiling' | 'overlap' | 'door' | 'window' | 'fixed' | 'front';

export interface FitProblem {
  /** The placed product the warning is about. */
  placedId: string;
  kind: FitKind;
  /** Stable per product and cause, so a dismissal sticks (e.g. "door:<opening id>"). */
  key: string;
  /** Plain words: what is wrong, then a suggested fix. */
  text: string;
  fix: string;
}

/** Things closer than this count as touching, not clashing. */
const TOUCH_MM = 1;
/** FIT-05: radiators need room in front to warm the room. */
const RADIATOR_CLEAR_MM = 150;
/** FIT-03: in front of a window, this deep, anything taller than the sill blocks it. */
const WINDOW_DEPTH_MM = 300;
/** FIT-03: products with doors or drawers need this much free in front. */
const FRONT_CLEAR_MM = 500;

type Poly = Point[];

/** Separating-axis test for two convex shapes; touching edges don't count. */
export function overlaps(a: Poly, b: Poly): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]!;
      const q = poly[(i + 1) % poly.length]!;
      const axis: Point = [q[1] - p[1], p[0] - q[0]];
      const len = Math.hypot(axis[0], axis[1]) || 1;
      const proj = (s: Poly) => s.map((v) => (v[0] * axis[0] + v[1] * axis[1]) / len);
      const pa = proj(a);
      const pb = proj(b);
      if (Math.max(...pa) <= Math.min(...pb) + TOUCH_MM || Math.max(...pb) <= Math.min(...pa) + TOUCH_MM) return false;
    }
  }
  return true;
}

/** A round product's footprint as a 16-sided shape, so overlaps follow its curve. */
function shapeOf(p: PlacedProduct, f: FitProduct): Poly {
  if (!f.round) return footprintCorners([p.xMm, p.yMm], p.turnDeg, f);
  const c = Math.cos((p.turnDeg * Math.PI) / 180);
  const s = Math.sin((p.turnDeg * Math.PI) / 180);
  return Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 2 * Math.PI;
    const u = (Math.cos(a) * f.widthMm) / 2;
    const v = (Math.sin(a) * f.depthMm) / 2;
    return [p.xMm + u * c - v * s, p.yMm + u * s + v * c] as Point;
  });
}

/** The floor a product really covers, as one or more blocks, each with its own height above the product's foot. */
function blocksOf(p: PlacedProduct, f: FitProduct): { shape: Poly; topMm: number }[] {
  if (!f.corner) return [{ shape: shapeOf(p, f), topMm: f.heightMm }];
  const c = Math.cos((p.turnDeg * Math.PI) / 180), s = Math.sin((p.turnDeg * Math.PI) / 180);
  // The product's front (z) is down the plan at turn 0, so v is -z.
  return cornerBlocks(f, f.corner).map((b) => ({ topMm: b.topMm, shape: footprintCorners([p.xMm + b.x * c + b.z * s, p.yMm + b.x * s - b.z * c], p.turnDeg, { ...b, round: false }) }));
}

/** A strip in front of a wall: from `t0` to `t1` along it, `depth` into the room, starting `from` out from the wall. */
export const strip = (room: Pick<RoomFile, 'shape'>, wall: number, t0: number, t1: number, depth: number, from = 0): Poly | null => {
  const w = walls(room.shape)[wall];
  return w ? [onWall(w, t0, from), onWall(w, t1, from), onWall(w, t1, from + depth), onWall(w, t0, from + depth)] : null;
};

/**
 * FIT-03.2: the quarter circle a door sweeps as it opens into the room, exactly as the
 * plan draws it (hinge corner, then the arc from the closed edge to the open leaf).
 * A square strip flagged products that sit clear of the arc (Keerthi, 14 December 2026).
 */
const doorSweep = (room: Pick<RoomFile, 'shape'>, wall: number, from: number, width: number, hinge: 'left' | 'right'): Poly | null => {
  const w = walls(room.shape)[wall];
  if (!w) return null;
  const hingeT = hinge === 'left' ? from : from + width;
  const towardFree = hinge === 'left' ? 1 : -1;
  const steps = 12;
  const arc = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * (Math.PI / 2);
    return onWall(w, hingeT + towardFree * width * Math.cos(a), width * Math.sin(a));
  });
  return [onWall(w, hingeT, 0), ...arc];
};

/** Is a point inside the room's outline? (Ray casting; a point on a wall counts as inside.) */
function insideRoom(room: Pick<RoomFile, 'shape'>, pt: Point): boolean {
  // An open side (ROOM-03.7) or an unfinished gap counts as the room's edge too.
  const corners = floorOutline(room.shape);
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [xi, yi] = corners[i]!;
    const [xj, yj] = corners[j]!;
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  if (inside) return true;
  return walls(room.shape).some((w) => {
    const t = (pt[0] - w.start[0]) * w.along[0] + (pt[1] - w.start[1]) * w.along[1];
    const d = (pt[0] - w.start[0]) * w.inward[0] + (pt[1] - w.start[1]) * w.inward[1];
    return t >= 0 && t <= w.lengthMm && Math.abs(d) <= TOUCH_MM;
  });
}

const heightsOverlap = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - TOUCH_MM && b0 < a1 - TOUCH_MM;
const roundUp = (mm: number) => Math.ceil(mm / 10) * 10;

export type FitRoom = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'fixed' | 'products'>;
export type FitWords = {
  wall: (name: string, wall: string) => string; wallFix: (mm: number) => string;
  ceiling: (name: string) => string; ceilingFix: (mm: number) => string;
  overlap: (name: string, other: string) => string; overlapFix: string;
  door: (name: string, wall: string) => string; doorFix: (mm: number, wall: string) => string;
  window: (name: string, wall: string) => string; windowFix: (sill: number) => string;
  fixed: (name: string, feature: string) => string; fixedFix: (feature: string, radiator: boolean) => string;
  front: (name: string) => string; frontFix: string;
};

/** How far to slide a footprint along a wall to clear the span [d0, d1] (either way, the shorter). */
function slideToClear(room: Pick<RoomFile, 'shape'>, wall: number, shape: Poly, d0: number, d1: number): number {
  const w = walls(room.shape)[wall]!;
  const along = shape.map((c) => (c[0] - w.start[0]) * w.along[0] + (c[1] - w.start[1]) * w.along[1]);
  return Math.min(d1 - Math.min(...along), Math.max(...along) - d0);
}

/** Every fit warning in the room, products in list order, skipping hidden and dismissed ones. */
export function fitProblems(room: FitRoom, look: (productId: string) => FitProduct, words: FitWords, featureName: (id: string) => string): FitProblem[] {
  const out: FitProblem[] = [];
  const placed = room.products.filter((p) => !p.hidden);
  for (const p of placed) {
    const f = look(p.productId);
    const blocks = blocksOf(p, f);
    const top = p.fromFloorMm + f.heightMm;
    const add = (kind: FitKind, cause: string, text: string, fix: string) => {
      const key = `${kind}:${cause}`;
      if (!p.dismissed.includes(key)) out.push({ placedId: p.id, kind, key, text, fix });
    };

    // FIT-04: through a wall, or above the ceiling.
    const worst = wallGaps(room.shape, [p.xMm, p.yMm], p.turnDeg, f)[0];
    if (worst && worst.mm < -TOUCH_MM) add('wall', worst.wall, words.wall(f.name, worst.wall), words.wallFix(roundUp(-worst.mm)));
    if (top > room.ceilingMm + TOUCH_MM) add('ceiling', 'ceiling', words.ceiling(f.name), words.ceilingFix(roundUp(top - room.ceilingMm)));
    if (f.flat) continue;

    // FIT-01: two products in the same space (reported once, on the later one).
    for (const o of placed) {
      if (o === p) break;
      const g = look(o.productId);
      if (g.flat) continue;
      if ((f.curtain && o.mount === 'floor') || (g.curtain && p.mount === 'floor')) continue;
      const others = blocksOf(o, g);
      if (blocks.some((a) => others.some((b) => heightsOverlap(p.fromFloorMm, p.fromFloorMm + a.topMm, o.fromFloorMm, o.fromFloorMm + b.topMm) && overlaps(a.shape, b.shape)))) add('overlap', o.id, words.overlap(f.name, g.name), words.overlapFix);
    }

    // FIT-03: in the way of a door swing; taller than the sill in front of a window.
    for (const o of room.openings) {
      if (o.hidden) continue;
      const wall = wallLetter(o.wall);
      if (o.kind === 'door' && o.swing === 'in') {
        const zone = doorSweep(room, o.wall, o.fromCornerMm, o.widthMm, o.hinge);
        const hit = zone ? blocks.filter((b) => overlaps(b.shape, zone)).flatMap((b) => b.shape) : [];
        if (hit.length) add('door', o.id, words.door(f.name, wall), words.doorFix(roundUp(slideToClear(room, o.wall, hit, o.fromCornerMm, o.fromCornerMm + o.widthMm)), wall));
      }
      if (o.kind === 'window' && top > o.sillMm + TOUCH_MM) {
        const zone = strip(room, o.wall, o.fromCornerMm, o.fromCornerMm + o.widthMm, WINDOW_DEPTH_MM);
        if (zone && blocks.some((b) => p.fromFloorMm + b.topMm > o.sillMm + TOUCH_MM && overlaps(b.shape, zone))) add('window', o.id, words.window(f.name, wall), words.windowFix(o.sillMm));
      }
    }

    // FIT-05: clashing with fixed features (and keeping radiators clear).
    for (const x of room.fixed) {
      if (x.hidden) continue;
      const [z0, z1] = fixedHeights(x, room.ceilingMm);
      const radiator = x.kind === 'radiator';
      const zone = strip(room, x.wall, x.fromCornerMm, x.fromCornerMm + x.widthMm, x.depthMm + (radiator ? RADIATOR_CLEAR_MM : 0), x.outMm);
      if (zone && blocks.some((b) => heightsOverlap(p.fromFloorMm, p.fromFloorMm + b.topMm, z0, z1) && overlaps(b.shape, zone))) add('fixed', x.id, words.fixed(f.name, featureName(x.id)), words.fixedFix(featureName(x.id), radiator));
    }

    // FIT-03: products with doors or drawers need free space in front.
    if (f.needsFront) {
      const front: Point = [Math.sin((p.turnDeg * Math.PI) / 180), -Math.cos((p.turnDeg * Math.PI) / 180)];
      const reachFront = reach(p.turnDeg, f, front);
      const c = Math.cos((p.turnDeg * Math.PI) / 180);
      const s = Math.sin((p.turnDeg * Math.PI) / 180);
      const corner = (u: number, v: number): Point => [p.xMm + u * c - v * s, p.yMm + u * s + v * c];
      const hw = f.widthMm / 2;
      const zone: Poly = [corner(-hw, -reachFront), corner(hw, -reachFront), corner(hw, -reachFront - FRONT_CLEAR_MM), corner(-hw, -reachFront - FRONT_CLEAR_MM)];
      const blockedByWall = zone.some((pt) => !insideRoom(room, pt));
      const blockedByProduct = placed.some((o) => o !== p && !look(o.productId).flat && blocksOf(o, look(o.productId)).some((b) => overlaps(zone, b.shape)));
      if (blockedByWall || blockedByProduct) add('front', 'front', words.front(f.name), words.frontFix);
    }
  }
  return out;
}
