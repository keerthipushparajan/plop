import { describe, expect, it } from 'vitest';
import { walls } from './geometry';
import { fixedCentre, moveToWall, ceilingPoint, dragOnWallTo, itemWall, freeSpot, dragItemTo, findItem, isLocked, nearestWall, newFixed, newOpening, newSocket, openingProblem, placeOnCeiling, placeOnWall, snap } from './items';
import type { FixedFeature, Opening, RoomShape, Socket } from './schema';

const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const room = { shape: rect, ceilingMm: 2400, openings: [] as ReturnType<typeof newOpening>[] };

describe('ROOM-08 drag to place', () => {
  it('ROOM-08.1 finds the nearest wall and how far along it a point is', () => {
    expect(nearestWall(rect, [4100, -1000])).toEqual({ wall: 1, alongMm: 1000 });
    expect(nearestWall(rect, [2000, -50])).toEqual({ wall: 0, alongMm: 2000 });
  });

  it('ROOM-08.4 snaps to 10 mm and never runs past the ends of the wall', () => {
    expect(snap(1234)).toBe(1230);
    expect(placeOnWall(4200, 900, 1000)).toBe(550);
    expect(placeOnWall(4200, 900, 0)).toBe(0);
    expect(placeOnWall(4200, 900, 99999)).toBe(3300);
    expect(placeOnWall(500, 900, 100)).toBe(0);
  });

  it('ROOM-08.3 keeps ceiling items inside the room', () => {
    expect(placeOnCeiling(rect, [9999, 9999])).toEqual({ alongMm: 4200, outMm: 0 });
    const inside = placeOnCeiling(rect, [2104, -1796]);
    expect(inside).toEqual({ alongMm: 2100, outMm: 1800 });
    expect(ceilingPoint(rect, 2100, 1800)).toEqual([2100, -1800]);
  });
});

describe('OPEN-04 opening rules', () => {
  it('OPEN-04.1 explains an opening that runs past the wall end, above the ceiling, or overlaps another', () => {
    const door = { ...newOpening('d', 'door', rect), fromCornerMm: 3500 };
    expect(openingProblem(room, door)).toMatch(/past the end/);
    const tall = { ...newOpening('w', 'window', rect), sillMm: 1500, heightMm: 1200 };
    expect(openingProblem(room, tall)).toMatch(/taller than the ceiling/);
    const a = newOpening('a', 'window', rect);
    const b = { ...newOpening('b', 'window', rect), fromCornerMm: a.fromCornerMm + 100 };
    expect(openingProblem({ ...room, openings: [a, b] }, b)).toMatch(/overlaps the window/);
    expect(openingProblem({ ...room, openings: [a] }, a)).toBeNull();
  });

  it('OPEN-01.1 a door 300 mm from a corner sits exactly 300 mm from that corner', () => {
    const door = newOpening('d', 'door', rect);
    expect(door.fromCornerMm).toBe(300);
    expect(walls(rect)[door.wall]!.index).toBe(2);
  });
});

describe('SOCK-01 sockets and lights', () => {
  it('puts a new light point in the middle of the ceiling', () => {
    const light = newSocket('l', 'light', { shape: rect, type: 'living' });
    expect(light.place).toEqual({ on: 'ceiling', alongMm: 2100, outMm: 1800 });
  });
  it('ROOM-00.3 kitchen sockets start at worktop height', () => {
    const s = newSocket('s', 'power', { shape: rect, type: 'kitchen' });
    expect(s.place.on === 'wall' && s.place.fromFloorMm).toBe(1100);
  });
});

