import type { Tally } from './trace';
import type { Rgb } from './scene';

// REND-04.2: from what the tracer added up to a finished picture. First the leftover grain is
// smoothed (only the light, never the colours and patterns of things), then the picture is
// developed as a camera would: exposed for the light in the room, so a paint keeps its true colour.

const lum = (a: Float32Array, i: number) => 0.2126 * a[i]! + 0.7152 * a[i + 1]! + 0.0722 * a[i + 2]!;

/** Smooths `data` (three numbers per dot) in place, never across edges, corners or shadows' own borders. */
export function smooth(data: Float32Array, w: number, h: number, normal: Float32Array, depth: Float32Array, cover: Float32Array, square: Float32Array | null, passes: number, hold = 4): void {
  const n = w * h;
  let from = data, to: Float32Array = new Float32Array(data.length);
  let vary: Float32Array = new Float32Array(n), varyTo: Float32Array = new Float32Array(n);
  // How grainy each dot is: from its own rays, or (when not known) from its neighbours.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (square) vary[i] = square[i]!;
    else {
      let s = 0, s2 = 0, k = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const xx = x + a, yy = y + b;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const l = lum(from, (yy * w + xx) * 3); s += l; s2 += l * l; k++;
      }
      vary[i] = Math.max(0, s2 / k - (s / k) ** 2);
    }
  }
  const slope = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, d = depth[i]!;
    const side = (j: number, k: number) => Math.min(Math.abs(depth[j]! - d), Math.abs(depth[k]! - d));
    slope[i] = Math.max(side(y * w + Math.max(0, x - 1), y * w + Math.min(w - 1, x + 1)), side(Math.max(0, y - 1) * w + x, Math.min(h - 1, y + 1) * w + x));
  }
  const KERNEL = [3 / 8, 1 / 4, 1 / 16];
  for (let pass = 0; pass < passes; pass++) {
    const step = 1 << pass;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, i3 = i * 3;
      if (cover[i]! <= 0) { to[i3] = from[i3]!; to[i3 + 1] = from[i3 + 1]!; to[i3 + 2] = from[i3 + 2]!; continue; }
      // The grain, averaged with the neighbours' so one lucky dot isn't trusted too much.
      let v = 0, vw = 0, near = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const xx = x + a, yy = y + b;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const k = a === 0 && b === 0 ? 4 : a === 0 || b === 0 ? 2 : 1;
        v += k * vary[yy * w + xx]!; vw += k; near += k * lum(from, (yy * w + xx) * 3);
      }
      const l0 = lum(from, i3), tolerance = 1 / (hold * Math.sqrt(v / vw) + 1e-5 + (near / vw) * 0.12);
      const nx = normal[i3]!, ny = normal[i3 + 1]!, nz = normal[i3 + 2]!, d0 = depth[i]!, s0 = 1 / (slope[i]! * step * 1.5 + 3);
      let r = 0, g = 0, bl = 0, total = 0, vs = 0;
      for (let b = -2; b <= 2; b++) {
        const yy = y + b * step;
        if (yy < 0 || yy >= h) continue;
        for (let a = -2; a <= 2; a++) {
          const xx = x + a * step;
          if (xx < 0 || xx >= w) continue;
          const j = yy * w + xx, j3 = j * 3;
          if (cover[j]! <= 0) continue;
          let k = KERNEL[a < 0 ? -a : a]! * KERNEL[b < 0 ? -b : b]!;
          if (j !== i) {
            const facing = nx * normal[j3]! + ny * normal[j3 + 1]! + nz * normal[j3 + 2]!;
            if (facing <= 0.5) continue;
            const f8 = facing ** 8;
            k *= f8 * f8 * f8 * f8 * Math.exp(-Math.abs(d0 - depth[j]!) * s0 / (Math.abs(a) + Math.abs(b)) - Math.abs(l0 - lum(from, j3)) * tolerance);
          }
          r += k * from[j3]!; g += k * from[j3 + 1]!; bl += k * from[j3 + 2]!; total += k; vs += k * k * vary[j]!;
        }
      }
      to[i3] = r / total; to[i3 + 1] = g / total; to[i3 + 2] = bl / total;
      varyTo[i] = vs / (total * total);
    }
    [from, to] = [to, from]; [vary, varyTo] = [varyTo, vary];
  }
  if (from !== data) data.set(from);
  mendEdges(data, w, h, normal, depth, cover, slope);
}

/**
 * A dot right on an edge shows two surfaces at once, so it matches no neighbour and stays grainy.
 * It takes the light of the clean dots round it instead.
 */
