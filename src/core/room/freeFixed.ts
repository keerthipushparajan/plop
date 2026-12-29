import { floorOutline, onWall, walls, type Point, type Wall } from './geometry';
import { keepInside } from './keepInside';
import type { FixedFeature, RoomShape } from './schema';

// FIX-01.4 and FIX-01.5: fixed features out in the room. Like a beam, a column's place is saved
// from one wall: how far along it, and how far out from it (`outMm`). Its sides stay in line with
// that wall. Plan coordinates (CLAUDE.md 9.3): x right, y up, mm.

/** Dragged positions snap to 10 mm, as everywhere (ROOM-08.4). */
const SNAP_MM = 10;
/** A column dragged this close to a wall goes flush against it, so it is easy to put back. */
const WALL_PULL_MM = 100;
/** Two places closer than this are the same place. */
const SAME_MM = 1;

const snap = (mm: number) => Math.round(mm / SNAP_MM) * SNAP_MM;
const tenth = (mm: number) => Math.round(mm * 10) / 10;
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const from = (w: Wall, p: Point): Point => [p[0] - w.start[0], p[1] - w.start[1]];
const middleOf = (w: Wall, f: FixedFeature): Point => onWall(w, f.fromCornerMm + f.widthMm / 2, f.outMm + f.depthMm / 2);

/** The column measured from wall `w` with its middle as near `centre` as walls allow, and how far off that is. */
function against(shape: RoomShape, w: Wall, f: FixedFeature, centre: Point): { f: FixedFeature; off: number } {
  const turnDeg = (Math.atan2(w.along[1], w.along[0]) * 180) / Math.PI;
  const at = from(w, keepInside(shape, centre, turnDeg, { widthMm: f.widthMm, depthMm: f.depthMm, round: false }));
  const along = tenth(dot(at, w.along) - f.widthMm / 2);
  const placed = {
    ...f,
    wall: w.index,
    fromCornerMm: Math.min(Math.max(0, along), Math.max(0, tenth(w.lengthMm - f.widthMm))),
    outMm: Math.max(0, tenth(dot(at, w.inward) - f.depthMm / 2)),
  };
  const spot = middleOf(w, placed);
  return { f: placed, off: Math.hypot(spot[0] - centre[0], spot[1] - centre[1]) };
}

/**
 * FIX-01.4: a column with its middle at (or as near as the walls allow to) `centre`. It keeps the
 * wall it is measured from. When that wall doesn't reach the spot (the other leg of an L), a wall
 * running the same way takes over, so the column isn't turned. Only when none of those reaches (odd shapes) does it line up with another.
 */
export function placeColumn(shape: RoomShape, f: FixedFeature, centre: Point): FixedFeature {
  const ws = walls(shape);
  const own = ws[f.wall];
  if (!own) return f;
  const parallel = ws.filter((w) => w !== own && Math.abs(dot(w.along, own.inward)) < 1e-6);
  const here = against(shape, own, f, centre);
  const same = parallel.map((w) => against(shape, w, f, centre));
  const turned = ws.filter((w) => w !== own && !parallel.includes(w)).map((w) => against(shape, w, f, centre));
  const nearest = Math.min(here.off, ...same.map((o) => o.off), ...turned.map((o) => o.off));
  // Turning gives a long column a little more or less room by a wall; that alone never turns it.
  const allowed = nearest + Math.abs(f.widthMm - f.depthMm) / 2 + SAME_MM;
  const best = (list: { f: FixedFeature; off: number }[]) => [...list].sort((a, b) => a.off - b.off)[0];
  const nearestSame = best(same);
  if (nearestSame && nearestSame.off < here.off - SAME_MM) return nearestSame.f;
  if (here.off <= allowed) return here.f;
  return best(turned)?.f ?? here.f;
}

/**
 * FIX-01.4: a column dragged so its middle is under the pointer: 10 mm steps, flush when
 * close to a wall. Flush against the opposite wall, it is measured from that one from then on.
 */
export function dragColumn(shape: RoomShape, f: FixedFeature, pointer: Point): FixedFeature {
  const own = walls(shape)[f.wall];
  if (!own) return f;
  const p = from(own, pointer);
  const along = snap(dot(p, own.along) - f.widthMm / 2);
  const out = snap(dot(p, own.inward) - f.depthMm / 2);
  const wanted = onWall(own, along + f.widthMm / 2, out + f.depthMm / 2);
  const placed = placeColumn(shape, f, wanted);
  // Pushed 100 mm further each way in turn: where a wall stops it sooner, that's the wall it's close to.
  const w = walls(shape)[placed.wall]!;
  let spot = middleOf(w, placed);
  for (const way of [w.inward, w.along]) {
    for (const sign of [-1, 1]) {
      const pushed: Point = [spot[0] + way[0] * sign * WALL_PULL_MM, spot[1] + way[1] * sign * WALL_PULL_MM];
      const stopped = placeColumn(shape, placed, pushed);
      const at = middleOf(walls(shape)[stopped.wall]!, stopped);
      const moved = Math.hypot(at[0] - spot[0], at[1] - spot[1]);
      if (moved < WALL_PULL_MM - SAME_MM && moved > 0) { spot = at; break; }
    }
  }
  const done = placeColumn(shape, placed, spot);
  if (done.outMm === 0) return done;
  const opposite = walls(shape).filter((o) => dot(o.inward, own.inward) < -1 + 1e-6).map((o) => against(shape, o, done, spot));
  const flush = opposite.find((o) => o.f.outMm < SAME_MM && o.off < SAME_MM);
  return flush ? { ...flush.f, outMm: 0 } : done;
}

/**
 * How much room there is straight out from a point `alongMm` along a wall, up to the other side of
 * the floor: the wall it faces, or the edge of an open side (ROOM-03.7).
 */
function spaceAcross(shape: RoomShape, w: Wall, alongMm: number): number {
  const p = onWall(w, alongMm);
  const corners = floorOutline(shape).map((c): Point => {
    const d: Point = [c[0] - p[0], c[1] - p[1]];
    return [dot(d, w.along), dot(d, w.inward)];
  });
  // Seen from the wall: each side of the floor that crosses the line straight out, and how far out.
  const out = corners.flatMap(([a0, o0], i) => {
    const [a1, o1] = corners[(i + 1) % corners.length]!;
    return a0 > 0 !== a1 > 0 ? [o0 + ((o1 - o0) * -a0) / (a1 - a0)] : [];
  }).filter((o) => o > SAME_MM);
  return out.length > 0 ? Math.min(...out) : 0;
}

/**
 * FIX-01.5: a beam in the middle: the same gap at both ends of the wall it runs along, and the
 * same gap on both sides.
 */
export function centreBeam(shape: RoomShape, f: FixedFeature): FixedFeature {
  const w = walls(shape)[f.wall];
  if (!w) return f;
  return {
    ...f,
    fromCornerMm: tenth(Math.max(0, (w.lengthMm - f.widthMm) / 2)),
    outMm: tenth(Math.max(0, (spaceAcross(shape, w, w.lengthMm / 2) - f.depthMm) / 2)),
  };
}
