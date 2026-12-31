import { floorOutline, onWall, outline, walls, type Point } from '../room/geometry';
import { fixedHeights } from '../room/items';
import { footprintCorners, roomCentre, type ShownProduct } from '../room/products';
import type { FixedFeature, RoomShape } from '../room/schema';

// REND-04.9: where the reveal's camera stands. Plan coordinates with heights: [x, y, up], in mm.

export type Spot = readonly [number, number, number];
/** `fov` is up and down; `rollDeg` tilts the camera anticlockwise, as a hand-held photo is. */
export interface RevealView { at: Spot; to: Spot; fov: number; rollDeg?: number }
export type Side = 'inside' | 'outside';

/** Kept clear between the camera and the walls, and between it and anything tall. */
const FROM_WALL_MM = 250, FROM_THINGS_MM = 350;
const EYE_MM = 1500;
const STEP_MM = 100;
/** A wide lens, like a phone's, so most of the room fits from inside it. */
const INSIDE_FOV = 60;
/** With this much room ahead there is no need to turn; with less, looking along the room shows more. */
const ENOUGH_MM = 2200;
/** How far out through an open side the camera may stand. */
const THROUGH_MM = 1100;
const TURNS = [0, 30, -30, 60, -60, 90, -90];

const toLine = (p: Point, a: Point, b: Point) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k);
};
function within(p: Point, corners: readonly Point[]): boolean {
  let is = false;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) is = !is;
  });
  return is;
}
const toEdge = (p: Point, corners: readonly Point[]) => Math.min(...corners.map((a, i) => toLine(p, a, corners[(i + 1) % corners.length]!)));

/** How far it is from here to the wall straight ahead; 0 where there is no wall, only the open side (`open`: its edge). */
function roomAhead(p: Point, way: Point, corners: readonly Point[], open: number): number {
  let near = Infinity, wall = -1;
  const from = within(p, corners);
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!, ex = b[0] - a[0], ey = b[1] - a[1], d = way[0] * ey - way[1] * ex;
    if (Math.abs(d) < 1e-9) return;
    const far = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / d, along = ((a[0] - p[0]) * way[1] - (a[1] - p[1]) * way[0]) / d;
    // Standing just outside the open side, you look in through it.
    if (i === open && !from) return;
    if (far > 0 && along >= 0 && along <= 1 && far < near) { near = far; wall = i; }
  });
  return wall < 0 || wall === open ? 0 : near;
}

/** Is this spot in the room itself, rather than looking in from outside it? */
export const sideOf = (room: { shape: RoomShape; ceilingMm: number }, at: Spot): Side =>
  at[2] > 0 && at[2] < room.ceilingMm && within([at[0], at[1]], floorOutline(room.shape)) ? 'inside' : 'outside';

interface RoomToStandIn { shape: RoomShape; ceilingMm: number; fixed: readonly FixedFeature[] }

/**
 * Standing in the room, looking the same way as `from`: as far back as the walls and tall things
 * allow, close to the middle, at eye height and nearly level.
 */
