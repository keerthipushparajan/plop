import { overlaps, strip } from './fit';
import { bounds, floorOutline, wallLetter, walls, type Point, type Wall } from './geometry';
import { compassPoint, northOnPlan, type CompassPoint } from './light';
import { footprintCorners, roomCentre } from './products';
import type { ProductCategory, ProductShape } from '../product/schema';
import type { RoomFile } from './schema';

// HARM-01: feng shui and vastu hints, from written rules (no AI). Suggestions only: they never
// count as fit warnings. Only rules most guides share are here (HARM-01.11).
// Plan coordinates, millimetres, y up. At turnDeg 0 a product's back is towards the top of the
// plan and its front faces down, so "back" below is the direction its back points.

export const TRADITIONS = ['both', 'vastu', 'fengshui'] as const;
export type Tradition = (typeof TRADITIONS)[number];

/** What a product counts as for the hints. */
export type HarmonyRole = 'bed' | 'mirror' | 'wardrobe' | 'storage' | 'desk' | 'stove' | 'seat' | 'flat' | 'other';

export interface HarmonyProduct {
  name: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  role: HarmonyRole;
}

export type HarmonyRule = 'head' | 'feet' | 'see' | 'noWall' | 'window' | 'mirror' | 'beam' | 'deskBack' | 'deskFacing' | 'northEast' | 'wardrobe' | 'stove' | 'seat' | 'middle';
/** The order hints are listed in: how you sleep first, then how you sit, then where things stand. */
const ORDER: readonly HarmonyRule[] = ['head', 'feet', 'see', 'mirror', 'window', 'noWall', 'beam', 'deskBack', 'deskFacing', 'northEast', 'wardrobe', 'stove', 'seat', 'middle'];

export interface HarmonyHint {
  rule: HarmonyRule;
  /** The placed products it is about: one, or several of the same product (six dining chairs give one hint). */
  placedIds: string[];
  name: string;
  /** Saved in each product's `dismissed` list by "not for me". */
  key: string;
  from: Tradition;
  /** Which way it points or stands now, for vastu hints. */
  point?: CompassPoint;
  /** "feet": how far to slide the bed and towards which wall; missing if there isn't room to. */
  slide?: { mm: number; wall: string };
}

const DESK = /\b(desks?|study tables?|writing tables?|work ?stations?)\b/;
const STOVE = /\b(stoves?|hobs?|cook ?tops?|gas ranges?)\b/;
const WARDROBE = /\b(wardrobes?|almirahs?|armoires?|closets?)\b/;

/** HARM-01.12: what a product counts as, from the shape it is drawn as, then its name. */
export function harmonyRole(p: { name: string; category: ProductCategory; heightMm: number }, drawn: ProductShape): HarmonyRole {
  const name = p.name.toLowerCase();
  if (drawn === 'rug' || p.heightMm <= 30) return 'flat';
  if (drawn === 'bed') return 'bed';
  if (drawn === 'mirror') return 'mirror';
  if (drawn === 'sofa' || drawn === 'lsofa' || drawn === 'chair') return 'seat';
  if (drawn === 'box' || drawn === 'table' || drawn === 'shelf') {
    if (STOVE.test(name)) return 'stove';
    if (DESK.test(name)) return 'desk';
    if (WARDROBE.test(name)) return 'wardrobe';
    if (p.category === 'Storage' || drawn === 'shelf') return 'storage';
  }
  return 'other';
}

type Vec = readonly [number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1];
const minus = (a: Point, b: Point): Vec => [a[0] - b[0], a[1] - b[1]];
const RAD = Math.PI / 180;
/** Within this of a wall counts as standing against it. */
const AGAINST_MM = 150;
/** Where you sit: this far in front of a desk's edge. */
const SEAT_OUT_MM = 300;
/** Overlaps smaller than this don't count, so things that only touch stay quiet. */
const TOUCH_MM = 10;

export type HarmonyRoom = Pick<RoomFile, 'shape' | 'openings' | 'fixed' | 'products' | 'wallAFacesDeg'>;

/** The span two shapes share along a direction (negative when they are apart). */
function shared(a: readonly Point[], b: readonly Point[], along: Vec): number {
  const pa = a.map((p) => dot(p, along));
  const pb = b.map((p) => dot(p, along));
  return Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
}

/** Does a wall stand between two points? (Matters in L-shaped rooms.) Walls that only touch an end don't count. */
function wallBetween(ws: readonly Wall[], a: Point, b: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return ws.some((w) => side(a, b, w.start) * side(a, b, w.end) < -1 && side(w.start, w.end, a) * side(w.start, w.end, b) < -1);
}

const insideOf = (poly: readonly Point[], p: Point) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

interface Doorway { wall: Wall; span: [Point, Point]; middle: Point; outward: Vec }

