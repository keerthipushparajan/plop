import { floorOutline, outline, type Point } from './geometry';
import { hangOnWall } from './mount';
import { footprintCorners, reach, type Footprint } from './products';
import type { PlacedProduct, RoomShape } from './schema';

// PLACE-02.7: walls are solid. A product dragged, nudged, typed or turned into a wall stops
// against it, at the nearest spot where its whole footprint is inside the room, so it slides
// along the wall and round corners. Plan coordinates (CLAUDE.md 9.3): x right, y up, mm.
//
// How the nearest spot is found: the middle of the product can go anywhere except closer to a
// wall than the product reaches, and except where a corner that juts into the room (an L-shape)
// would be inside it. The edge of that allowed region is made of straight lines, so the nearest
// allowed spot is on one of them, straight across from the wanted spot, or where two of them meet.

/** Touching a wall is fine; reaching past it by more than this is not. */
const TOUCH_MM = 0.5;
/** A round product is checked as a shape with this many sides. */
const ROUND_SIDES = 16;

/** A line on the plan: every point p with p · n = d (n is a unit vector). */
interface Line { n: Point; d: number }

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0];

/**
 * The room's floor, clockwise. An open side (ROOM-03.7) has no wall to stop at, so there the
 * floor carries on just far enough for a product's middle to reach the room's edge.
 */
function floorFor(shape: RoomShape, turnDeg: number, f: Footprint): Point[] {
  const corners = floorOutline(shape);
  if (shape.kind !== 'walls' || !shape.openSide || outline(shape).gapMm <= TOUCH_MM) return corners;
  const from = corners[corners.length - 1]!;
  const to = corners[0]!;
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  // Walking clockwise the room is on the right, so outside is on the left.
  const out: Point = [-(to[1] - from[1]) / len, (to[0] - from[0]) / len];
  const far = reach(turnDeg, f, out);
  return [...corners, [from[0] + out[0] * far, from[1] + out[1] * far], [to[0] + out[0] * far, to[1] + out[1] * far]];
}

/** The footprint's outline measured from its own middle, anticlockwise. */
function outlineOf(turnDeg: number, f: Footprint): Point[] {
  if (!f.round) return footprintCorners([0, 0], turnDeg, f);
  const c = Math.cos((turnDeg * Math.PI) / 180);
  const s = Math.sin((turnDeg * Math.PI) / 180);
  return Array.from({ length: ROUND_SIDES }, (_, i) => {
    const a = (i / ROUND_SIDES) * 2 * Math.PI;
    const u = (Math.cos(a) * f.widthMm) / 2;
    const v = (Math.sin(a) * f.depthMm) / 2;
    return [u * c - v * s, u * s + v * c];
  });
}

