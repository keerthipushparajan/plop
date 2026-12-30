import { dragColumn, placeColumn } from './freeFixed';
import { onWall, walls, type Point, type Wall } from './geometry';
import type { FixedFeature, Opening, RoomFile, RoomShape, Socket } from './schema';

// Doors and windows (OPEN), fixed features (FIX) and sockets and lights (SOCK): their
// starting sizes, the rules they follow, and the maths for dragging them (ROOM-08).
// Positions on a wall are measured from the wall's start corner, which is the left-hand
// corner when you stand inside the room facing that wall.

export type ItemKind = 'opening' | 'fixed' | 'socket';
export type ItemRef = { kind: ItemKind; id: string };

/** ROOM-08.4: dragged positions snap to 10 mm. */
export const SNAP_MM = 10;
export const snap = (mm: number) => Math.round(mm / SNAP_MM) * SNAP_MM;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const FIXED_DEFAULTS: Record<FixedFeature['kind'], { widthMm: number; depthMm: number; heightMm: number; fromFloorMm: number }> = {
  radiator: { widthMm: 1000, depthMm: 100, heightMm: 600, fromFloorMm: 150 },
  column: { widthMm: 400, depthMm: 400, heightMm: 0, fromFloorMm: 0 },
  beam: { widthMm: 3000, depthMm: 300, heightMm: 300, fromFloorMm: 0 },
  chimney: { widthMm: 1400, depthMm: 400, heightMm: 0, fromFloorMm: 0 },
  cupboard: { widthMm: 1800, depthMm: 600, heightMm: 2400, fromFloorMm: 0 },
  other: { widthMm: 900, depthMm: 250, heightMm: 300, fromFloorMm: 2100 },
};

/**
 * A new item starts at `wanted` along its wall, unless something is already there: then it
 * moves along in 100 mm steps to the first free spot, so new things never hide each other.
 * Spans are [from, to] along the wall; `gapMm` keeps small things (sockets) apart too.
 */
export function freeSpot(wanted: number, widthMm: number, wallLengthMm: number, taken: [number, number][], gapMm = 0): number {
  const room = Math.max(0, wallLengthMm - widthMm);
  const clear = (at: number) => taken.every(([a, b]) => at + widthMm + gapMm <= a || at >= b + gapMm);
  for (let step = 0; step * 100 <= wallLengthMm * 2; step += 1) {
    const at = (Math.min(wanted, room) + step * 100) % (room + 100);
    if (at <= room && clear(at)) return snap(at);
  }
  return snap(Math.min(wanted, room));
}

type Others = Partial<Pick<RoomFile, 'openings' | 'fixed' | 'sockets'>>;
const spans = (list: { wall: number; fromCornerMm: number; widthMm: number; outMm?: number }[], wall: number): [number, number][] =>
  list.filter((i) => i.wall === wall && !i.outMm).map((i) => [i.fromCornerMm, i.fromCornerMm + i.widthMm]);

/**
 * A sensible first door, window or archway on a sensible wall, clear of the ones already there.
 * ROOM-08.7: `on` is a wall clicked beforehand; the new thing starts there.
 */
export function newOpening(id: string, kind: Opening['kind'], shape: RoomShape, others: Others = {}, on?: number): Opening {
  const ws = walls(shape);
  const taken = (wall: number) => spans(others.openings ?? [], wall);
  if (kind === 'window') {
    const wall = ws[on ?? 0] ?? ws[0]!;
    const widthMm = Math.min(1500, Math.max(300, wall.lengthMm - 200));
    const fromCornerMm = freeSpot(snap(Math.max(0, (wall.lengthMm - widthMm) / 2)), widthMm, wall.lengthMm, taken(wall.index));
    return { id, kind, wall: wall.index, fromCornerMm, widthMm, heightMm: 1200, sillMm: 900, hinge: 'left', swing: 'in', glass: false, hidden: false, locked: false };
  }
  const wall = Math.min(on ?? 2, ws.length - 1);
  const widthMm = kind === 'door' ? 900 : 1000;
  const fromCornerMm = freeSpot(300, widthMm, ws[wall]!.lengthMm, taken(wall));
  return { id, kind, wall, fromCornerMm, widthMm, heightMm: 2100, sillMm: 0, hinge: 'left', swing: 'in', glass: false, hidden: false, locked: false };
}