/** The ways into the room: its doors; glass doors or archways only if there are no others. */
function doorways(room: HarmonyRoom, ws: readonly Wall[]): Doorway[] {
  const all = room.openings.filter((o) => !o.hidden && o.kind !== 'window');
  const doors = all.filter((o) => o.kind === 'door' && !o.glass);
  return (doors.length ? doors : all).flatMap((o) => {
    const wall = ws[o.wall];
    if (!wall) return [];
    // A hair inside the wall line, so the wall the door is in never hides it.
    const at = (t: number): Point => [wall.start[0] + wall.along[0] * t + wall.inward[0], wall.start[1] + wall.along[1] * t + wall.inward[1]];
    return [{ wall, span: [at(o.fromCornerMm), at(o.fromCornerMm + o.widthMm)], middle: at(o.fromCornerMm + o.widthMm / 2), outward: [-wall.inward[0], -wall.inward[1]] as Vec }];
  });
}

/** Every hint for the room, most important first; hidden products and hints said "not for me" are left out. */
export function harmonyHints(room: HarmonyRoom, look: (productId: string) => HarmonyProduct, want: Tradition): HarmonyHint[] {
  const ws = walls(room.shape);
  const floor = floorOutline(room.shape);
  const doors = doorways(room, ws);
  const feng = want !== 'vastu';
  // HARM-01.7: no compass hints until the direction is known; plop. never guesses it.
  const compass = want !== 'fengshui' && room.wallAFacesDeg !== null ? northOnPlan(room.shape, room.wallAFacesDeg) * RAD : null;
  const north: Vec = compass === null ? [0, 1] : [Math.sin(compass), Math.cos(compass)];
  const east: Vec = [north[1], -north[0]];
  const pointOf = (v: Vec): CompassPoint => compassPoint(Math.atan2(dot(v, east), dot(v, north)) / RAD);

  const box = bounds(floor.map((p): Point => [dot(p, east), dot(p, north)]));
  // The middle ninth, and the ninths round it, measured along the compass (HARM-01.8).
  const inNinth = (p: Point) => {
    const e = (dot(p, east) - (box.minX + box.maxX) / 2) / ((box.maxX - box.minX) || 1);
    const n = (dot(p, north) - (box.minY + box.maxY) / 2) / ((box.maxY - box.minY) || 1);
    return { e, n };
  };

  const found = new Map<string, HarmonyHint>();
  const placed = room.products.filter((p) => !p.hidden);
  const beds = placed.filter((p) => look(p.productId).role === 'bed' && p.mount === 'floor');

  for (const p of placed) {
    const f = look(p.productId);
    const at: Point = [p.xMm, p.yMm];
    const back: Vec = [-Math.sin(p.turnDeg * RAD), Math.cos(p.turnDeg * RAD)];
    const front: Vec = [-back[0], -back[1]];
    const side: Vec = [back[1], -back[0]];
    const corners = footprintCorners(at, p.turnDeg, { ...f, round: false });
    const add = (rule: HarmonyRule, from: Tradition, more: Partial<HarmonyHint> = {}, about = '') => {
      const key = `harmony:${rule}${about && `:${about}`}`;
      if (p.dismissed.includes(key)) return;
      const group = `${key}|${p.productId}`;
      const same = found.get(group);
      if (same) { if (!same.placedIds.includes(p.id)) same.placedIds.push(p.id); }
      else found.set(group, { rule, placedIds: [p.id], name: f.name, key, from, ...more });
    };
    const out = (v: Vec, mm: number): Point => [at[0] + v[0] * mm, at[1] + v[1] * mm];
    /** Is any way in ahead of someone at `from` looking along `facing`? A little behind the shoulder still counts. */
    const seesDoor = (from: Point, facing: Vec, least: number) => doors.length === 0 || doors.some((d) => {
      const v = minus(d.middle, from);
      return dot(v, facing) / (Math.hypot(v[0], v[1]) || 1) >= least && !wallBetween(ws, from, d.middle);
    });

    // HARM-01.10: a mirror facing the bed, on a wall or standing on something.
    if (f.role === 'mirror' && p.mount !== 'ceiling') {
      for (const bed of beds) {
        const b = look(bed.productId);
        const bedAt: Point = [bed.xMm, bed.yMm];
        const bedCorners = footprintCorners(bedAt, bed.turnDeg, { ...b, round: false });
        if (dot(minus(bedAt, at), front) > 0 && shared(corners, bedCorners, side) > TOUCH_MM && !wallBetween(ws, out(front, f.depthMm / 2 + 1), bedAt)) add('mirror', want, {}, bed.id);
      }
      continue;
    }
    // Everything else is about what stands on the floor, not on a shelf or a table.
    if (p.mount !== 'floor' || p.fromFloorMm > 1 || f.role === 'flat') continue;

    if (f.role === 'bed') {
      if (compass !== null && pointOf(back) === 'N') add('head', 'vastu', { point: 'N' });
      if (feng) {
        const pillow = out(back, Math.max(0, f.depthMm / 2 - 100));
        const inLine = doors.find((d) => dot(d.outward, front) > 0.9 && dot(minus(d.middle, at), front) > 0 && shared(corners, d.span, side) > TOUCH_MM && !wallBetween(ws, at, d.middle));
        if (inLine) add('feet', 'fengshui', { slide: slideClear(ws, floor, corners, inLine.span, side) });
        else if (!seesDoor(pillow, front, 0)) add('see', 'fengshui');

        const headAt = out(back, f.depthMm / 2);
        const behind = ws.find((w) => {
          const v = minus(headAt, w.start);
          return dot(w.inward, back) < -0.9 && Math.abs(dot(v, w.inward)) <= AGAINST_MM && dot(v, w.along) >= 0 && dot(v, w.along) <= w.lengthMm;
        });
        if (!behind) add('noWall', 'fengshui');
        else if (room.openings.some((o) => !o.hidden && o.kind === 'window' && o.wall === behind.index
          && shared(corners, [onLine(behind, o.fromCornerMm), onLine(behind, o.fromCornerMm + o.widthMm)], behind.along) > TOUCH_MM)) add('window', 'fengshui');
      }
      for (const x of room.fixed) {
        const zone = x.kind === 'beam' && !x.hidden ? strip(room, x.wall, x.fromCornerMm, x.fromCornerMm + x.widthMm, x.depthMm, x.outMm) : null;
        if (zone && overlaps(corners, zone)) { add('beam', want); break; }
      }
    }

    if (f.role === 'desk') {
      if (feng && !seesDoor(out(front, f.depthMm / 2 + SEAT_OUT_MM), back, -0.35)) add('deskBack', 'fengshui');
      if (compass !== null && !['N', 'NE', 'E'].includes(pointOf(back))) add('deskFacing', 'vastu', { point: pointOf(back) });
    }
    if (f.role === 'seat' && feng && !seesDoor(at, front, -0.35)) add('seat', 'fengshui');

    if (compass !== null) {
      const { e, n } = inNinth(at);
      const heavy = f.role === 'bed' || f.role === 'wardrobe' || f.role === 'storage' || (f.role === 'seat' && f.widthMm > 1300);
      if (heavy && e > 1 / 6 && n > 1 / 6) add('northEast', 'vastu');
      else if (f.role === 'wardrobe' && ['N', 'NE', 'E'].includes(pointOf(back))) add('wardrobe', 'vastu', { point: pointOf(back) });
      if (f.role === 'stove' && !(e > 1 / 6 && n < -1 / 6)) add('stove', 'vastu');
      if (f.role !== 'bed' && insideOf(corners, roomCentre(room.shape))) add('middle', 'vastu');
    }
  }
  return [...found.values()].sort((a, b) => ORDER.indexOf(a.rule) - ORDER.indexOf(b.rule));
}

