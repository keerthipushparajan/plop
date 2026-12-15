import { kindFromWords } from '../product/words';
import type { ProductCategory, ProductShape } from '../product/schema';
import { walls, type Point, type Wall } from './geometry';
import type { RoomShape } from './schema';
import type { Footprint } from './products';

// PLACE-05 / PLACE-01.2: where a product sits. Floor things stand on the floor; wall things
// (mirrors, art, curtains, wall lights) hang flush on a wall, facing into the room; ceiling
// things (pendants, chandeliers, ceiling lights, fans) hang from the ceiling.
//
// Plan coordinates: x right, y up the screen, mm. At turn 0 a product's front faces plan -y;
// turning by θ (anticlockwise) makes it face (sin θ, -cos θ).

export type Mount = 'floor' | 'wall' | 'ceiling';

/** Gallery height: the middle of a picture or mirror sits here. */
export const WALL_CENTRE_MM = 1450;
/** Wall lights (sconces) sit a little higher. */
export const WALL_LIGHT_CENTRE_MM = 1700;
/** Curtains and tall wall things stop this far under the ceiling. */
export const UNDER_CEILING_MM = 50;

const CEILING_WORDS = /\b(pendants?|chandeliers?|ceiling|hanging lights?|hanging lamps?|ceiling fans?|fans?)\b/;
const WALL_WORDS = /\b(sconces?|wall ?lamps?|wall ?lights?|wall ?shel(f|ves)|clocks?|wall ?hangings?|macrame|tapestr(y|ies)|wall ?decor)\b/;

/** PLACE-05.2: where a product goes when it is first put in a room. */
export function mountFor(p: { shape: ProductShape; category: ProductCategory; name?: string; notes?: string }): Mount {
  const words = `${p.name ?? ''} ${p.notes ?? ''}`.toLowerCase();
  if (CEILING_WORDS.test(words) && !/\bfloor\b|\btable lamp\b|\bdesk\b/.test(words)) return 'ceiling';
  if (p.shape === 'mirror' || p.shape === 'art' || p.shape === 'curtain' || WALL_WORDS.test(words)) return 'wall';
  if (p.shape === 'box') {
    const kind = kindFromWords(p.name ?? '', p.notes ?? '');
    if (kind && (kind.shape === 'mirror' || kind.shape === 'art' || kind.shape === 'curtain')) return 'wall';
  }
  return 'floor';
}

/** The turn that makes a product's front face into the room from `wall`. */
export function facingInto(wall: Wall): number {
  const deg = (Math.atan2(wall.inward[0], -wall.inward[1]) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360 * 10) / 10;
}

/**
 * PLACE-05.1: hangs a product on the wall nearest to `wanted`: its back flush against the wall,
 * facing into the room, slid along the wall to the nearest point that keeps it on the wall.
 */
export function hangOnWall(shape: RoomShape, wanted: Point, f: Pick<Footprint, 'widthMm' | 'depthMm'>): { at: Point; turnDeg: number; wall: number } | null {
  let best: { at: Point; turnDeg: number; wall: number; distance: number } | null = null;
  for (const w of walls(shape)) {
    if (w.lengthMm < 1) continue;
    const along = (wanted[0] - w.start[0]) * w.along[0] + (wanted[1] - w.start[1]) * w.along[1];
    const out = (wanted[0] - w.start[0]) * w.inward[0] + (wanted[1] - w.start[1]) * w.inward[1];
    const clampedAlong = Math.max(0, Math.min(w.lengthMm, along));
    // Distance from the point to this wall (as a segment).
    const distance = Math.hypot(along - clampedAlong, out);
    if (best && distance >= best.distance) continue;
    const half = Math.min(f.widthMm / 2, w.lengthMm / 2);
    const t = Math.max(half, Math.min(w.lengthMm - half, along));
    const t10 = Math.round(t / 10) * 10;
    const into = f.depthMm / 2;
    const at: Point = [w.start[0] + w.along[0] * t10 + w.inward[0] * into, w.start[1] + w.along[1] * t10 + w.inward[1] * into];
    best = { at: [Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10], turnDeg: facingInto(w), wall: w.index, distance };
  }
  return best ? { at: best.at, turnDeg: best.turnDeg, wall: best.wall } : null;
}

/** PLACE-05.3: how high a product starts off the floor when it is put on a wall or ceiling. */
export function startHeight(mount: Mount, p: { heightMm: number; shape: ProductShape; category: ProductCategory }, ceilingMm: number): number {
  const top = Math.max(0, ceilingMm - p.heightMm);
  if (mount === 'floor') return 0;
  if (mount === 'ceiling') return Math.round(top);
  const under = Math.max(0, ceilingMm - UNDER_CEILING_MM - p.heightMm);
  if (p.shape === 'curtain') return Math.round(under);
  const centre = p.category === 'Lighting' ? WALL_LIGHT_CENTRE_MM : WALL_CENTRE_MM;
  return Math.round(Math.max(0, Math.min(centre - p.heightMm / 2, under)));
}
