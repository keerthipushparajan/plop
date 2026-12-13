import type { RoomShape } from './schema';

// Room outline maths. Plan coordinates (CLAUDE.md 9.3): x to the right and y up the screen,
// in millimetres. The outline starts at the top-left corner and walks clockwise as seen on
// the plan, so wall A is the top wall. "Clockwise on screen" with y pointing up means each
// turn is to the right, which is a negative (clockwise) rotation in maths terms.

export type Point = readonly [number, number];

export interface Wall {
  index: number;
  start: Point;
  end: Point;
  lengthMm: number;
  /** Unit vector from start to end. */
  along: Point;
  /** Unit vector pointing into the room. */
  inward: Point;
}

export interface Outline {
  corners: Point[];
  /** For wall-by-wall rooms: how far the last wall ends from the first corner (ROOM-03.3). */
  gapMm: number;
  /** Where the last wall really ends (equals corners[0] when the shape closes). */
  end: Point;
}

const DEG = Math.PI / 180;

export function outline(shape: RoomShape): Outline {
  if (shape.kind === 'rectangle') {
    const { lengthMm: l, widthMm: w } = shape;
    return closed([[0, 0], [l, 0], [l, -w], [0, -w]]);
  }
  if (shape.kind === 'l-shape') {
    // Walls A..F; only A..D are needed to draw it. E and F are checked by lShapeMismatch.
    const [a, b, c, d] = shape.wallsMm as [number, number, number, number, number, number];
    return closed([[0, 0], [a, 0], [a, -b], [a + c, -b], [a + c, -(b + d)], [0, -(b + d)]]);
  }
  // Walk: start heading right (+x); after each wall turn right by (180 - corner angle).
  const corners: Point[] = [[0, 0]];
  let x = 0;
  let y = 0;
  let heading = 0;
  shape.walls.forEach((w, i) => {
    x += w.lengthMm * Math.cos(heading * DEG);
    y += w.lengthMm * Math.sin(heading * DEG);
    if (i < shape.walls.length - 1) corners.push([x, y]);
    heading -= 180 - w.cornerDeg;
  });
  return { corners, gapMm: Math.hypot(x, y), end: [x, y] };
}

/**
 * ROOM-03.3: the floor's edge. While a wall-by-wall room doesn't close, the floor runs along
 * every wall and back across the gap (the dotted line), so it is never cut short.
 */
export function floorOutline(shape: RoomShape): Point[] {
  const { corners, end, gapMm } = outline(shape);
  return gapMm > 0.5 ? [...corners, end] : corners;
}

function closed(corners: Point[]): Outline {
  return { corners, gapMm: 0, end: corners[0]! };
}

export function walls(shape: RoomShape): Wall[] {
  const { corners, end } = outline(shape);
  return corners.map((start, index) => {
    const finish = index === corners.length - 1 ? end : corners[index + 1]!;
    const dx = finish[0] - start[0];
    const dy = finish[1] - start[1];
    const lengthMm = Math.hypot(dx, dy);
    const along: Point = lengthMm === 0 ? [1, 0] : [dx / lengthMm, dy / lengthMm];
    // Walking clockwise with y up, the room is on the right-hand side: (dy, -dx).
    return { index, start, end: finish, lengthMm, along, inward: [along[1], -along[0]] };
  });
}

/** A point on a wall: `t` mm from its start corner, `into` mm into the room. */
export function onWall(wall: Wall, t: number, into = 0): Point {
  return [wall.start[0] + wall.along[0] * t + wall.inward[0] * into, wall.start[1] + wall.along[1] * t + wall.inward[1] * into];
}

/** A, B, C… then AA, AB… for very many walls. */
export function wallLetter(index: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return index < 26 ? letters[index]! : letters[Math.floor(index / 26) - 1]! + letters[index % 26]!;
}

/** Floor area in square millimetres (shoelace formula). */
export function areaMm2(shape: RoomShape): number {
  const corners = floorOutline(shape);
  let sum = 0;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  });
  return Math.abs(sum) / 2;
}

export function bounds(points: readonly Point[]): { minX: number; minY: number; maxX: number; maxY: number } {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}