export function newFixed(id: string, kind: FixedFeature['kind'], shape: RoomShape, others: Others = {}, on?: number): FixedFeature {
  const wall = Math.min(on ?? 1, walls(shape).length - 1);
  const size = FIXED_DEFAULTS[kind];
  const fromCornerMm = freeSpot(0, size.widthMm, walls(shape)[wall]!.lengthMm, spans(others.fixed ?? [], wall));
  return { id, kind, name: '', wall, fromCornerMm, outMm: 0, ...size, hidden: false, locked: false };
}

/** ROOM-08.7: how high a light point starts when a wall was picked for it. */
const WALL_LIGHT_MM = 1800;

/** Kitchens put new sockets at worktop height (ROOM-00.3); switches sit at hand height. */
export function newSocket(id: string, kind: Socket['kind'], room: Pick<RoomFile, 'shape' | 'type'> & Others, on?: number): Socket {
  if (kind === 'light' && on === undefined) {
    const { centre } = ceilingCentre(room.shape);
    // A second light starts 600 mm along from the first, and so on, so none hides another.
    const lights = (room.sockets ?? []).filter((s) => s.place.on === 'ceiling').length;
    const [x, y] = placeOnCeilingAlongA(room.shape, centre[0] + lights * 600, centre[1]);
    return { id, kind, count: 1, place: { on: 'ceiling', alongMm: x, outMm: y }, hidden: false, locked: false };
  }
  const last = walls(room.shape).length - 1;
  const wall = Math.min(on ?? last, last);
  const fromFloorMm = kind === 'light' ? WALL_LIGHT_MM : kind === 'switch' ? 1200 : room.type === 'kitchen' ? 1100 : 300;
  const taken = (room.sockets ?? []).flatMap((s): [number, number][] => (s.place.on === 'wall' && s.place.wall === wall ? [[s.place.fromCornerMm, s.place.fromCornerMm]] : []));
  const fromCornerMm = freeSpot(400, 0, walls(room.shape)[wall]!.lengthMm, taken, 250);
  return { id, kind, count: kind === 'power' ? 2 : 1, place: { on: 'wall', wall, fromCornerMm, fromFloorMm }, hidden: false, locked: false };
}

function placeOnCeilingAlongA(shape: RoomShape, along: number, out: number): Point {
  const p = placeOnCeiling(shape, ceilingPoint(shape, along, out));
  return [p.alongMm, p.outMm];
}

/** The middle of the room, measured along wall A and out from it (SOCK-01 ceiling places). */
export function ceilingCentre(shape: RoomShape): { centre: Point } {
  const a = walls(shape)[0]!;
  const ws = walls(shape);
  const pts = ws.map((w) => toWallA(a, w.start));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { centre: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] };
}

/** A plan point as (along wall A, out from wall A). */
export function toWallA(a: Wall, p: Point): Point {
  const d: Point = [p[0] - a.start[0], p[1] - a.start[1]];
  return [d[0] * a.along[0] + d[1] * a.along[1], d[0] * a.inward[0] + d[1] * a.inward[1]];
}

/** Where a ceiling item sits on the plan. */
export function ceilingPoint(shape: RoomShape, alongMm: number, outMm: number): Point {
  return onWall(walls(shape)[0]!, alongMm, outMm);
}

/** The nearest wall to a plan point, and how far along it the point is. */
export function nearestWall(shape: RoomShape, p: Point): { wall: number; alongMm: number } {
  let best = { wall: 0, alongMm: 0, distance: Infinity };
  for (const w of walls(shape)) {
    const d: Point = [p[0] - w.start[0], p[1] - w.start[1]];
    const t = clamp(d[0] * w.along[0] + d[1] * w.along[1], 0, w.lengthMm);
    const q = onWall(w, t);
    const distance = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (distance < best.distance) best = { wall: w.index, alongMm: t, distance };
  }
  return { wall: best.wall, alongMm: best.alongMm };
}