describe('ROOM-08 drag to place', () => {
  const base = { shape: { kind: 'rectangle' as const, lengthMm: 4000, widthMm: 3000 }, openings: [] as Opening[], fixed: [] as FixedFeature[], sockets: [] as Socket[] };

  it('ROOM-08.1 a door dragged near another wall slides onto that wall, centred under the pointer', () => {
    const room = { ...base, openings: [newOpening('d', 'door', base.shape)] };
    // Wall D is the left wall (x = 0), running bottom to top. A point just inside it, 1000 mm up from the bottom.
    const moved = dragItemTo(room, { kind: 'opening', id: 'd' }, [50, -2000]);
    expect(moved.openings[0]).toMatchObject({ wall: 3, fromCornerMm: 1000 - 450 });
  });

  it('ROOM-08.4 a dragged window snaps to 10 mm and never runs past the end of its wall', () => {
    const room = { ...base, openings: [newOpening('w', 'window', base.shape)] };
    expect(dragItemTo(room, { kind: 'opening', id: 'w' }, [1234, -20]).openings[0]!.fromCornerMm).toBe(480);
    expect(dragItemTo(room, { kind: 'opening', id: 'w' }, [3900, -20]).openings[0]!.fromCornerMm).toBe(2500);
  });

  it('ROOM-08.3 a ceiling light drags anywhere inside the room, but not outside it', () => {
    const room = { ...base, sockets: [newSocket('l', 'light', { shape: base.shape, type: 'living' })] };
    expect(dragItemTo(room, { kind: 'socket', id: 'l' }, [1003, -1497]).sockets[0]!.place).toEqual({ on: 'ceiling', alongMm: 1000, outMm: 1500 });
    expect(dragItemTo(room, { kind: 'socket', id: 'l' }, [9000, 500]).sockets[0]!.place).toEqual({ on: 'ceiling', alongMm: 4000, outMm: 0 });
  });

  it('ROOM-08.1 a wall socket keeps its height when dragged', () => {
    const room = { ...base, sockets: [newSocket('s', 'power', { shape: base.shape, type: 'kitchen' })] };
    const moved = dragItemTo(room, { kind: 'socket', id: 's' }, [2000, -2990]);
    expect(moved.sockets[0]!.place).toEqual({ on: 'wall', wall: 2, fromCornerMm: 2000, fromFloorMm: 1100 });
  });

  it('FIX-01.2 locked items report as locked', () => {
    const room = { ...base, fixed: [{ ...newFixed('f', 'radiator', base.shape), locked: true }] };
    expect(isLocked(room, { kind: 'fixed', id: 'f' })).toBe(true);
    expect(findItem(room, { kind: 'fixed', id: 'nope' })).toBeNull();
  });
});

describe('new items never hide each other', () => {
  const shape: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
  it('a second door, feature or socket starts at the next free spot on the wall', () => {
    const first = newOpening('a', 'door', shape);
    const second = newOpening('b', 'door', shape, { openings: [first] });
    expect(second.fromCornerMm).toBeGreaterThanOrEqual(first.fromCornerMm + first.widthMm);
    const rad = newFixed('r', 'radiator', shape);
    expect(newFixed('c', 'column', shape, { fixed: [rad] }).fromCornerMm).toBe(1000);
    const s1 = newSocket('s1', 'power', { shape, type: 'living' });
    const s2 = newSocket('s2', 'switch', { shape, type: 'living', sockets: [s1] });
    expect(s2.place).toMatchObject({ on: 'wall', fromCornerMm: 700 });
    const l1 = newSocket('l1', 'light', { shape, type: 'living' });
    expect(newSocket('l2', 'light', { shape, type: 'living', sockets: [l1] }).place).toEqual({ on: 'ceiling', alongMm: 2700, outMm: 1800 });
  });
  it('freeSpot wraps round to the start of the wall when the far end is full', () => {
    expect(freeSpot(3000, 1000, 4000, [[2900, 4000]])).toBe(0);
  });
});

