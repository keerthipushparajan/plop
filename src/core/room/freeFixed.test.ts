import { describe, expect, it } from 'vitest';
import { centreBeam, dragColumn, placeColumn } from './freeFixed';
import { walls, type Point } from './geometry';
import { dragItemTo, fixedCentre, itemWall, moveToWall, newFixed } from './items';
import { footprintCorners } from './products';
import type { FixedFeature, Opening, RoomShape, Socket } from './schema';

const rect: RoomShape = { kind: 'rectangle', lengthMm: 4200, widthMm: 3600 };
const l: RoomShape = { kind: 'l-shape', wallsMm: [3000, 2000, 2000, 2000, 5000, 4000] };
const column = (over: Partial<FixedFeature> = {}): FixedFeature => ({ ...newFixed('c', 'column', rect), ...over });
const ref = { kind: 'fixed' as const, id: 'c' };
const roomWith = (shape: RoomShape, f: FixedFeature) => ({ shape, ceilingMm: 2400, openings: [] as Opening[], fixed: [f], sockets: [] as Socket[] });
const near = (p: Point | null, q: Point, by = 1) => { expect(Math.hypot(p![0] - q[0], p![1] - q[1])).toBeLessThanOrEqual(by); };

describe('FIX-01.4 columns anywhere in the room', () => {
  it('starts against its wall as before, and drags to the middle of the room', () => {
    const start = column();
    expect(start).toMatchObject({ wall: 1, outMm: 0 });
    const moved = dragItemTo(roomWith(rect, start), ref, [2100, -1800]).fixed[0]!;
    expect(moved).toMatchObject({ wall: 1, fromCornerMm: 1600, outMm: 1900 });
    expect(fixedCentre(rect, moved)).toEqual([2100, -1800]);
    expect(itemWall(roomWith(rect, moved), ref)).toBeNull();
  });
  it('stops at every wall, and takes the opposite wall over when it stands flush against it', () => {
    expect(dragColumn(rect, column(), [9999, -1800])).toMatchObject({ wall: 1, outMm: 0 });
    expect(dragColumn(rect, column(), [-9999, -1800])).toMatchObject({ wall: 3, outMm: 0, fromCornerMm: 1600 });
    near(fixedCentre(rect, dragColumn(rect, column(), [2100, 9999])), [2100, -200]);
    near(fixedCentre(rect, dragColumn(rect, column(), [2100, -9999])), [2100, -3400]);
  });
  it('goes flush when dragged close to a wall, in rooms of odd sizes too, but a typed gap is kept', () => {
    const odd: RoomShape = { kind: 'rectangle', lengthMm: 4203, widthMm: 3607 };
    expect(dragColumn(odd, column(), [4203 - 260, -1800]).outMm).toBe(0);
    expect(dragColumn(odd, column(), [270, -1800])).toMatchObject({ wall: 3, outMm: 0 });
    near(fixedCentre(odd, dragColumn(odd, column(), [2100, -3607 + 280])), [2100, -3607 + 200], 5);
    const typed = column({ outMm: 50 });
    expect(placeColumn(rect, typed, fixedCentre(rect, typed)!)).toEqual(typed);
    // Typed too far, it stops at the opposite wall, still measured from the wall that was picked.
    expect(placeColumn(rect, typed, [-5000, -200])).toMatchObject({ wall: 1, outMm: 3800 });
    const atD = dragColumn(rect, column(), [-9999, -1800]);
    expect(moveToWall(roomWith(rect, { ...atD, outMm: 10 }), ref, 1).fixed[0]!.wall).toBe(1);
  });
  it('a long column is never turned by dragging it, only by choosing another wall', () => {
    const long = column({ widthMm: 1000, depthMm: 200 });
    for (const p of [[2100, 9999], [2100, -9999], [-9999, 9999], [300, -300], [2000, -1700]] as Point[]) {
      expect([1, 3]).toContain(dragColumn(rect, long, p).wall);
    }
    const out = { ...long, fromCornerMm: 1000, outMm: 1500 };
    const turned = moveToWall(roomWith(rect, out), ref, 0).fixed[0]!;
    expect(turned.wall).toBe(0);
    near(fixedCentre(rect, turned), fixedCentre(rect, out)!);
  });
  it('reaches both legs of an L and never stands in the part cut out of it', () => {
    const c = column({ wall: 3 });
    near(fixedCentre(l, dragColumn(l, c, [1000, -1000])), [1000, -1000]);
    near(fixedCentre(l, dragColumn(l, c, [4000, -3000])), [4000, -3000]);
    for (let x = 0; x <= 5000; x += 250) for (let y = 0; y >= -4000; y -= 250) {
      const f = dragColumn(l, c, [x, y]);
      const [cx, cy] = fixedCentre(l, f)!;
      const w = walls(l)[f.wall]!;
      for (const p of footprintCorners([cx, cy], (Math.atan2(w.along[1], w.along[0]) * 180) / Math.PI, { widthMm: f.widthMm, depthMm: f.depthMm, round: false })) {
        const inside = p[0] >= -1 && p[1] >= -4001 && p[1] <= 1 && p[0] <= 5001 && !(p[0] > 3001 && p[1] > -1999);
        expect(inside, `${x},${y} -> ${p.join(',')}`).toBe(true);
      }
    }
  });
});

describe('FIX-01.5 Centre it', () => {
  const beam = { ...newFixed('b', 'beam', rect), widthMm: 3000 };
  it('puts a beam in the middle of the ceiling both ways', () => {
    const c = centreBeam(rect, beam);
    expect(c).toMatchObject({ wall: 1, fromCornerMm: 300, outMm: 1950 });
    expect(fixedCentre(rect, c)).toEqual([2100, -1800]);
    expect(centreBeam(rect, c)).toEqual(c);
  });
  it('odd sizes stay exact, and a beam longer or wider than the room starts at the wall', () => {
    expect(centreBeam({ kind: 'rectangle', lengthMm: 4205, widthMm: 3605 }, beam)).toMatchObject({ fromCornerMm: 302.5, outMm: 1952.5 });
    expect(centreBeam(rect, { ...beam, widthMm: 5000, depthMm: 6000 })).toMatchObject({ fromCornerMm: 0, outMm: 0 });
  });
  it('in an L it measures to the wall it actually faces', () => {
    // Wall D runs down the short leg, opposite wall F: 5000 across or less, never into the cut-out part.
    const c = centreBeam(l, { ...beam, wall: 0, widthMm: 1000 });
    expect(fixedCentre(l, c)).toEqual([1500, -2000]);
    expect(fixedCentre(l, centreBeam(l, { ...beam, wall: 2, widthMm: 1000 }))).toEqual([4000, -3000]);
  });
  it('with an open side opposite, it measures to the edge of the floor', () => {
    const open: RoomShape = { kind: 'walls', drawn: false, openSide: true, walls: [{ lengthMm: 3000, cornerDeg: 90 }, { lengthMm: 2000, cornerDeg: 90 }, { lengthMm: 3000, cornerDeg: 90 }] };
    expect(centreBeam(open, { ...beam, wall: 1, widthMm: 1000, outMm: 0 })).toMatchObject({ fromCornerMm: 500, outMm: 1350 });
  });
});
