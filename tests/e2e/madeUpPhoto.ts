import { deflateSync } from 'node:zlib';
import { onWall, walls } from '../../src/core/room/geometry';
import { axes, type PhotoCamera } from '../../src/core/photo/match';
import type { RoomForPhotos } from '../../src/core/photo/spots';

// A photo of an invented room, painted dot by dot, so that no real home is needed for the tests.
// Everything outside the room is the colour of a hallway.

type Rgb = [number, number, number];
export const HALLWAY: Rgb = [120, 116, 110];
const WALLS: Rgb[] = [[214, 206, 192], [196, 186, 170], [226, 220, 208], [206, 198, 184]], FLOOR: Rgb = [150, 112, 78], CEILING: Rgb = [240, 238, 232], DOOR: Rgb = [96, 74, 56];

/** `thing` is something red in the way, as shares of the photo: left, top, right, bottom. */
export function madeUpPhoto(room: RoomForPhotos, camera: PhotoCamera, width: number, height: number, thing?: readonly [number, number, number, number]): Buffer {
  const { forward, right, up } = axes(camera), ws = walls(room.shape), [ex, ey, ez] = camera.at, h = room.ceilingMm;
  const raw = Buffer.alloc(height * (1 + width * 3));
  const seen = (dx: number, dy: number, dz: number): Rgb => {
    let near = Infinity, colour = HALLWAY;
    for (const w of ws) {
      const facing = dx * w.inward[0] + dy * w.inward[1];
      if (facing >= 0) continue; // the back of a wall: seen from outside it is not drawn
      const t = ((w.start[0] - ex) * w.inward[0] + (w.start[1] - ey) * w.inward[1]) / facing;
      if (t <= 0 || t >= near) continue;
      const x = ex + dx * t, y = ey + dy * t, z = ez + dz * t, one = onWall(w, 1), along = (x - w.start[0]) * (one[0] - w.start[0]) + (y - w.start[1]) * (one[1] - w.start[1]);
      if (along < 0 || along > w.lengthMm || z < 0 || z > h) continue;
      near = t;
      colour = room.openings.some((o) => o.wall === w.index && along > o.fromCornerMm && along < o.fromCornerMm + o.widthMm && z < o.heightMm) ? DOOR : WALLS[w.index]!;
    }
    for (const [z, c] of [[0, FLOOR], [h, CEILING]] as const) {
      const t = (z - ez) / dz;
      if (t > 0 && t < near && ws.every((w) => (ex + dx * t - w.start[0]) * w.inward[0] + (ey + dy * t - w.start[1]) * w.inward[1] > 0) && ex + dx * t > 0) { near = t; colour = c; }
    }
    return colour;
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const a = (x + 0.5 - width / 2) / camera.focalPx, b = (height / 2 - y - 0.5) / camera.focalPx;
    const red = thing && x >= thing[0] * width && x < thing[2] * width && y >= thing[1] * height && y < thing[3] * height;
    raw.set(red ? [210, 40, 40] : seen(...([0, 1, 2].map((i) => forward[i]! + right[i]! * a + up[i]! * b) as Rgb)), y * (1 + width * 3) + 1 + x * 3);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); out.set(body, 4);
  let crc = ~0;
  for (const v of body) { crc ^= v; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  out.writeUInt32BE(~crc >>> 0, body.length + 4);
  return out;
}
