import type { AreaEdges } from './finishArea';
import { walls } from './geometry';
import { SNAP_MM, withItem } from './items';
import type { Opening, RoomFile } from './schema';

// OPEN-06: doors, windows and archways resized by dragging their sides in 3D. Along the wall is
// measured from its start corner (the left as seen from inside), heights up from the floor.

/** The smallest a dragged side makes one; smaller sizes can still be typed. */
export const OPENING_MIN_MM = 100;
/** This close to the wall's end, the floor, the ceiling or its neighbour, a dragged side goes right to it. */
const STICK_MM = 30;

/** Its rectangle on the wall. Doors and archways stand on the floor. */
export function openingBox(o: Opening) {
  return { fromCornerMm: o.fromCornerMm, fromFloorMm: o.kind === 'window' ? o.sillMm : 0, widthMm: o.widthMm, heightMm: o.heightMm };
}

/**
 * The room with those sides of one opening moved to a point on its wall. The opposite sides stay
 * put. It stops at the wall's ends, the ceiling, the floor and the next door or window along.
 */
export function resizeOpening<R extends Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings' | 'fixed' | 'sockets'>>(room: R, id: string, edges: AreaEdges, alongMm: number, heightMm: number): R {
  const own = room.openings.find((o) => o.id === id);
  const wall = own && walls(room.shape)[own.wall];
  if (!own || !wall) return room;
  const box = openingBox(own);
  let left = box.fromCornerMm, right = left + box.widthMm, bottom = box.fromFloorMm, top = bottom + box.heightMm;
  const others = room.openings.filter((o) => o.id !== id && o.wall === own.wall);
  const from = Math.max(0, ...others.map((o) => o.fromCornerMm + o.widthMm).filter((end) => end <= left + 0.5));
  const to = Math.min(wall.lengthMm, ...others.map((o) => o.fromCornerMm).filter((start) => start >= right - 0.5));
  const tidy = (v: number, lo: number, hi: number) => (v < lo + STICK_MM ? lo : v > hi - STICK_MM ? hi : Math.round(v / SNAP_MM) * SNAP_MM);
  if (edges.across === 'left') left = Math.min(tidy(alongMm, from, to), right - OPENING_MIN_MM);
  if (edges.across === 'right') right = Math.max(tidy(alongMm, from, to), left + OPENING_MIN_MM);
  if (edges.up === 'bottom' && own.kind === 'window') bottom = Math.min(tidy(heightMm, 0, room.ceilingMm), top - OPENING_MIN_MM);
  if (edges.up === 'top') top = Math.max(tidy(heightMm, 0, room.ceilingMm), bottom + OPENING_MIN_MM);
  return withItem(room, { kind: 'opening', id }, (o: Opening) => ({ ...o, fromCornerMm: Math.max(0, left), widthMm: right - left, heightMm: top - bottom, sillMm: o.kind === 'window' ? Math.max(0, bottom) : o.sillMm }));
}
