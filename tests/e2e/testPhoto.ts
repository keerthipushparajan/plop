import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// A made-up "photo taken at home" for journey tests: a wall with light and shade, a wooden floor,
// a green vase in the middle and a red pot beside it. Written as a real PNG with plain Node.

type Rgb = [number, number, number];

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf: Buffer) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
}

/** A PNG of `w` by `h` pixels coloured by `colour(x, y)`. */
export function png(w: number, h: number, colour: (x: number, y: number) => Rgb): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) raw.set(colour(x, y), y * (w * 3 + 1) + 1 + x * 3);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Shares of the photo's width and height where things are. */
export const BUSY = { vase: [0.5, 0.45], pot: [0.76, 0.6], wall: [0.12, 0.15] } as const;

/** Writes the busy photo (300 by 400 pixels) to `path`. */
export function writeBusyPhoto(path: string): void {
  const w = 300, h = 400;
  writeFileSync(path, png(w, h, (x, y) => {
    const u = x / w, v = y / h;
    if (u > 0.38 && u < 0.62 && v > 0.25 && v < 0.75) return v > 0.43 && v < 0.48 ? [190, 150, 60] : [46, 92, 64];
    if (u > 0.68 && u < 0.84 && v > 0.45 && v < 0.74) return [200, 60, 50];
    if (v < 0.62) { const s = 225 - u * 40; return [s, s - 10, s - 25]; }
    return (Math.floor(y / 12) % 2) ? [160, 118, 80] : [132, 94, 62];
  }));
}