/**
 * ROOM-08.1 / 08.4: an item of `widthMm` dragged so its middle is at `centreMm` along a wall
 * stays fully on that wall, snapped to 10 mm.
 */
export function placeOnWall(wallLengthMm: number, widthMm: number, centreMm: number): number {
  return clamp(snap(centreMm - widthMm / 2), 0, Math.max(0, Math.floor((wallLengthMm - widthMm) / SNAP_MM) * SNAP_MM));
}

/** ROOM-08.3: ceiling items stay inside the room's outline box. */
export function placeOnCeiling(shape: RoomShape, p: Point): { alongMm: number; outMm: number } {
  const a = walls(shape)[0]!;
  const pts = walls(shape).map((w) => toWallA(a, w.start));
  const [x, y] = toWallA(a, p);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  return { alongMm: snap(clamp(x, Math.min(...xs), Math.max(...xs))), outMm: snap(clamp(y, Math.min(...ys), Math.max(...ys))) };
}

/** OPEN-04.1: why an opening doesn't fit, in plain words; null when it's fine. */
export function openingProblem(room: Pick<RoomFile, 'shape' | 'ceilingMm' | 'openings'>, opening: Opening): string | null {
  const wall = walls(room.shape)[opening.wall];
  if (!wall) return 'pick a wall for this.';
  if (opening.fromCornerMm + opening.widthMm > wall.lengthMm + 0.5) return 'it runs past the end of its wall. make it narrower or move it closer to the corner.';
  const top = (opening.kind === 'window' ? opening.sillMm : 0) + opening.heightMm;
  if (top > room.ceilingMm + 0.5) return 'it is taller than the ceiling.';
  const clash = room.openings.find((o) => o.id !== opening.id && o.wall === opening.wall && o.fromCornerMm < opening.fromCornerMm + opening.widthMm && opening.fromCornerMm < o.fromCornerMm + o.widthMm);
  if (clash) return `it overlaps the ${clash.kind === 'archway' ? 'archway' : clash.kind} on the same wall.`;
  return null;
}

/** OPEN-04.2: when walls change, items whose wall no longer exists move to the last wall. */
export function keepOnWalls<T extends { wall: number }>(items: T[], wallCount: number): T[] {
  return items.map((i) => (i.wall < wallCount ? i : { ...i, wall: wallCount - 1 }));
}

/** Heights of a fixed feature from the floor, bottom and top (FIX-01). */
export function fixedHeights(f: FixedFeature, ceilingMm: number): [number, number] {
  if (f.kind === 'beam') return [ceilingMm - f.heightMm, ceilingMm];
  if (f.kind === 'column' || f.kind === 'chimney') return [0, ceilingMm];
  return [f.fromFloorMm, f.fromFloorMm + f.heightMm];
}

/** FIX-01.3: the middle of a fixed feature on the plan. */
export function fixedCentre(shape: RoomShape, f: Pick<FixedFeature, 'wall' | 'fromCornerMm' | 'widthMm' | 'depthMm' | 'outMm'>): Point | null {
  const w = walls(shape)[f.wall];
  return w ? onWall(w, f.fromCornerMm + f.widthMm / 2, f.outMm + f.depthMm / 2) : null;
}

/** How far the room reaches into the room from a wall, in a straight line from it. */
export const reachFrom = (shape: RoomShape, w: Wall): number =>
  Math.max(0, ...walls(shape).flatMap((x) => [x.start, x.end]).map((p) => (p[0] - w.start[0]) * w.inward[0] + (p[1] - w.start[1]) * w.inward[1]));

/**
 * FIX-01.3: a beam hangs anywhere on the ceiling, keeping the direction it runs in. Its place is
 * saved from the wall it runs along: how far along, and how far out (`outMm`). When the wanted
 * middle is beyond that wall's reach (the short leg of an L), a wall running the same way that
 * does reach it takes over.
 */
