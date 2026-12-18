import { walls } from './geometry';
import type { RoomFile, RoomFinishes, SurfaceFinish, WallArea } from './schema';

// FIN-05: part of a wall with its own finish (one area per wall for now). Coordinates as in
// finish.ts: along the wall from its starting corner, and up from the floor.

/** FIN-05.4: a new area starts as a half wall: the whole width, from the floor up to 1.2 m. */
export const AREA_START_HEIGHT_MM = 1200;
/** The smallest area that can be typed, so it never disappears. */
export const AREA_MIN_MM = 50;

export function areaOn(finishes: RoomFinishes, wall: number): WallArea | undefined {
  return finishes.areas.find((a) => a.wall === wall);
}

/** The room's finishes with this wall's area changed (undefined removes it). */
export function withArea(finishes: RoomFinishes, wall: number, area: WallArea | undefined): RoomFinishes {
  const rest = finishes.areas.filter((a) => a.wall !== wall);
  return { ...finishes, areas: area ? [...rest, { ...area, wall }] : rest };
}

/** FIN-05.4: the area kept inside its wall, and never smaller than AREA_MIN_MM. */
export function fitArea(area: WallArea, wallLengthMm: number, ceilingMm: number): WallArea {
  const widthMm = Math.min(Math.max(AREA_MIN_MM, area.widthMm), wallLengthMm);
  const heightMm = Math.min(Math.max(AREA_MIN_MM, area.heightMm), ceilingMm);
  const fromCornerMm = Math.min(Math.max(0, area.fromCornerMm), wallLengthMm - widthMm);
  const fromFloorMm = Math.min(Math.max(0, area.fromFloorMm), ceilingMm - heightMm);
  return { ...area, widthMm, heightMm, fromCornerMm, fromFloorMm };
}

/** FIN-05.4: Part of this wall: the wall's own finish moves into a new half-wall area; the rest shows its paint. */
export function intoArea(finishes: RoomFinishes, room: Pick<RoomFile, 'shape' | 'ceilingMm'>, wall: number, finish: SurfaceFinish, id: string): RoomFinishes {
  const w = walls(room.shape).find((x) => x.index === wall);
  if (!w) return finishes;
  const area = fitArea({ id, wall, fromCornerMm: 0, fromFloorMm: 0, widthMm: w.lengthMm, heightMm: AREA_START_HEIGHT_MM, finish }, w.lengthMm, room.ceilingMm);
  const own = { ...finishes.walls };
  delete own[String(wall)];
  return withArea({ ...finishes, walls: own }, wall, area);
}

/** FIN-05.5: This wall: the area's finish covers the whole wall again, and the area goes. */
export function spreadArea(finishes: RoomFinishes, wall: number): RoomFinishes {
  const area = areaOn(finishes, wall);
  if (!area) return finishes;
  return withArea({ ...finishes, walls: { ...finishes.walls, [String(wall)]: area.finish } }, wall, undefined);
}
