import { outline, walls, type Point } from './geometry';
import { WALL_LIMITS } from './rules';
import type { RoomShape } from './schema';

// ROOM-03.6: drag a wall in the add-a-room plan to slide it in or out of the room. The wall keeps
// its direction and every corner keeps its angle; the walls either side get longer or shorter.
// `distanceMm` is how far the wall moves into the room (negative: outwards). Plan coordinates as
// in geometry.ts (x right, y up, mm). Returns null when the move would leave a wall shorter than
// the minimum or longer than the maximum, or can't be done (an L-shaped room, or neighbouring
// walls running alongside it).

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const ok = (mm: number) => mm >= WALL_LIMITS.minMm && mm <= WALL_LIMITS.maxMm;
const tidy = (mm: number) => Math.round(mm * 10) / 10;

export function moveWall(shape: RoomShape, index: number, distanceMm: number): RoomShape | null {
  if (distanceMm === 0) return shape;
  if (shape.kind === 'rectangle') {
    // Walls A and C are the length; moving either changes the width (B and D the other way round).
    const across = index % 2 === 0 ? 'widthMm' : 'lengthMm';
    const next = tidy(shape[across] - distanceMm);
    return ok(next) ? { ...shape, [across]: next } : null;
  }
  if (shape.kind !== 'walls') return null;
  const ws = walls(shape);
  const wall = ws[index];
  if (!wall) return null;
  const n = wall.inward;
  const closedShape = outline(shape).gapMm <= 0.5;
  const count = ws.length;
  const prev = index > 0 ? ws[index - 1] : closedShape ? ws[count - 1] : undefined;
  const next = index < count - 1 ? ws[index + 1] : closedShape ? ws[0] : undefined;
  const lengths = shape.walls.map((w) => w.lengthMm);
  // The start corner slides along the wall before (that wall gets longer by t), the end corner
  // along the wall after (that wall gets shorter by t), each far enough to move this wall
  // `distanceMm` into the room. An end with no neighbour (the open end of an unfinished room)
  // moves straight in, keeping its own length.
  let own = wall.lengthMm;
  for (const [side, other] of [['start', prev], ['end', next]] as const) {
    if (!other) continue;
    const into = dot(other.along, n);
    if (Math.abs(into) < 0.05) return null;
    const t = distanceMm / into;
    lengths[other.index] = lengths[other.index]! + (side === 'start' ? t : -t);
    own += (side === 'start' ? -t : t) * dot(other.along, wall.along);
  }
  lengths[index] = own;
  if (!lengths.every(ok)) return null;
  return { ...shape, walls: shape.walls.map((w, i) => ({ ...w, lengthMm: tidy(lengths[i]!) })) };
}
