import { frameMask, type Frame } from './frame';

// REND-03.4: puts the picture into the photo. Whatever the design doesn't change (a floor with no
// new finish, the real door, everything outside the room) stays the photo itself, with the new
// things' shadows on it; what is new takes on the photo's own light and dark areas.

/** What the picture maker knows for every dot of its picture (w by h). */
export interface Layers {
  w: number;
  h: number;
  /** RGBA bytes. */
  picture: Uint8ClampedArray;
  /** How much of the dot is something new, 0 to 1; the rest stays the photo. */
  fresh: Float32Array;
  /** Light falling there with the new things in the room, and without them. */
  light: Float32Array;
  bare: Float32Array;
}
export interface Pixels { w: number; h: number; data: Uint8ClampedArray }

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Blurs in place with three quick passes, close to a real soft blur of this radius. */
export function blur(a: Float32Array, w: number, h: number, radius: number): Float32Array {
  const r = Math.max(1, Math.round(radius)), line = new Float32Array(Math.max(w, h));
  const run = (start: number, step: number, n: number) => {
    let sum = 0;
    const at = (i: number) => a[start + Math.min(n - 1, Math.max(0, i)) * step]!;
    for (let i = -r; i <= r; i++) sum += at(i);
    for (let i = 0; i < n; i++) { line[i] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    for (let i = 0; i < n; i++) a[start + i * step] = line[i]!;
  };
  for (let pass = 0; pass < 3; pass++) { for (let y = 0; y < h; y++) run(y * w, 1, w); for (let x = 0; x < w; x++) run(x, w, h); }
  return a;
}

export function blendIntoPhoto(photo: Pixels, layers: Layers, frame: Frame | null): Uint8ClampedArray {
  const { w, h, fresh, light, bare } = layers, n = w * h, small = shrink(photo, w, h);
  // The photo's broad light and dark areas, only where something new goes.
  const inside = frameMask(frame, w, h), weight = new Float32Array(n), soft = new Float32Array(n);
  for (let i = 0; i < n; i++) { weight[i] = inside[i]! * fresh[i]!; soft[i] = weight[i]! * small[i]!; }
  const size = Math.max(w, h) * 0.027, drawn = weight.slice();
  blur(weight, w, h, size); blur(soft, w, h, size);
  const seen: number[] = [];
  for (let i = 0; i < n; i++) { soft[i] = soft[i]! / (weight[i]! + 1e-4); if (drawn[i]! > 0.5 && i % 7 === 0) seen.push(soft[i]!); }
  seen.sort((a, b) => a - b);
  const typical = seen[Math.floor(seen.length * 0.72)] ?? 1;
  const shade = Float32Array.from(soft, (s) => Math.min(1.12, Math.max(0.12, s / typical)) ** 0.75);
  // Shadows (and a little reflected light) the new things put on what stays.
  const shadow = new Float32Array(n);
  for (let i = 0; i < n; i++) shadow[i] = bare[i]! > 1e-6 && light[i]! > 0 ? Math.min(1.08, Math.max(0.3, light[i]! / bare[i]!)) : 1;
  blur(shadow, w, h, 1);
  const clean = cleanEdges(layers);

  const out = new Uint8ClampedArray(photo.w * photo.h * 4), mask = frameMask(frame, photo.w, photo.h);
  for (let y = 0; y < photo.h; y++) for (let x = 0; x < photo.w; x++) {
    const o = y * photo.w + x, o4 = o * 4, m = mask[o]!;
    out[o4 + 3] = 255;
    if (m <= 0) { for (let k = 0; k < 3; k++) out[o4 + k] = photo.data[o4 + k]!; continue; }
    const X = Math.min(w - 1.001, Math.max(0, ((x + 0.5) * w) / photo.w - 0.5)), Y = Math.min(h - 1.001, Math.max(0, ((y + 0.5) * h) / photo.h - 0.5));
    const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, a = y0 * w + x0;
    const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
    const pick = (f: Float32Array) => f[a]! * wa + f[a + 1]! * wb + f[a + w]! * wc + f[a + w + 1]! * wd;
    const on = Math.min(1, pick(fresh)) * m, dim = 1 + (pick(shadow) - 1) * m, lit = pick(shade);
    for (let k = 0; k < 3; k++) {
      const fromPicture = LINEAR[clean[a * 4 + k]!]! * wa + LINEAR[clean[(a + 1) * 4 + k]!]! * wb + LINEAR[clean[(a + w) * 4 + k]!]! * wc + LINEAR[clean[(a + w + 1) * 4 + k]!]! * wd;
      const v = fromPicture * lit * on + LINEAR[photo.data[o4 + k]!]! * dim * (1 - on);
      out[o4 + k] = 255 * Math.min(1, v) ** (1 / 2.2);
    }
  }
  return out;
}

/** The photo's brightness (linear) at the picture's size. */
function shrink(photo: Pixels, w: number, h: number): Float32Array {
  const sum = new Float32Array(w * h), count = new Float32Array(w * h);
  for (let y = 0; y < photo.h; y++) {
    const row = Math.min(h - 1, Math.floor((y * h) / photo.h)) * w;
    for (let x = 0; x < photo.w; x++) {
      const i = row + Math.min(w - 1, Math.floor((x * w) / photo.w)), p = (y * photo.w + x) * 4;
      sum[i]! += lum(LINEAR[photo.data[p]!]!, LINEAR[photo.data[p + 1]!]!, LINEAR[photo.data[p + 2]!]!); count[i]!++;
    }
  }
  // A photo smaller than the picture leaves gaps: they take the dot to their left.
  for (let i = 0; i < sum.length; i++) sum[i] = count[i]! ? sum[i]! / count[i]! : (sum[i - 1] ?? 0);
  return sum;
}

/** Dots on the border of something new also hold a bit of what is behind it: they take their colour from the new thing beside them. */
function cleanEdges({ w, h, picture, fresh }: Layers): Uint8ClampedArray {
  const out = picture.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (fresh[i]! > 0.98) continue;
    let best = fresh[i]!, from = i;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const j = yy * w + xx;
      if (fresh[j]! > best) { best = fresh[j]!; from = j; }
    }
    for (let k = 0; k < 3; k++) out[i * 4 + k] = picture[from * 4 + k]!;
  }
  return out;
}