export function placeBeam(shape: RoomShape, f: FixedFeature, centre: Point): FixedFeature {
  const ws = walls(shape);
  const own = ws[f.wall];
  if (!own) return f;
  const parallel = ws.filter((w) => w !== own && Math.abs(w.along[0] * own.inward[0] + w.along[1] * own.inward[1]) < 1e-6);
  let best: { f: FixedFeature; off: number } | null = null;
  for (const w of [own, ...parallel]) {
    const d: Point = [centre[0] - w.start[0], centre[1] - w.start[1]];
    const width = Math.min(f.widthMm, w.lengthMm);
    const fromCornerMm = placeOnWall(w.lengthMm, width, d[0] * w.along[0] + d[1] * w.along[1]);
    const outMm = placeOnWall(reachFrom(shape, w), f.depthMm, d[0] * w.inward[0] + d[1] * w.inward[1]);
    const placed = { ...f, wall: w.index, fromCornerMm, outMm };
    const at = onWall(w, fromCornerMm + width / 2, outMm + f.depthMm / 2);
    const off = Math.hypot(at[0] - centre[0], at[1] - centre[1]);
    // The wall it already runs along keeps it unless another is clearly nearer to what's wanted.
    if (!best || off < best.off - SNAP_MM * 2) best = { f: placed, off };
  }
  return best!.f;
}

type ItemRoom = Pick<RoomFile, 'shape' | 'openings' | 'fixed' | 'sockets'>;

/** The item an ItemRef points at, or null when it has gone. */
export function findItem(room: ItemRoom, ref: ItemRef): Opening | FixedFeature | Socket | null {
  const list: { id: string }[] = ref.kind === 'opening' ? room.openings : ref.kind === 'fixed' ? room.fixed : room.sockets;
  return (list.find((i) => i.id === ref.id) as Opening | FixedFeature | Socket | undefined) ?? null;
}

/** Replaces one item, keeping everything else exactly as it was. */
export function withItem<R extends ItemRoom>(room: R, ref: ItemRef, change: (item: never) => unknown): R {
  const swap = <T extends { id: string }>(list: T[]) => list.map((i) => (i.id === ref.id ? (change(i as never) as T) : i));
  if (ref.kind === 'opening') return { ...room, openings: swap(room.openings) };
  if (ref.kind === 'fixed') return { ...room, fixed: swap(room.fixed) };
  return { ...room, sockets: swap(room.sockets) };
}

/**
 * ROOM-08.1 / 08.3 / 08.4: the room with one item dragged so its middle is under the pointer
 * at plan point `p`. Wall items slide along the nearest wall (and can hop to another wall);
 * ceiling items and beams move anywhere inside the room's outline box, columns anywhere on the
 * floor (FIX-01.4). Heights never change in 2D.
 */
export function dragItemTo<R extends ItemRoom>(room: R, ref: ItemRef, p: Point): R {
  const ws = walls(room.shape);
  const near = nearestWall(room.shape, p);
  const wallLength = ws[near.wall]!.lengthMm;
  if (ref.kind === 'socket') {
    return withItem(room, ref, (s: Socket) => (s.place.on === 'ceiling'
      ? { ...s, place: { on: 'ceiling', ...placeOnCeiling(room.shape, p) } }
      : { ...s, place: { ...s.place, wall: near.wall, fromCornerMm: placeOnWall(wallLength, 0, near.alongMm) } }));
  }
  return withItem(room, ref, (i: Opening | FixedFeature) => {
    if (i.kind === 'beam') return placeBeam(room.shape, i as FixedFeature, p);
    if (i.kind === 'column') return dragColumn(room.shape, i as FixedFeature, p);
    return { ...i, wall: near.wall, fromCornerMm: placeOnWall(wallLength, Math.min(i.widthMm, wallLength), near.alongMm) };
  });
}

