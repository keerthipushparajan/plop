import { floorOutline, outline, walls, type Point, type Wall } from '../core/room/geometry';
import type { RoomShape } from '../core/room/schema';

// Where the 3D camera stands (VIEW-01.3, VIEW-02). Plain maths in plan coordinates: x right,
// y up the plan, heights up from the floor, all in millimetres. Turning these into Three.js
// coordinates happens only in adapter.ts.

/** Eye height for the 3D view: like standing in the room (VIEW-01.3). */
export const EYE_MM = 1500;
/** The camera never stands closer than this behind the room, so wide rooms still fit. */
const MIN_BACK_MM = 4200;

export interface Eye {
  /** Where the camera stands, in plan coordinates, at eye height. */
  position: Point;
  /** What it looks at: the middle of the room, at eye height. */
  target: Point;
}

const middle = (shape: RoomShape): Point => {
  const { corners } = outline(shape);
  const sum = corners.reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]);
  return [sum[0] / corners.length, sum[1] / corners.length];
};

/**
 * VIEW-02.1: facing wall `face` straight on. The camera stands behind the opposite side of
 * the room, far enough back to see the whole room, and the walls between it and the room
 * are cut away (wallFacesCamera), like the room builder mockup.
 */
export function facingEye(shape: RoomShape, face: number): Eye {
  const ws = walls(shape);
  const wall = ws[face] ?? ws[0]!;
  const target = middle(shape);
  const n = wall.inward;
  const { corners } = outline(shape);
  const ext = Math.max(...corners.map((q) => (q[0] - target[0]) * n[0] + (q[1] - target[1]) * n[1]));
  const back = ext + Math.max(MIN_BACK_MM, ext * 2);
  return { position: [target[0] + n[0] * back, target[1] + n[1] * back], target };
}

/**
 * VIEW-01.4: a wall is drawn only when the camera is on the room side of it. Walls between
 * the camera and the room are cut away so you can see in.
 */
export function wallFacesCamera(wall: Wall, camera: Point): boolean {
  const mid: Point = [wall.start[0] + wall.along[0] * wall.lengthMm / 2, wall.start[1] + wall.along[1] * wall.lengthMm / 2];
  return (camera[0] - mid[0]) * wall.inward[0] + (camera[1] - mid[1]) * wall.inward[1] > 1;
}

/** The compass direction (radians, plan coordinates) from the target to the camera. */
export function eyeBearing(eye: Eye): number {
  return Math.atan2(eye.position[1] - eye.target[1], eye.position[0] - eye.target[0]);
}

/** The wall the camera is most nearly facing, for the "Facing wall B" label after free turning. */
export function nearestFacedWall(shape: RoomShape, camera: Point, target: Point): number {
  const look: Point = [target[0] - camera[0], target[1] - camera[1]];
  const len = Math.hypot(look[0], look[1]) || 1;
  let best = 0;
  let bestDot = -Infinity;
  for (const w of walls(shape)) {
    // Facing a wall means looking against its inward direction.
    const dot = -(look[0] * w.inward[0] + look[1] * w.inward[1]) / len;
    if (dot > bestDot) { bestDot = dot; best = w.index; }
  }
  return best;
}

/**
 * ROOM-08.2: where a pointer ray meets the plane of a wall, as distance along the wall from
 * its start corner and height from the floor. null when the ray runs parallel or away.
 * The ray is in plan coordinates with heights: [x, y, height].
 */
export function rayOnWall(wall: Wall, origin: readonly [number, number, number], dir: readonly [number, number, number]): { alongMm: number; heightMm: number } | null {
  const n = wall.inward;
  const denom = dir[0] * n[0] + dir[1] * n[1];
  if (Math.abs(denom) < 1e-9) return null;
  const k = ((wall.start[0] - origin[0]) * n[0] + (wall.start[1] - origin[1]) * n[1]) / denom;
  if (k <= 0) return null;
  const hit: Point = [origin[0] + dir[0] * k, origin[1] + dir[1] * k];
  return { alongMm: (hit[0] - wall.start[0]) * wall.along[0] + (hit[1] - wall.start[1]) * wall.along[1], heightMm: origin[2] + dir[2] * k };
}

/** ROOM-08.3: where a pointer ray meets the ceiling, as a plan point. */
export function rayOnCeiling(ceilingMm: number, origin: readonly [number, number, number], dir: readonly [number, number, number]): Point | null {
  if (Math.abs(dir[2]) < 1e-9) return null;
  const k = (ceilingMm - origin[2]) / dir[2];
  return k > 0 ? [origin[0] + dir[0] * k, origin[1] + dir[1] * k] : null;
}

/** The lens, in degrees up and down, for a wide enough view. */
export const FOV = 50;
const WIDE_ASPECT = 1.4;
/** A narrow pane (side by side) keeps the same sideways view by opening the lens up, so the whole room still fits. */
export function fovFor(aspect: number): number {
  if (aspect >= WIDE_ASPECT) return FOV;
  const halfWide = Math.atan(Math.tan((FOV * Math.PI) / 360) * WIDE_ASPECT);
  return Math.min(80, (Math.atan(Math.tan(halfWide) / aspect) * 360) / Math.PI);
}

/**
 * PLACE-05.7: where the pointer's ray meets a level plane (the floor or the ceiling), never
 * deeper than the far side of the room. Near the horizon a level plane runs away to infinity,
 * and beyond it the ray never meets it at all; both then mean "as far back as the room goes",
 * so a product being dragged keeps following the pointer instead of freezing or flying off.
 * `forward` is the way the camera looks. null only when that says nothing (looking straight down
 * past the plane).
 */
export function rayOnLevel(planeMm: number, origin: readonly [number, number, number], dir: readonly [number, number, number], forward: Point, shape: RoomShape): Point | null {
  const straight = Math.abs(dir[2]) < 1e-9 ? -1 : (planeMm - origin[2]) / dir[2];
  let k = straight > 0 ? straight : Infinity;
  const len = Math.hypot(forward[0], forward[1]);
  if (len > 1e-6) {
    const ahead: Point = [forward[0] / len, forward[1] / len];
    const depth = Math.max(...floorOutline(shape).map((c) => (c[0] - origin[0]) * ahead[0] + (c[1] - origin[1]) * ahead[1]));
    const pace = dir[0] * ahead[0] + dir[1] * ahead[1];
    if (depth > 0 && pace > 1e-6) k = Math.min(k, depth / pace);
  }
  return Number.isFinite(k) ? [origin[0] + dir[0] * k, origin[1] + dir[1] * k] : null;
}