export function insideView(room: RoomToStandIn, products: readonly ShownProduct[], from: RevealView): RevealView {
  const flat: Point = [from.to[0] - from.at[0], from.to[1] - from.at[1]], len = Math.hypot(...flat);
  // Looking straight down says nothing about which way to face: wall a, then.
  const ahead: Point = len > 1 ? [flat[0] / len, flat[1] / len] : (([x, y]) => [-x, -y] as const)(walls(room.shape)[0]!.inward);
  const eye = Math.min(EYE_MM, room.ceilingMm * 0.65);
  const ws = walls(room.shape), floor = floorOutline(room.shape), centre = roomCentre(room.shape);
  const inTheWay = (from0: number, to0: number) => from0 < eye + 250 && to0 > eye - 250;
  const things: Point[][] = [
    ...products.filter((p) => inTheWay(p.fromFloorMm, p.fromFloorMm + p.heightMm)).map((p) => footprintCorners([p.xMm, p.yMm], p.turnDeg, p)),
    ...room.fixed.filter((f) => !f.hidden && ws[f.wall] && inTheWay(...fixedHeights(f, room.ceilingMm))).map((f) => {
      const w = ws[f.wall]!, l = f.fromCornerMm, r = l + f.widthMm;
      return [onWall(w, l, f.outMm), onWall(w, r, f.outMm), onWall(w, r, f.outMm + f.depthMm), onWall(w, l, f.outMm + f.depthMm)];
    }),
  ];
  const xs = floor.map((c) => c[0]), ys = floor.map((c) => c[1]);
  const spots: Point[] = [];
  for (let x = Math.min(...xs) + FROM_WALL_MM; x <= Math.max(...xs) - FROM_WALL_MM + 1; x += STEP_MM) {
    for (let y = Math.min(...ys) + FROM_WALL_MM; y <= Math.max(...ys) - FROM_WALL_MM + 1; y += STEP_MM) {
      const p: Point = [x, y];
      if (!within(p, floor) || toEdge(p, floor) < FROM_WALL_MM - 1) continue;
      if (things.some((t) => within(p, t) || toEdge(p, t) < FROM_THINGS_MM)) continue;
      spots.push(p);
    }
  }
  // ROOM-03.7: with a side left open, you can also stand a few steps out through it, as at home.
  const open = outline(room.shape).gapMm > 0.5 ? floor.length - 1 : -1;
  if (open >= 0) {
    const a = floor[open]!, b = floor[0]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), u: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], out: Point = [-u[1], u[0]];
    for (let t = FROM_WALL_MM; t <= long - FROM_WALL_MM; t += STEP_MM) for (let k = 0; k <= THROUGH_MM; k += STEP_MM) {
      const p: Point = [a[0] + u[0] * t + out[0] * k, a[1] + u[1] * t + out[1] * k];
      if (!things.some((q) => within(p, q) || toEdge(p, q) < FROM_THINGS_MM)) spots.push(p);
    }
  }
  if (!spots.length) spots.push(centre);
  /** The best spot for looking one way: far back, and near the middle from side to side. */
  const spotFor = (way: Point) => {
    let best = spots[0]!, score = -Infinity;
    for (const p of spots) {
      const s = -((p[0] - centre[0]) * way[0] + (p[1] - centre[1]) * way[1]) - 0.6 * Math.abs((p[0] - centre[0]) * way[1] - (p[1] - centre[1]) * way[0]);
      if (s > score) { score = s; best = p; }
    }
    return best;
  };
  let best = spotFor(ahead), way = ahead, score = -Infinity;
  for (const deg of TURNS) {
    const a = (deg * Math.PI) / 180, w: Point = [ahead[0] * Math.cos(a) - ahead[1] * Math.sin(a), ahead[0] * Math.sin(a) + ahead[1] * Math.cos(a)], p = spotFor(w);
    const inView = products.filter((t) => { const f = (t.xMm - p[0]) * w[0] + (t.yMm - p[1]) * w[1]; return f > 300 && Math.abs((t.xMm - p[0]) * w[1] - (t.yMm - p[1]) * w[0]) < f * 0.7; }).length;
    const s = Math.min(roomAhead(p, w, floor, open), ENOUGH_MM) - Math.abs(deg) * 8 + inView * 60;
    if (s > score) { score = s; best = p; way = w; }
  }
  return { at: [best[0], best[1], eye], to: [best[0] + way[0] * 1000, best[1] + way[1] * 1000, eye - 90], fov: INSIDE_FOV };
}

/** REND-04.12: how big and how fine the picture is, from the picture quality in settings. */
export const FINENESS = {
  draft: { longest: 900, samples: 20 },
  good: { longest: 1280, samples: 40 },
  best: { longest: 1920, samples: 64 },
} as const;
export function pictureSize(pane: { width: number; height: number }, longest: number): { width: number; height: number } {
  const k = longest / Math.max(1, pane.width, pane.height);
  return { width: Math.max(16, Math.round(pane.width * k)), height: Math.max(16, Math.round(pane.height * k)) };
}
