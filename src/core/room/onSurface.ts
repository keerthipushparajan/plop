import { finishOf, withFinish } from './finish';
import { areaOn, withArea } from './finishArea';
import { walls } from './geometry';
import { paintAreaMm2, paintOf, withPaint, type PaintSurface } from './paint';
import type { Paint, RoomFile, SurfaceFinish, WallArea } from './schema';

// FIN-10: what is on a wall, on all the walls, on the floor or on the ceiling, and changing it.
// Paint, wallpaper, tiles and wood all go through here, so they behave the same way.

/** FIN-10.1: where a tool works: one surface, or every wall together. */
export type SurfaceTarget = PaintSurface | { kind: 'walls' };
type Dressed = Pick<RoomFile, 'shape' | 'paint' | 'finishes'>;

/** Everything on one surface: a finish over all of it, a part of the wall with its own, and the paint. */
export interface OnSurface { cover?: SurfaceFinish; part?: WallArea; paint?: Paint }

export function surfacesOf(room: Pick<RoomFile, 'shape'>, target: SurfaceTarget): PaintSurface[] {
  return target.kind === 'walls' ? walls(room.shape).map((w) => ({ kind: 'wall', index: w.index })) : [target];
}

export function onSurface(room: Dressed, s: PaintSurface): OnSurface {
  return { cover: finishOf(room.finishes, s), part: s.kind === 'wall' ? areaOn(room.finishes, s.index) : undefined, paint: paintOf(room.paint, s) };
}

/**
 * FIN-10.2: what the target shows, or null when the walls differ. For all walls, parts of a wall
 * are left out: they belong to their own wall and stay as they are.
 */
export function onTarget(room: Dressed, target: SurfaceTarget): OnSurface | null {
  if (target.kind !== 'walls') return onSurface(room, target);
  const each = surfacesOf(room, target).map((s) => { const { cover, paint } = onSurface(room, s); return { cover, paint }; });
  return each.every((x) => JSON.stringify(x) === JSON.stringify(each[0])) ? each[0] ?? {} : null;
}

/** Changes the paint of every surface of the target, each from its own paint now. */
export function repaint<R extends Dressed>(room: R, target: SurfaceTarget, change: (now: Paint | undefined) => Paint | undefined): R {
  const paint = surfacesOf(room, target).reduce((p, s) => withPaint(p, s, change(paintOf(room.paint, s))), room.paint);
  return { ...room, paint };
}

/** FIN-01.7: a new colour also takes a full covering off, so it shows. */
export function paintOver<R extends Dressed>(room: R, target: SurfaceTarget, change: (now: Paint | undefined) => Paint): R {
  const painted = repaint(room, target, change);
  return { ...painted, finishes: surfacesOf(room, target).reduce((f, s) => withFinish(f, s, undefined), room.finishes) };
}

/** Puts a finish on the target. On one wall with a part set aside, it goes on that part (FIN-05). */
export function putFinish<R extends Dressed>(room: R, target: SurfaceTarget, value: SurfaceFinish): R {
  const area = target.kind === 'wall' ? areaOn(room.finishes, target.index) : undefined;
  if (area) return { ...room, finishes: withArea(room.finishes, area.wall, { ...area, finish: value }) };
  return { ...room, finishes: surfacesOf(room, target).reduce((f, s) => withFinish(f, s, { ...value }), room.finishes) };
}

export type Layer = 'cover' | 'part' | 'paint';

/** FIN-10.3: takes one layer off the target. */
export function takeOff<R extends Dressed>(room: R, target: SurfaceTarget, layer: Layer): R {
  if (layer === 'paint') return repaint(room, target, () => undefined);
  if (layer === 'part') return target.kind === 'wall' ? { ...room, finishes: withArea(room.finishes, target.index, undefined) } : room;
  return { ...room, finishes: surfacesOf(room, target).reduce((f, s) => withFinish(f, s, undefined), room.finishes) };
}

/** FIN-02.2: the area to paint, in mm², over the whole target. */
export const targetAreaMm2 = (room: RoomFile, target: SurfaceTarget) => surfacesOf(room, target).reduce((sum, s) => sum + paintAreaMm2(room, s), 0);