function isInside(p: Point, room: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = room.length - 1; i < room.length; j = i++) {
    const [xi, yi] = room[i]!;
    const [xj, yj] = room[j]!;
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Do the two stretches cross each other? */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Is a product with this (slightly shrunk) outline wholly inside the room with its middle at `at`? */
function fitsAt(at: Point, shrunk: readonly Point[], room: readonly Point[]): boolean {
  const pts = shrunk.map((v): Point => [at[0] + v[0], at[1] + v[1]]);
  if (!pts.every((p) => isInside(p, room))) return false;
  return !pts.some((p, i) => room.some((q, j) => crosses(p, pts[(i + 1) % pts.length]!, q, room[(j + 1) % room.length]!)));
}

/** The straight lines the product's middle can't go past. */
function limits(room: readonly Point[], body: readonly Point[], turnDeg: number, f: Footprint): Line[] {
  const lines: Line[] = [];
  const edges = room.map((a, i) => {
    const b = room[(i + 1) % room.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return { a, len, along: (len > 0 ? [(b[0] - a[0]) / len, (b[1] - a[1]) / len] : [0, 0]) as Point };
  }).filter((e) => e.len > TOUCH_MM);
  edges.forEach((e, i) => {
    const inward: Point = [e.along[1], -e.along[0]];
    lines.push({ n: inward, d: dot(e.a, inward) + reach(turnDeg, f, [-inward[0], -inward[1]]) });
    // Walking clockwise, a left turn is a corner that juts into the room.
    const before = edges[(i + edges.length - 1) % edges.length]!;
    if (cross(before.along, e.along) <= 1e-9) return;
    body.forEach((v, k) => {
      const w = body[(k + 1) % body.length]!;
      const len = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1;
      const out: Point = [(w[1] - v[1]) / len, -(w[0] - v[0]) / len];
      lines.push({ n: out, d: dot(e.a, out) - dot(v, out) });
    });
  });
  return lines;
}

const tenth = (p: Point): Point => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

/**
 * The spot nearest to `wanted` (a product's middle) where the whole product is inside the room.
 * A product too big for the room, as it is turned, only keeps its middle inside; the fit check
 * (FIT-04) then says what's wrong.
 */
export function keepInside(shape: RoomShape, wanted: Point, turnDeg: number, f: Footprint): Point {
  const room = floorFor(shape, turnDeg, f);
  const body = outlineOf(turnDeg, f);
  const shrunk = body.map((v): Point => { const len = Math.hypot(v[0], v[1]) || 1; const k = Math.max(0.5, 1 - (2 * TOUCH_MM) / len); return [v[0] * k, v[1] * k]; });
  if (fitsAt(wanted, shrunk, room)) return wanted;
  const lines = limits(room, body, turnDeg, f);
  const spots: Point[] = lines.map((l) => { const k = l.d - dot(wanted, l.n); return [wanted[0] + l.n[0] * k, wanted[1] + l.n[1] * k]; });
  lines.forEach((a, i) => {
    for (const b of lines.slice(i + 1)) {
      const det = cross(a.n, b.n);
      if (Math.abs(det) > 1e-6) spots.push([(a.d * b.n[1] - b.d * a.n[1]) / det, (a.n[0] * b.d - b.n[0] * a.d) / det]);
    }
  });
  const far = (p: Point) => (p[0] - wanted[0]) ** 2 + (p[1] - wanted[1]) ** 2;
  const best = spots.sort((p, q) => far(p) - far(q)).find((p) => fitsAt(p, shrunk, room));
  if (best) return tenth(best);
  const dotSized: Footprint = { widthMm: 10, depthMm: 10, round: false };
  return f.widthMm > 10 || f.depthMm > 10 ? keepInside(shape, wanted, 0, dotSized) : wanted;
}

/** A placed product put where it can really be: flush on its wall, or wholly inside the walls. */
export function settle(shape: RoomShape, p: PlacedProduct, f: Footprint): PlacedProduct {
  if (p.mount === 'wall') {
    const hung = hangOnWall(shape, [p.xMm, p.yMm], f);
    return hung ? { ...p, xMm: hung.at[0], yMm: hung.at[1], turnDeg: hung.turnDeg } : p;
  }
  const at = keepInside(shape, [p.xMm, p.yMm], p.turnDeg, f);
  return at[0] === p.xMm && at[1] === p.yMm ? p : { ...p, xMm: at[0], yMm: at[1] };
}

/** The four diagonal ways a copy can step off the original, the usual one first (PLACE-06.1). */
const COPY_STEPS: readonly Point[] = [[1, -1], [-1, -1], [1, 1], [-1, 1]];

/** PLACE-06.1 / PLACE-02.7: where a copy goes: a step away, on the side where the walls leave room for it. */
export function copySpot(shape: RoomShape, p: PlacedProduct, f: Footprint, stepMm = 100): PlacedProduct {
  const spots = COPY_STEPS.map(([x, y]) => settle(shape, { ...p, xMm: p.xMm + x * stepMm, yMm: p.yMm + y * stepMm }, f));
  const moved = (s: PlacedProduct) => Math.hypot(s.xMm - p.xMm, s.yMm - p.yMm);
  return spots.find((s) => moved(s) >= stepMm * 0.9) ?? spots.sort((a, b) => moved(b) - moved(a))[0]!;
}