describe('ROOM-08.2 dragging on a wall in 3D', () => {
  const shape: RoomShape = { kind: 'rectangle', lengthMm: 4000, widthMm: 3000 };
  const base = { shape, ceilingMm: 2400, openings: [] as Opening[], fixed: [] as FixedFeature[], sockets: [] as Socket[] };
  it('a window moves along its wall and up and down; its middle follows the pointer', () => {
    const room = { ...base, openings: [newOpening('w', 'window', shape)] };
    const moved = dragOnWallTo(room, { kind: 'opening', id: 'w' }, 1000, 1700).openings[0]!;
    expect(moved).toMatchObject({ wall: 0, fromCornerMm: 250, sillMm: 1100 });
    // Never above the ceiling or below the floor.
    expect(dragOnWallTo(room, { kind: 'opening', id: 'w' }, 1000, 9000).openings[0]!.sillMm).toBe(1200);
    expect(dragOnWallTo(room, { kind: 'opening', id: 'w' }, 1000, -500).openings[0]!.sillMm).toBe(0);
  });
  it('doors stay on the floor', () => {
    const room = { ...base, openings: [newOpening('d', 'door', shape)] };
    expect(dragOnWallTo(room, { kind: 'opening', id: 'd' }, 1000, 1800).openings[0]).toMatchObject({ fromCornerMm: 550, sillMm: 0 });
  });
  it('a socket changes its height; a column keeps standing on the floor', () => {
    const room = { ...base, sockets: [newSocket('s', 'power', { shape, type: 'living' })], fixed: [newFixed('c', 'column', shape)] };
    expect(dragOnWallTo(room, { kind: 'socket', id: 's' }, 1234, 1103).sockets[0]!.place).toMatchObject({ fromCornerMm: 1230, fromFloorMm: 1100 });
    expect(dragOnWallTo(room, { kind: 'fixed', id: 'c' }, 1000, 1800).fixed[0]).toMatchObject({ fromCornerMm: 800, fromFloorMm: 0 });
  });
  it('VIEW-02.2 knows which wall an item is on', () => {
    const room = { ...base, sockets: [newSocket('l', 'light', { shape, type: 'living' })], openings: [newOpening('d', 'door', shape)] };
    expect(itemWall(room, { kind: 'opening', id: 'd' })).toBe(2);
    expect(itemWall(room, { kind: 'socket', id: 'l' })).toBeNull();
  });
});

describe('FIX-01.3 beams anywhere on the ceiling', () => {
  const shape: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
  const beam = { ...newFixed('b', 'beam', shape), widthMm: 3000 };
  const ref = { kind: 'fixed' as const, id: 'b' };
  const room = { shape, ceilingMm: 2400, openings: [] as Opening[], fixed: [beam], sockets: [] as Socket[] };
  it('a new beam starts against its wall; dragged to the middle of the room it stays there, still running the same way', () => {
    expect(beam).toMatchObject({ wall: 1, outMm: 0 });
    const moved = dragItemTo(room, ref, [2100, -1800]);
    expect(moved.fixed[0]).toMatchObject({ wall: 1, fromCornerMm: 300, outMm: 1950 });
    expect(fixedCentre(shape, moved.fixed[0]!)).toEqual([2100, -1800]);
    // The same in 3D, where a beam is dragged on the ceiling, not on its wall.
    expect(itemWall(room, ref)).toBeNull();
  });
  it('never goes through a wall, snaps to 10 mm, and a beam as long as the room only moves sideways', () => {
    expect(dragItemTo(room, ref, [-9999, -1804]).fixed[0]).toMatchObject({ wall: 1, fromCornerMm: 300, outMm: 3900 });
    expect(dragItemTo(room, ref, [9999, 9999]).fixed[0]).toMatchObject({ wall: 1, fromCornerMm: 0, outMm: 0 });
    const long = { ...room, fixed: [{ ...beam, widthMm: 3600 }] };
    expect(dragItemTo(long, ref, [1003, -900]).fixed[0]).toMatchObject({ fromCornerMm: 0, outMm: 3050 });
  });
  it('in an L-shaped room it reaches both legs', () => {
    const l: RoomShape = { kind: 'l-shape', wallsMm: [3000, 2000, 2000, 2000, 5000, 4000] };
    // Wall D (index 3) runs down the short leg only; the far leg is reached along wall F or B.
    const b = { ...beam, wall: 3, widthMm: 1500 };
    const placed = dragItemTo({ ...room, shape: l, fixed: [b] }, ref, [1000, -1000]).fixed[0]!;
    expect(placed.wall).not.toBe(3);
    expect(fixedCentre(l, placed)).toEqual([1000, -1000]);
    // Where wall D does reach, it keeps running along wall D.
    expect(dragItemTo({ ...room, shape: l, fixed: [b] }, ref, [4000, -3000]).fixed[0]).toMatchObject({ wall: 3 });
  });
  it('other fixed features still slide along the walls', () => {
    const cupboard = newFixed('b', 'cupboard', shape);
    expect(dragItemTo({ ...room, fixed: [cupboard] }, ref, [2100, -1700]).fixed[0]).toMatchObject({ outMm: 0 });
  });
});