const onLine = (w: Wall, t: number): Point => [w.start[0] + w.along[0] * t, w.start[1] + w.along[1] * t];

/** HARM-01.9: the shorter way to slide a bed sideways clear of a door, if there is room that way. */
function slideClear(ws: readonly Wall[], floor: readonly Point[], corners: readonly Point[], door: readonly Point[], side: Vec): HarmonyHint['slide'] {
  const bed = corners.map((c) => dot(c, side));
  const way = door.map((c) => dot(c, side));
  const tries = [
    { dir: side, mm: Math.max(...way) - Math.min(...bed) },
    { dir: [-side[0], -side[1]] as Vec, mm: Math.max(...bed) - Math.min(...way) },
  ].map((t) => ({ ...t, mm: Math.ceil(t.mm / 50 - 1e-6) * 50 })).sort((a, b) => a.mm - b.mm);
  for (const { dir, mm } of tries) {
    // Corners pulled in 2 mm, so a bed flush against a wall still counts as inside.
    const mid: Point = [corners.reduce((s, c) => s + c[0], 0) / 4 + dir[0] * mm, corners.reduce((s, c) => s + c[1], 0) / 4 + dir[1] * mm];
    const fits = corners.every((c) => {
      const q: Point = [c[0] + dir[0] * mm, c[1] + dir[1] * mm];
      const len = Math.hypot(q[0] - mid[0], q[1] - mid[1]) || 1;
      return insideOf(floor, [q[0] + ((mid[0] - q[0]) / len) * 3, q[1] + ((mid[1] - q[1]) / len) * 3]);
    });
    if (!fits) continue;
    const towards = [...ws].sort((a, b) => dot(a.inward, dir) - dot(b.inward, dir))[0];
    if (towards) return { mm, wall: wallLetter(towards.index) };
  }
  return undefined;
}

/** HARM-01.1: the bearing wall A faces once the north arrow is turned to `arrowDeg` on the plan (clockwise from up), in 45° steps. */
export function facingFromArrow(shape: RoomFile['shape'], arrowDeg: number): number {
  return (((Math.round((northOnPlan(shape, 0) - arrowDeg) / 45) * 45) % 360) + 360) % 360;
}
