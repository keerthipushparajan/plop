import { walls } from './geometry';
import type { RoomShape } from './schema';

// ROOM-01.2: unusual sizes ask "Are you sure?" but are never blocked, because real rooms
// can be unusual.
export const WALL_USUAL = { minMm: 500, maxMm: 50_000 } as const;
export const CEILING_USUAL = { minMm: 1800, maxMm: 10_000 } as const;
/** Hard limits for typing, so a slip of the finger can't make a 50 km wall. */
export const WALL_LIMITS = { minMm: 100, maxMm: 100_000 } as const;
export const CEILING_LIMITS = { minMm: 1000, maxMm: 20_000 } as const;

export function unusualWall(mm: number): boolean {
  return mm < WALL_USUAL.minMm || mm > WALL_USUAL.maxMm;
}

export function unusualCeiling(mm: number): boolean {
  return mm < CEILING_USUAL.minMm || mm > CEILING_USUAL.maxMm;
}

/**
 * ROOM-05.1: typing a new length for one wall. For a rectangle, opposite walls move together
 * (A with C, B with D), so the angles stay square.
 */
export function withWallLength(shape: RoomShape, wall: number, lengthMm: number): RoomShape {
  if (shape.kind === 'rectangle') return wall % 2 === 0 ? { ...shape, lengthMm } : { ...shape, widthMm: lengthMm };
  if (shape.kind === 'l-shape') {
    const w = [...shape.wallsMm];
    w[wall] = lengthMm;
    // Keep the opposite sides adding up: E = A + C and F = B + D.
    if (wall === 0 || wall === 2) w[4] = w[0]! + w[2]!;
    if (wall === 4) w[0] = Math.max(0, w[4]! - w[2]!);
    if (wall === 1 || wall === 3) w[5] = w[1]! + w[3]!;
    if (wall === 5) w[3] = Math.max(0, w[5]! - w[1]!);
    return { ...shape, wallsMm: w };
  }
  return { ...shape, walls: shape.walls.map((w, i) => (i === wall ? { ...w, lengthMm } : w)) };
}

export function wallLengths(shape: RoomShape): number[] {
  return walls(shape).map((w) => w.lengthMm);
}
