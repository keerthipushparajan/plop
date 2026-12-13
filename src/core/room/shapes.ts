import { outline, wallLetter, type Point } from './geometry';
import type { RoomShape } from './schema';

// Checks and fixes for L-shaped (ROOM-02) and wall-by-wall (ROOM-03) rooms.
// Plan coordinates as in geometry.ts: x right, y up, corners walked clockwise from top-left.

/** ROOM-03.3: gaps this small are offered a one-click close. */
export const CLOSE_GAP_MM = 20;
const SAME_MM = 0.5;

/**
 * ROOM-02.1: the walls of an L that must add up. E (the bottom) equals A + C and
 * F (the left side) equals B + D. Returns the wall indices that don't.
 */
export function lShapeMismatch(wallsMm: readonly number[]): number[] {
  const [a, b, c, d, e, f] = wallsMm as [number, number, number, number, number, number];
  const bad: number[] = [];
  if (Math.abs(a + c - e) > SAME_MM) bad.push(0, 2, 4);
  if (Math.abs(b + d - f) > SAME_MM) bad.push(1, 3, 5);
  return bad;
}

/** The default starting point for each shape, sized from a rectangle's length and width. */
export function startShape(kind: RoomShape['kind'], lengthMm: number, widthMm: number): RoomShape {
  if (kind === 'rectangle') return { kind, lengthMm, widthMm };
  if (kind === 'l-shape') {
    // A notch out of the top-right corner, about a third of each side.
    const a = Math.round((lengthMm * 0.6) / 10) * 10;
    const b = Math.round((widthMm * 0.4) / 10) * 10;
    return { kind, wallsMm: [a, b, lengthMm - a, widthMm - b, lengthMm, widthMm] };
  }
  return { kind: 'walls', drawn: false, walls: [lengthMm, widthMm, lengthMm, widthMm].map((l) => ({ lengthMm: l, cornerDeg: 90 })) };
}

/** Rectangles and L-shapes as the same list of measurements, for switching to wall by wall. */
export function asWallByWall(shape: RoomShape): RoomShape {
  if (shape.kind === 'walls') return shape;
  const { corners } = outline(shape);
  return { kind: 'walls', drawn: false, walls: corners.map((p, i) => {
    const q = corners[(i + 1) % corners.length]!;
    return { lengthMm: Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) * 10) / 10, cornerDeg: round(interiorAngle(corners, (i + 1) % corners.length)) };
  }) };
}

const round = (deg: number) => Math.round(deg * 100) / 100;

/** The inside angle at corner `k` of a clockwise outline (y up), in degrees. */
export function interiorAngle(corners: readonly Point[], k: number): number {
  const n = corners.length;
  const prev = corners[(k - 1 + n) % n]!;
  const here = corners[k]!;
  const next = corners[(k + 1) % n]!;
  const inHeading = Math.atan2(here[1] - prev[1], here[0] - prev[0]);
  const outHeading = Math.atan2(next[1] - here[1], next[0] - here[0]);
  // Turning right (clockwise) is negative with y up; the inside angle is 180 minus the right turn.
  let rightTurn = ((inHeading - outHeading) * 180) / Math.PI;
  while (rightTurn <= -180) rightTurn += 360;
  while (rightTurn > 180) rightTurn -= 360;
  return 180 - rightTurn;
}

/**
 * ROOM-03.3: closes a small gap by running the last wall straight to the first corner.
 * The last wall's length and the two corners at its ends change; every other wall stays.
 */
export function closeGap(shape: Extract<RoomShape, { kind: 'walls' }>): Extract<RoomShape, { kind: 'walls' }> {
  const { corners } = outline(shape);
  const n = shape.walls.length;
  const last = corners[n - 1]!;
  const first = corners[0]!;
  const walls = shape.walls.map((w) => ({ ...w }));
  walls[n - 1]!.lengthMm = Math.round(Math.hypot(first[0] - last[0], first[1] - last[1]) * 10) / 10;
  walls[n - 2]!.cornerDeg = round(interiorAngle(corners, n - 1));
  walls[n - 1]!.cornerDeg = round(interiorAngle(corners, 0));
  return { ...shape, walls };
}

/** ROOM-03.4: the first pair of walls that cross each other, or null. */
export function crossingWalls(shape: RoomShape): [number, number] | null {
  const { corners, end } = outline(shape);
  const segs = corners.map((p, i): [Point, Point] => [p, i === corners.length - 1 ? end : corners[i + 1]!]);
  const n = segs.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue; // these two meet at the first corner
      if (segmentsCross(segs[i]!, segs[j]!)) return [i, j];
    }
  }
  return null;
}

function segmentsCross([a, b]: [Point, Point], [c, d]: [Point, Point]): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export type ShapeProblem =
  | { kind: 'l-sides'; walls: number[] }
  | { kind: 'gap-small'; gapMm: number }
  | { kind: 'gap-big'; gapMm: number }
  | { kind: 'crossing'; walls: [number, number] };

/** Why a shape can't be made into a room yet, or null when it's fine. */
export function shapeProblem(shape: RoomShape): ShapeProblem | null {
  if (shape.kind === 'l-shape') {
    const bad = lShapeMismatch(shape.wallsMm);
    return bad.length ? { kind: 'l-sides', walls: bad } : null;
  }
  if (shape.kind !== 'walls') return null;
  const { gapMm } = outline(shape);
  // ROOM-03.7: an open side is meant to be there, so its gap is no problem.
  if (gapMm > SAME_MM && !(shape.openSide && gapMm > CLOSE_GAP_MM)) return gapMm <= CLOSE_GAP_MM ? { kind: 'gap-small', gapMm } : { kind: 'gap-big', gapMm };
  const crossing = crossingWalls(shape);
  return crossing ? { kind: 'crossing', walls: crossing } : null;
}

export const letters = (walls: readonly number[]) => walls.map(wallLetter);