function mendEdges(data: Float32Array, w: number, h: number, normal: Float32Array, depth: Float32Array, cover: Float32Array, slope: Float32Array) {
  const edge = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (cover[i]! <= 0) { edge[i] = 2; continue; }
    const j = i * 3, long = Math.hypot(normal[j]!, normal[j + 1]!, normal[j + 2]!);
    if (long < 0.985 || cover[i]! < 0.995 || slope[i]! > depth[i]! * 0.03) edge[i] = 1;
  }
  const was = data.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (edge[i] !== 1) continue;
    let r = 0, g = 0, b = 0, k = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || edge[yy * w + xx]) continue;
      const j = (yy * w + xx) * 3, far = 1 / (dx * dx + dy * dy);
      r += was[j]! * far; g += was[j + 1]! * far; b += was[j + 2]! * far; k += far;
    }
    if (k > 0) { data[i * 3] = r / k; data[i * 3 + 1] = g / k; data[i * 3 + 2] = b / k; }
  }
}

export interface Exposure { gain: Rgb }

/** Exposes for the light falling in the room (as a light meter held in it would), partly correcting its tint. */
export function meter(light: Float32Array, cover: Float32Array, glass: Float32Array, mood: number): Exposure {
  const seen: number[] = [];
  const sum = [0, 0, 0];
  const every = Math.max(1, Math.floor(cover.length / 20000));
  for (let i = 0; i < cover.length; i += every) {
    if (cover[i]! < 0.99 || glass[i]! > 0.01) continue;
    const l = lum(light, i * 3);
    if (l <= 0) continue;
    seen.push(l);
    for (let k = 0; k < 3; k++) sum[k]! += light[i * 3 + k]! / l;
  }
  if (!seen.length) return { gain: [1, 1, 1] };
  seen.sort((a, b) => a - b);
  // Above the middle, so the lit part of the room looks right and corners may fall darker.
  const typical = seen[Math.floor(seen.length * 0.7)]!;
  const tint = sum.map((s) => s / seen.length);
  const KEEP = 0.5;
  return { gain: tint.map((t) => (mood / typical) * (1 / Math.max(0.05, t)) ** (1 - KEEP)) as Rgb };
}

const SHOULDER = 0.55;
/** Bright light eases towards white instead of clipping. */
const ease = (x: number) => (x <= SHOULDER ? x : SHOULDER + (1 - SHOULDER) * (1 - Math.exp(-(x - SHOULDER) / (1 - SHOULDER))));
const toPicture = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** The finished picture as RGBA bytes. `t` is already averaged (divided by its samples). */
export function develop(t: Tally, w: number, h: number, background: Rgb, outside: Rgb, exposure: Exposure): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const g = exposure.gain;
  // The view outside: a pale sky, or the evening or night.
  for (let i = 0; i < w * h; i++) {
    const i3 = i * 3, pane = t.glass[i]!, c = Math.max(0, Math.min(1, t.cover[i]!) - pane);
    const rgb = [0, 0, 0];
    if (c > 0.001) for (let k = 0; k < 3; k++) rgb[k] = ((t.light[i3 + k]! * t.colour[i3 + k]! + t.shine[i3 + k]! + t.glow[i3 + k]!) * g[k]!) / c;
    const top = Math.max(rgb[0]!, rgb[1]!, rgb[2]!), eased = ease(top), scale = top > 0 ? eased / top : 1;
    // The brighter it gets, the paler, as on film.
    const pale = top > 1 ? Math.min(0.8, (top - 1) * 0.18) : 0;
    for (let k = 0; k < 3; k++) {
      const v = rgb[k]! * scale;
      out[i * 4 + k] = toPicture(v + (eased - v) * pale) * c + outside[k]! * pane + background[k]! * (1 - c - pane);
    }
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** REND-03.4: how much of each dot is something new, and how much light falls there, for putting the picture into a photo. */
export function forPhoto(t: Tally): { fresh: Float32Array; light: Float32Array } {
  return { fresh: Float32Array.from(t.cover, (c, i) => Math.max(0, Math.min(1, c - t.kept[i]!))), light: Float32Array.from(t.cover, (c, i) => (c - t.glass[i]! > 0.5 ? lum(t.light, i * 3) : 0)) };
}

/** Turns sums into averages, in place. `light` is divided by how much of the dot is room, so edges stay clean. */
export function average(t: Tally, samples: number): Tally {
  const n = t.cover.length;
  for (let i = 0; i < n; i++) {
    const hits = t.cover[i]! - t.glass[i]!, k = hits > 0 ? 1 / hits : 0;
    const lumAvg = lum(t.light, i * 3) * k;
    // Grain of the average: spread of single rays divided by how many there are.
    t.square[i] = hits > 1 ? Math.max(0, t.square[i]! * k - lumAvg * lumAvg) * k : 1;
    for (let j = i * 3; j < i * 3 + 3; j++) { t.light[j]! *= k; t.normal[j]! *= k; t.shine[j]! /= samples; t.colour[j]! /= samples; t.glow[j]! /= samples; }
    t.depth[i]! *= t.cover[i]! > 0 ? 1 / t.cover[i]! : 0;
    t.cover[i]! /= samples;
    t.glass[i]! /= samples;
    t.kept[i]! /= samples;
  }
  return t;
}
