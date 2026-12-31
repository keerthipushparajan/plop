import { onWall, outline, walls, type Point } from '../room/geometry';
import type { RoomFile } from '../room/schema';
import type { Place } from './match';

// PHOTO-01.5: the spots plop. can ask for on a photo, once it knows which wall is straight ahead.
// Their real places come from the room's measurements. A spot's id never depends on the wall
// that is faced, so marks stay right when that is changed.

export type RoomForPhotos = Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>;

export type SpotName =
  | { what: 'corner'; side: 'left' | 'right'; up: 'floor' | 'ceiling' }
  | { what: 'nearEnd'; side: 'left' | 'right'; up: 'floor' }
  | { what: 'opening'; openingId: string; edge: 'near' | 'far' | 'left' | 'right'; up: 'top' | 'bottom' };
export interface Spot { id: string; name: SpotName }

/** plop. stops asking once this many are marked: more hardly helps. */
export const ENOUGH_MARKS = 6;

/** Where a spot really is, or null when the room no longer has it. */
export function placeOf(room: RoomForPhotos, id: string): Place | null {
  const [kind, which, a, b] = id.split(':');
  if (kind === 'corner') {
    const { corners, end } = outline(room.shape), p = which === 'end' ? end : corners[Number(which)];
    return p ? [p[0], p[1], a === 'ceiling' ? room.ceilingMm : 0] : null;
  }
  const o = room.openings.find((x) => x.id === which), w = o && walls(room.shape)[o.wall];
  if (kind !== 'opening' || !o || !w) return null;
  const [x, y] = onWall(w, a === 'start' ? o.fromCornerMm : o.fromCornerMm + o.widthMm), sill = o.kind === 'window' ? o.sillMm : 0;
  return [x, y, b === 'top' ? sill + o.heightMm : sill];
}

/** The wall to the left and to the right of one, as seen from inside facing it; null at an open side. */
export function besides(shape: RoomForPhotos['shape'], wall: number): { left: number | null; right: number | null } {
  const { corners, gapMm } = outline(shape), n = corners.length, open = gapMm > 0.5;
  return { left: wall > 0 ? wall - 1 : open ? null : n - 1, right: wall < n - 1 ? wall + 1 : open ? null : 0 };
}

/** The spots to ask for, the most useful first. */
export function spotsFor(room: RoomForPhotos, facing: number): Spot[] {
  const { corners, gapMm } = outline(room.shape), n = corners.length;
  if (facing < 0 || facing >= n) return [];
  const endOf = (w: number) => (w < n - 1 ? String(w + 1) : gapMm > 0.5 ? 'end' : '0');
  const { left, right } = besides(room.shape, facing);
  const corner = (c: string, side: 'left' | 'right', up: 'floor' | 'ceiling'): Spot => ({ id: `corner:${c}:${up}`, name: { what: 'corner', side, up } });
  const spots: Spot[] = [corner(String(facing), 'left', 'floor'), corner(endOf(facing), 'right', 'floor'), corner(String(facing), 'left', 'ceiling'), corner(endOf(facing), 'right', 'ceiling')];
  const openings = (w: number | null) => room.openings.filter((o) => o.wall === w && !o.hidden);
  const edge = (openingId: string, side: 'start' | 'end', name: 'near' | 'far' | 'left' | 'right', up: 'top' | 'bottom'): Spot => ({ id: `opening:${openingId}:${side}:${up}`, name: { what: 'opening', openingId, edge: name, up } });
  // Along the left wall you come nearer towards its start; along the right wall, towards its end.
  const sides = [...openings(left).map((o) => [o.id, 'start', 'end'] as const), ...openings(right).map((o) => [o.id, 'end', 'start'] as const)];
  // One door or window early on, so that a height typed wrong shows up however few spots are marked.
  if (sides[0]) spots.push(edge(sides[0][0], sides[0][1], 'near', 'top'));
  if (left !== null) spots.push({ id: `corner:${left}:floor`, name: { what: 'nearEnd', side: 'left', up: 'floor' } });
  if (right !== null) spots.push({ id: `corner:${endOf(right)}:floor`, name: { what: 'nearEnd', side: 'right', up: 'floor' } });
  for (const [id, near] of sides) spots.push(edge(id, near, 'near', 'bottom'), edge(id, near, 'near', 'top'));
  for (const o of openings(facing)) spots.push(edge(o.id, 'start', 'left', 'bottom'), edge(o.id, 'end', 'right', 'top'), edge(o.id, 'end', 'right', 'bottom'), edge(o.id, 'start', 'left', 'top'));
  for (const [id, , far] of sides) spots.push(edge(id, far, 'far', 'bottom'), edge(id, far, 'far', 'top'));
  const seen = new Set<string>();
  return spots.filter((s) => !seen.has(s.id) && !!seen.add(s.id));
}

/** The room's edges as lines, to lay over a photo or draw in the little picture that shows a spot. */
export function roomLines(room: RoomForPhotos): [Place, Place][] {
  const at = (p: Point, z: number): Place => [p[0], p[1], z], h = room.ceilingMm, lines: [Place, Place][] = [];
  const { end, gapMm } = outline(room.shape), ws = walls(room.shape);
  for (const w of ws) lines.push([at(w.start, 0), at(w.end, 0)], [at(w.start, h), at(w.end, h)], [at(w.start, 0), at(w.start, h)]);
  if (gapMm > 0.5) lines.push([at(end, 0), at(end, h)]);
  for (const o of room.openings) {
    const w = ws[o.wall];
    if (!w || o.hidden) continue;
    const a = onWall(w, o.fromCornerMm), b = onWall(w, o.fromCornerMm + o.widthMm), z0 = o.kind === 'window' ? o.sillMm : 0, z1 = z0 + o.heightMm;
    lines.push([at(a, z0), at(a, z1)], [at(b, z0), at(b, z1)], [at(a, z1), at(b, z1)]);
    if (z0 > 0) lines.push([at(a, z0), at(b, z0)]);
  }
  return lines;
}