describe('ROOM-08.7 clicking a wall picks it', () => {
  const shape: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 2000 };
  const at = { shape, ceilingMm: 2400, openings: [] as Opening[], fixed: [] as FixedFeature[], sockets: [] as Socket[] };
  it('moves a feature to the wall, never past its end, keeping its height', () => {
    const cupboard = { ...newFixed('f', 'cupboard', shape), wall: 0, fromCornerMm: 2000 };
    expect(moveToWall({ ...at, fixed: [cupboard] }, { kind: 'fixed', id: 'f' }, 1).fixed[0]).toEqual({ ...cupboard, wall: 1, fromCornerMm: 200 });
    const switch1 = newSocket('s', 'switch', { shape, type: 'living' });
    expect(moveToWall({ ...at, sockets: [switch1] }, { kind: 'socket', id: 's' }, 0).sockets[0]!.place).toMatchObject({ on: 'wall', wall: 0, fromFloorMm: 1200 });
    const window = newOpening('w', 'window', shape);
    expect(moveToWall({ ...at, openings: [window] }, { kind: 'opening', id: 'w' }, 2).openings[0]).toMatchObject({ wall: 2, sillMm: 900 });
  });
  it('leaves ceiling lights alone; a beam out in the room turns on the spot, one against a wall moves over', () => {
    const light = newSocket('l', 'light', { shape, type: 'living' });
    expect(moveToWall({ ...at, sockets: [light] }, { kind: 'socket', id: 'l' }, 1).sockets[0]).toBe(light);
    const beam = { ...newFixed('b', 'beam', shape), widthMm: 1000 };
    const free = { ...beam, wall: 1, fromCornerMm: 500, outMm: 1950 };
    const turned = moveToWall({ ...at, fixed: [free] }, { kind: 'fixed', id: 'b' }, 0).fixed[0]!;
    expect(turned.wall).toBe(0);
    expect(fixedCentre(shape, turned)).toEqual(fixedCentre(shape, free));
    expect(moveToWall({ ...at, fixed: [beam] }, { kind: 'fixed', id: 'b' }, 0).fixed[0]).toMatchObject({ wall: 0, outMm: 0 });
  });
  it('a wall picked first is where the next thing starts', () => {
    expect(newFixed('f', 'radiator', shape, {}, 3).wall).toBe(3);
    expect(newOpening('d', 'door', shape, {}, 1).wall).toBe(1);
    expect(newOpening('w', 'window', shape, {}, 2)).toMatchObject({ wall: 2, fromCornerMm: 1350 });
    expect(newSocket('s', 'power', { shape, type: 'living' }, 0).place).toMatchObject({ wall: 0 });
    expect(newSocket('l', 'light', { shape, type: 'living' }, 3).place).toMatchObject({ on: 'wall', wall: 3, fromFloorMm: 1800 });
  });
});
