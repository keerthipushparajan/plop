import { describe, expect, it } from 'vitest';
import { walls } from '../core/room/geometry';
import type { RoomShape } from '../core/room/schema';
import { EYE_MM, facingEye, nearestFacedWall, rayOnCeiling, rayOnWall, wallFacesCamera } from './camera';

const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };

describe('VIEW-02 facing a wall', () => {
  it('VIEW-02.1 facing wall A, the camera stands beyond wall C looking at the middle of the room', () => {
    const eye = facingEye(rect, 0);
    expect(eye.target).toEqual([2100, -1800]);
    expect(eye.position[0]).toBeCloseTo(2100);
    // Behind wall C (y = -3600): half the room (1800) plus at least 4200.
    expect(eye.position[1]).toBeCloseTo(-1800 - 6000);
    expect(nearestFacedWall(rect, eye.position, eye.target)).toBe(0);
  });
  it('VIEW-02.1 each wall can be faced in turn', () => {
    for (const w of walls(rect)) expect(nearestFacedWall(rect, facingEye(rect, w.index).position, [2100, -1800])).toBe(w.index);
  });
  it('VIEW-01.4 the wall between the camera and the room is cut away; the others show', () => {
    const eye = facingEye(rect, 0);
    const shown = walls(rect).map((w) => wallFacesCamera(w, eye.position));
    expect(shown).toEqual([true, true, false, true]);
  });
});

describe('ROOM-08.2 dragging on a wall in 3D', () => {
  it('finds the distance from the corner and the height where the pointer meets the wall', () => {
    const a = walls(rect)[0]!; // top wall, y = 0, from x = 0 to 4200
    const hit = rayOnWall(a, [1000, -5000, EYE_MM], [0, 1, -0.1]);
    expect(hit!.alongMm).toBeCloseTo(1000);
    expect(hit!.heightMm).toBeCloseTo(EYE_MM - 500);
    expect(rayOnWall(a, [1000, -5000, EYE_MM], [1, 0, 0])).toBeNull();
    expect(rayOnWall(a, [1000, -5000, EYE_MM], [0, -1, 0])).toBeNull();
  });
  it('ROOM-08.3 finds where the pointer meets the ceiling', () => {
    expect(rayOnCeiling(2400, [0, 0, 1500], [1, 0, 0.9])).toEqual([1000, 0]);
    expect(rayOnCeiling(2400, [0, 0, 1500], [1, 0, -0.1])).toBeNull();
  });
});
