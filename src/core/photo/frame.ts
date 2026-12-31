import { floorOutline, onWall, outline, walls, type Point } from '../room/geometry';
import { sideOf } from '../reveal/view';
import { axes, onPhoto, type PhotoCamera, type Place } from './match';
import type { RoomForPhotos } from './spots';
import type { Size } from './check';

// PHOTO-01.6: a photo taken from outside looks in through an open side, a doorway or an archway.
// Only what is seen through it gets the design. The frame is a shape on the photo, in shares of
// its width and height.

export type Frame = [number, number][];

/** True when something of the home stands between the camera and the room. */
export const takenFromOutside = (room: RoomForPhotos, camera: PhotoCamera) => sideOf(room, camera.at) === 'outside';

/** plop.'s first guess: the edge of the open side or doorway the camera looks through, or else the whole photo. */
export function guessFrame(room: RoomForPhotos, camera: PhotoCamera, size: Size): Frame {
  const whole: Frame = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const floor = floorOutline(room.shape), h = room.ceilingMm, { forward } = axes(camera);
  const eye: Point = [camera.at[0], camera.at[1]], way: Point = [forward[0], forward[1]];
  // The first edge of the room straight ahead.
  let near = Infinity, edge = -1, along = 0;
  floor.forEach((a, i) => {
    const b = floor[(i + 1) % floor.length]!, ex = b[0] - a[0], ey = b[1] - a[1], d = way[0] * ey - way[1] * ex;
    if (Math.abs(d) < 1e-9) return;
    const t = ((a[0] - eye[0]) * ey - (a[1] - eye[1]) * ex) / d, u = ((a[0] - eye[0]) * way[1] - (a[1] - eye[1]) * way[0]) / d;
    if (t > 0 && u >= 0 && u <= 1 && t < near) { near = t; edge = i; along = u; }
  });
  if (edge < 0) return whole;
  let quad: Place[];
  if (outline(room.shape).gapMm > 0.5 && edge === floor.length - 1) {
    const a = floor[edge]!, b = floor[0]!;
    quad = [[a[0], a[1], 0], [a[0], a[1], h], [b[0], b[1], h], [b[0], b[1], 0]];
  } else {
    const w = walls(room.shape)[edge]!, t = along * w.lengthMm;
    const through = room.openings.filter((o) => o.wall === edge && o.kind !== 'window' && !o.hidden).sort((p, q) => Math.abs(p.fromCornerMm + p.widthMm / 2 - t) - Math.abs(q.fromCornerMm + q.widthMm / 2 - t))[0];
    if (!through) return whole;
    const a = onWall(w, through.fromCornerMm), b = onWall(w, through.fromCornerMm + through.widthMm), z = through.heightMm;
    quad = [[a[0], a[1], 0], [a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], 0]];
  }
  const shape = clip(inFront(quad, camera).map((p) => onPhoto(camera, size, p)!).map(([x, y]) => [x / size.width, y / size.height] as [number, number]));
  return shape.length >= 3 ? shape : whole;
}

/** Cuts off what is behind the camera. */
function inFront(quad: readonly Place[], camera: PhotoCamera): Place[] {
  const { forward } = axes(camera), deep = (p: Place) => forward[0] * (p[0] - camera.at[0]) + forward[1] * (p[1] - camera.at[1]) + forward[2] * (p[2] - camera.at[2]) - 20;
  return cut(quad, deep, (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] as Place);
}
/** Cuts a shape to the photo's own edges. */
function clip(shape: Frame): Frame {
  const mix = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  return [(p: [number, number]) => p[0], (p: [number, number]) => 1 - p[0], (p: [number, number]) => p[1], (p: [number, number]) => 1 - p[1]].reduce<Frame>((s, inside) => cut(s, inside, mix), shape);
}
/** Keeps the part of a closed shape where `inside` is not below 0. */
function cut<P>(shape: readonly P[], inside: (p: P) => number, mix: (a: P, b: P, k: number) => P): P[] {
  return shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length]!, da = inside(a), db = inside(b), out = da >= 0 ? [a] : [];
    return da >= 0 !== db >= 0 ? [...out, mix(a, b, da / (da - db))] : out;
  });
}

/** How much of every dot lies inside the frame, 0 to 1, with smooth edges. */
export function frameMask(frame: Frame | null, w: number, h: number): Float32Array {
  const mask = new Float32Array(w * h);
  if (!frame) return mask.fill(1);
  const ROWS = 4;
  for (let y = 0; y < h; y++) for (let s = 0; s < ROWS; s++) {
    const yy = (y + (s + 0.5) / ROWS) / h, cross: number[] = [];
    frame.forEach((a, i) => { const b = frame[(i + 1) % frame.length]!; if (a[1] <= yy !== b[1] <= yy) cross.push((a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) * w); });
    cross.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cross.length; i += 2) {
      const from = Math.max(0, cross[i]!), to = Math.min(w, cross[i + 1]!);
      for (let x = Math.floor(from); x < to; x++) mask[y * w + x]! += Math.max(0, Math.min(to, x + 1) - Math.max(from, x)) / ROWS;
    }
  }
  return mask;
}