/**
 * ROOM-08.7: an item moved to a wall that was clicked (or picked in the form). It keeps its
 * distance from the corner and its height, never running past the new wall's end. A beam or column
 * out in the room stays where it is and turns to line up with that wall. Ceiling items stay on the ceiling.
 */
export function moveToWall<R extends ItemRoom>(room: R, ref: ItemRef, wall: number): R {
  const w = walls(room.shape)[wall];
  if (!w) return room;
  const along = (fromCornerMm: number, widthMm: number) => Math.min(fromCornerMm, Math.max(0, Math.floor((w.lengthMm - widthMm) / SNAP_MM) * SNAP_MM));
  if (ref.kind === 'socket') {
    return withItem(room, ref, (s: Socket) => (s.place.on === 'wall' ? { ...s, place: { ...s.place, wall, fromCornerMm: along(s.place.fromCornerMm, 0) } } : s));
  }
  return withItem(room, ref, (i: Opening | FixedFeature) => {
    if (i.wall === wall) return i;
    const centre = 'outMm' in i && i.outMm > 0 ? fixedCentre(room.shape, i) : null;
    if (centre) return (i.kind === 'column' ? placeColumn : placeBeam)(room.shape, { ...(i as FixedFeature), wall }, centre);
    return { ...i, wall, fromCornerMm: along(i.fromCornerMm, i.widthMm) };
  });
}

/** Whether an item may be dragged right now (FIX-01.2: locked things stay put). */
export function isLocked(room: ItemRoom, ref: ItemRef): boolean {
  return findItem(room, ref)?.locked ?? false;
}

/**
 * ROOM-08.2: an item dragged on its own wall in 3D, with the pointer at `alongMm` from the
 * wall's start corner and `heightMm` from the floor. The item's middle follows the pointer.
 * Windows change their sill height, sockets their height, wall-hung features their height
 * from the floor; doors and archways stay on the floor; full-height features keep theirs.
 */
export function dragOnWallTo<R extends ItemRoom & Pick<RoomFile, 'ceilingMm'>>(room: R, ref: ItemRef, alongMm: number, heightMm: number): R {
  const ws = walls(room.shape);
  const ceiling = room.ceilingMm;
  if (ref.kind === 'socket') {
    return withItem(room, ref, (s: Socket) => {
      if (s.place.on !== 'wall') return s;
      const len = ws[s.place.wall]?.lengthMm ?? 0;
      return { ...s, place: { ...s.place, fromCornerMm: placeOnWall(len, 0, alongMm), fromFloorMm: snap(clamp(heightMm, 0, ceiling)) } };
    });
  }
  if (ref.kind === 'opening') {
    return withItem(room, ref, (o: Opening) => {
      const len = ws[o.wall]?.lengthMm ?? 0;
      const fromCornerMm = placeOnWall(len, Math.min(o.widthMm, len), alongMm);
      const sillMm = o.kind === 'window' ? snap(clamp(heightMm - o.heightMm / 2, 0, Math.max(0, ceiling - o.heightMm))) : o.sillMm;
      return { ...o, fromCornerMm, sillMm };
    });
  }
  return withItem(room, ref, (f: FixedFeature) => {
    const len = ws[f.wall]?.lengthMm ?? 0;
    const fromCornerMm = placeOnWall(len, Math.min(f.widthMm, len), alongMm);
    const hangs = f.kind === 'radiator' || f.kind === 'cupboard' || f.kind === 'other';
    const fromFloorMm = hangs ? snap(clamp(heightMm - f.heightMm / 2, 0, Math.max(0, ceiling - f.heightMm))) : f.fromFloorMm;
    return { ...f, fromCornerMm, fromFloorMm };
  });
}

/** The wall an item sits on, or null for ceiling items, beams and columns (which can be anywhere). VIEW-02.2 turns the 3D view to face it. */
export function itemWall(room: ItemRoom, ref: ItemRef): number | null {
  const item = findItem(room, ref);
  if (!item) return null;
  if ('place' in item) return item.place.on === 'wall' ? item.place.wall : null;
  return item.kind === 'beam' || item.kind === 'column' ? null : item.wall;
}
