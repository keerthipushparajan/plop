import { describe, expect, it } from 'vitest';
import { walls } from './geometry';
import { facingInto, hangOnWall, mountFor, startHeight } from './mount';
import type { RoomShape } from './schema';

// A 4200 × 3600 room: x 0..4200, y -3600..0. Wall A is the top (y = 0), B the right (x = 4200),
// C the bottom (y = -3600), D the left (x = 0).
const room: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const mirror = { widthMm: 600, depthMm: 40 };

describe('PLACE-05 hanging on walls and ceilings', () => {
  it('PLACE-05.2 mirrors, art, curtains and wall lights go on a wall; pendants on the ceiling; the rest on the floor', () => {
    expect(mountFor({ shape: 'mirror', category: 'Decor', name: 'Arched mirror' })).toBe('wall');
    expect(mountFor({ shape: 'box', category: 'Decor', name: 'Botanical print' })).toBe('wall');
    expect(mountFor({ shape: 'curtain', category: 'Decor', name: 'Linen curtains' })).toBe('wall');
    expect(mountFor({ shape: 'lamp', category: 'Lighting', name: 'Brass sconce' })).toBe('wall');
    expect(mountFor({ shape: 'lamp', category: 'Lighting', name: 'Rattan pendant' })).toBe('ceiling');
    expect(mountFor({ shape: 'box', category: 'Lighting', name: 'Crystal chandelier' })).toBe('ceiling');
    expect(mountFor({ shape: 'lamp', category: 'Lighting', name: 'Paper floor lamp' })).toBe('floor');
    expect(mountFor({ shape: 'sofa', category: 'Seating', name: 'Linen sofa' })).toBe('floor');
    expect(mountFor({ shape: 'table', category: 'Tables', name: 'Leopard side table' })).toBe('floor');
  });

  it('PLACE-05.1 a wall thing faces into the room from every wall', () => {
    expect(walls(room).map(facingInto)).toEqual([0, 270, 180, 90]);
  });

  it('PLACE-05.1 hangs flush on the nearest wall, facing in, and stays on the wall near its ends', () => {
    expect(hangOnWall(room, [2000, -300], mirror)).toEqual({ at: [2000, -20], turnDeg: 0, wall: 0 });
    expect(hangOnWall(room, [3900, -1800], mirror)).toEqual({ at: [4180, -1800], turnDeg: 270, wall: 1 });
    expect(hangOnWall(room, [2000, -3500], mirror)).toEqual({ at: [2000, -3580], turnDeg: 180, wall: 2 });
    expect(hangOnWall(room, [100, -1800], mirror)).toEqual({ at: [20, -1800], turnDeg: 90, wall: 3 });
    // Dragged past the end of wall A, it stops with its edge at the corner.
    expect(hangOnWall(room, [100, 50], mirror)!.at).toEqual([300, -20]);
    // Wider than the wall: centred on it.
    expect(hangOnWall(room, [2000, -10], { widthMm: 5000, depthMm: 40 })!.at).toEqual([2100, -20]);
  });

  it('PLACE-05.3 starting heights: pictures at gallery height, curtains just under the ceiling, ceiling things touch it', () => {
    expect(startHeight('wall', { heightMm: 900, shape: 'mirror', category: 'Decor' }, 2400)).toBe(1000);
    expect(startHeight('wall', { heightMm: 2300, shape: 'curtain', category: 'Decor' }, 2400)).toBe(50);
    expect(startHeight('wall', { heightMm: 300, shape: 'lamp', category: 'Lighting' }, 2400)).toBe(1550);
    // Too tall for gallery height: its top stays under the ceiling.
    expect(startHeight('wall', { heightMm: 2000, shape: 'mirror', category: 'Decor' }, 2400)).toBe(350);
    expect(startHeight('ceiling', { heightMm: 600, shape: 'lamp', category: 'Lighting' }, 2400)).toBe(1800);
    expect(startHeight('ceiling', { heightMm: 3000, shape: 'lamp', category: 'Lighting' }, 2400)).toBe(0);
    expect(startHeight('floor', { heightMm: 600, shape: 'table', category: 'Tables' }, 2400)).toBe(0);
  });
});
