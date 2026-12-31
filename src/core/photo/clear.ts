import { floorOutline, walls, type Point } from '../room/geometry';
import type { Pixels } from './blend';
import { axes, onPhoto, type PhotoCamera, type Place } from './match';
import { inShape } from './surfaces';
import type { RoomForPhotos } from './spots';

// PHOTO-03: takes things out of a room photo without AI. Because plop. knows where the photo was
// taken from, it knows which wall or piece of floor is behind each thing. Every surface is laid
// flat, the gap is filled from the same surface (its broad light first, then its texture, copied
// from places that look alike), and the result is stood back up into the photo.

interface Surface { wall: number | null; opening?: boolean; at: Place; u: Place; v: Place; w: number; h: number; has: (u: number, v: number) => boolean }
const add = (s: Surface, u: number, v: number): Place => [0, 1, 2].map((i) => s.at[i]! + s.u[i]! * u + s.v[i]! * v) as unknown as Place;

/** The room's surfaces, each with its own flat coordinates in mm. An opening is not part of its wall. */
export function surfacesOf(room: RoomForPhotos): Surface[] {
  const out: Surface[] = walls(room.shape).map((w) => ({
    wall: w.index, at: [w.start[0], w.start[1], 0], u: [(w.end[0] - w.start[0]) / w.lengthMm, (w.end[1] - w.start[1]) / w.lengthMm, 0], v: [0, 0, 1], w: w.lengthMm, h: room.ceilingMm,
    has: (u, v) => !room.openings.some((o) => { const z = o.kind === 'window' ? o.sillMm : 0; return o.wall === w.index && u > o.fromCornerMm && u < o.fromCornerMm + o.widthMm && v > z && v < z + o.heightMm; }),
  }));
  const floor = floorOutline(room.shape), xs = floor.map((p) => p[0]), ys = floor.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  for (const z of [0, room.ceilingMm]) out.push({ wall: null, at: [x0, y0, z], u: [1, 0, 0], v: [0, 1, 0], w: Math.max(...xs) - x0, h: Math.max(...ys) - y0, has: (u, v) => inShape(floor, [x0 + u, y0 + v] as Point) });
  // What is in front of a door or window is filled from the door or window itself.
  for (const o of room.openings) {
    const wall = out[o.wall], z = o.kind === 'window' ? o.sillMm : 0;
    if (wall?.wall != null) out.push({ ...wall, opening: true, at: add(wall, o.fromCornerMm, z), w: Math.min(o.widthMm, wall.w - o.fromCornerMm), h: Math.min(o.heightMm, wall.h - z), has: () => true });
  }
  return out;
}

/** For every dot of the photo: which surface is behind it (-1 for none, or an opening), and where on it. */
export function behind(room: RoomForPhotos, camera: PhotoCamera, w: number, h: number): { which: Int8Array; u: Float32Array; v: Float32Array; all: Surface[] } {
  const all = surfacesOf(room), which = new Int8Array(w * h).fill(-1), us = new Float32Array(w * h), vs = new Float32Array(w * h), { right, up, forward } = axes(camera);
  const inward = walls(room.shape).map((x) => x.inward);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (x + 0.5 - w / 2) / camera.focalPx, b = (h / 2 - y - 0.5) / camera.focalPx, i = y * w + x;
    const d = [0, 1, 2].map((k) => forward[k]! + right[k]! * a + up[k]! * b);
    let near = Infinity;
    all.forEach((s, n) => {
      const c = [0, 1, 2].map((k) => camera.at[k]! - s.at[k]!);
      let t: number;
      if (s.wall !== null) { const q = inward[s.wall]!, f = d[0]! * q[0] + d[1]! * q[1]; if (f >= 0) return; t = -(c[0]! * q[0] + c[1]! * q[1]) / f; } else t = -c[2]! / d[2]!;
      if (!(t > 0) || t >= near) return;
      const p = c.map((v, k) => v + d[k]! * t), u = p[0]! * s.u[0] + p[1]! * s.u[1], v = s.wall === null ? p[1]! : p[2]!;
      if (u < 0 || v < 0 || u > s.w || v > s.h || (s.wall === null && !s.has(u, v))) return;
      if (s.wall !== null && !s.has(u, v)) return;
      near = t; which[i] = n; us[i] = u; vs[i] = v;
    });
  }
  return { which, u: us, v: vs, all };
}

const E = 0.02;
const toLog = Float32Array.from({ length: 256 }, (_, i) => Math.log(i / 255 + E));

export interface Cleared { data: Uint8ClampedArray; /** Which dots changed, 0 to 1. */ changed: Float32Array }
/** The photo with what is under `mask` (1 = take away) replaced by the bare surfaces behind it. */
export function clearPhoto(photo: Pixels, marked: Uint8Array, room: RoomForPhotos, camera: PhotoCamera, inside: Float32Array): Cleared {
  // A little more than what was marked: the edge of a thing always spills over.
  const mask = grow(marked, photo.w, photo.h, Math.round(Math.max(photo.w, photo.h) * 0.006));
  const { w, h, data } = photo, done = new Uint8Array(w * h), out = data.slice(), known = behind(room, camera, w, h), size = { width: w, height: h };
  const soft = feather(mask, w, h, Math.max(1, Math.round(w / 400)));
  // Walls mostly look alike at the same height, so one that is hidden borrows from the others.
  const mean: Profile[] = [];
  known.all.forEach((s, n) => { if (s.wall !== null && !s.opening) mean.push(profile(known, n, data, mask, inside, w * h, room.ceilingMm)); });
  known.all.forEach((s, n) => {
    const need: number[] = [], per: number[] = [];
    for (let i = 0; i < w * h; i++) if (known.which[i] === n && soft[i]! > 0 && inside[i]! > 0) need.push(i);
    if (!need.length) return;
    // As many dots on the flat surface as the photo has where the gap is, within reason.
    for (let k = 0; k < need.length; k += Math.max(1, need.length >> 8)) { const i = need[k]!, j = i + 1; if (known.which[j] === n) per.push(Math.hypot(known.u[j]! - known.u[i]!, known.v[j]! - known.v[i]!)); }
    per.sort((a, b) => a - b);
    const mm = Math.max(per[per.length >> 1] ?? 4, Math.max(s.w, s.h) / 900), W = Math.ceil(s.w / mm) + 1, H = Math.ceil(s.h / mm) + 1;
    const flat = new Float32Array(W * H * 3), state = new Uint8Array(W * H); // 0 nothing there, 1 seen, 2 gap
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = onPhoto(camera, size, add(s, x * mm, y * mm)), i = y * W + x;
      if (!p) continue;
      const X = p[0] - 0.5, Y = p[1] - 0.5, x0 = Math.floor(X), y0 = Math.floor(Y);
      if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) continue;
      const j = y0 * w + x0;
      if (inside[j]! < 0.99) continue;
      const near = [j, j + 1, j + w, j + w + 1], hidden = near.some((q) => mask[q]);
      if (!hidden && near.some((q) => known.which[q] !== n)) continue;
      if (hidden) { if (near.some((q) => known.which[q] === n)) state[i] = 2; continue; }
      state[i] = 1;
      const fx = X - x0, fy = Y - y0, ww = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      for (let k = 0; k < 3; k++) { let v = 0; for (let q = 0; q < 4; q++) v += ww[q]! * toLog[data[near[q]! * 4 + k]!]!; flat[i * 3 + k] = v; }
    }
    fill(flat, state, W, H, mm, s.wall !== null && !s.opening ? mean : null, s.wall ?? 0);
    for (const i of need) {
      const X = Math.min(W - 1.001, known.u[i]! / mm), Y = Math.min(H - 1.001, known.v[i]! / mm), x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0;
      const q = [y0 * W + x0, y0 * W + x0 + 1, (y0 + 1) * W + x0, (y0 + 1) * W + x0 + 1], ww = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      let sum = 0; const c = [0, 0, 0];
      q.forEach((j, m) => { if (state[j]) { sum += ww[m]!; for (let k = 0; k < 3; k++) c[k]! += ww[m]! * flat[j * 3 + k]!; } });
      if (sum > 0) done[i] = 1;
      if (sum > 0) for (let k = 0; k < 3; k++) out[i * 4 + k] = data[i * 4 + k]! * (1 - soft[i]!) + 255 * (Math.exp(c[k]! / sum) - E) * soft[i]!;
    }
  });
  fillRest(photo, out, mask, soft, done);
  return { data: out, changed: soft };
}

/** What isn't on one of the room's surfaces (the wall around a doorway, seen from outside) is filled from the photo just around it. */
function fillRest({ w, h, data }: Pixels, out: Uint8ClampedArray, mask: Uint8Array, soft: Float32Array, done: Uint8Array) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < w * h; i++) if (soft[i]! > 0 && !done[i]) { const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return;
  const room = Math.round(Math.max(x1 - x0, y1 - y0) / 2 + Math.max(w, h) * 0.03);
  x0 = Math.max(0, x0 - room); y0 = Math.max(0, y0 - room); x1 = Math.min(w - 1, x1 + room); y1 = Math.min(h - 1, y1 + room);
  const W = x1 - x0 + 1, H = y1 - y0 + 1, flat = new Float32Array(W * H * 3), state = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y + y0) * w + x + x0, o = y * W + x;
    if (mask[i] && !done[i]) { state[o] = 2; continue; }
    if (mask[i]) continue;
    state[o] = 1;
    for (let k = 0; k < 3; k++) flat[o * 3 + k] = toLog[data[i * 4 + k]!]!;
  }
  // Its size in mm doesn't matter here, only how far the broad light is blurred.
  fill(flat, state, W, H, 5000 / Math.max(w, h), null, 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y + y0) * w + x + x0, o = y * W + x;
    if (state[o] === 2) for (let k = 0; k < 3; k++) out[i * 4 + k] = data[i * 4 + k]! * (1 - soft[i]!) + 255 * (Math.exp(flat[o * 3 + k]!) - E) * soft[i]!;
  }
}

/** Clearing is worked out on a photo up to this long; only the filled parts are put into a bigger one. */
export const CLEAR_LONGEST = 1600;

/** Puts what was cleared on a small copy of the photo into the full-size one; everything else keeps its own sharp dots. */
export function intoFullSize(full: Pixels, small: Cleared & { w: number; h: number }): Uint8ClampedArray {
  const out = full.data.slice(), kx = small.w / full.w, ky = small.h / full.h, s = small.w;
  for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) {
    const X = Math.min(s - 1.001, Math.max(0, (x + 0.5) * kx - 0.5)), Y = Math.min(small.h - 1.001, Math.max(0, (y + 0.5) * ky - 0.5)), x0 = Math.floor(X), y0 = Math.floor(Y), i = y0 * s + x0, fx = X - x0, fy = Y - y0;
    const at = (a: ArrayLike<number>, j: number, n: number, k: number) => (a[j * n + k]! * (1 - fx) + a[(j + 1) * n + k]! * fx) * (1 - fy) + (a[(j + s) * n + k]! * (1 - fx) + a[(j + s + 1) * n + k]! * fx) * fy;
    const much = at(small.changed, i, 1, 0), o = (y * full.w + x) * 4;
    if (much > 0) for (let k = 0; k < 3; k++) out[o + k] = full.data[o + k]! * (1 - much) + at(small.data, i, 4, k) * much;
  }
  return out;
}

function grow(mask: Uint8Array, w: number, h: number, by: number): Uint8Array {
  let from = mask;
  for (const [step, len, lines, jump] of [[1, w, h, w], [w, h, w, 1]] as const) {
    const to = new Uint8Array(w * h);
    for (let q = 0; q < lines; q++) { let last = -Infinity; for (let i = 0; i < len; i++) { const o = q * jump + i * step; if (from[o]) last = i; if (i - last <= by) to[o] = 1; } last = Infinity; for (let i = len - 1; i >= 0; i--) { const o = q * jump + i * step; if (from[o]) last = i; if (last - i <= by) to[o] = 1; } }
    from = to;
  }
  return from;
}

function feather(mask: Uint8Array, w: number, h: number, r: number): Float32Array {
  const near = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[y * w + x]) { near[y * w + x] = 1; continue; }
    let best = r + 1;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (mask[(y + dy) * w + x + dx] && x + dx >= 0 && x + dx < w) best = Math.min(best, Math.hypot(dx, dy));
    near[y * w + x] = Math.max(0, 1 - best / (r + 1));
  }
  return near;
}

const BAND = 20, EDGE = 260, MANY = 4000;
interface Profile { seen: Float32Array; tone: Float32Array }
/** What a wall looks like at each height (every 2 cm), against the wall just around it: a skirting board, a painted band. */
function profile(known: ReturnType<typeof behind>, n: number, data: Uint8ClampedArray, mask: Uint8Array, inside: Float32Array, count: number, ceilingMm: number): Profile {
  const bands = Math.ceil(ceilingMm / BAND) + 1, all: number[][] = Array.from({ length: bands * 3 }, () => []);
  for (let i = 0; i < count; i++) if (known.which[i] === n && !mask[i] && inside[i]! > 0.99) { const b = Math.floor(known.v[i]! / BAND); if (all[b * 3]!.length < MANY) for (let k = 0; k < 3; k++) all[b * 3 + k]!.push(toLog[data[i * 4 + k]!]!); }
  const raw = new Float32Array(bands * 3), seen = new Float32Array(bands);
  for (let b = 0; b < bands; b++) { seen[b] = all[b * 3]!.length; for (let k = 0; k < 3; k++) { const v = all[b * 3 + k]!.sort((x, y) => x - y); raw[b * 3 + k] = v[v.length >> 1] ?? 0; } }
  const tone = new Float32Array(bands * 3), reach = 12;
  for (let b = 0; b < bands; b++) for (let k = 0; k < 3; k++) {
    const around: number[] = [];
    for (let q = Math.max(0, b - reach); q <= Math.min(bands - 1, b + reach); q++) if (seen[q]! > 20) around.push(raw[q * 3 + k]!);
    around.sort((x, y) => x - y);
    tone[b * 3 + k] = seen[b]! > 20 ? raw[b * 3 + k]! - (around[around.length >> 1] ?? raw[b * 3 + k]!) : 0;
  }
  return { seen, tone };
}

/** Fills the gaps of one flat surface: what repeats along a wall at one height, then broad light, then texture. */
function fill(flat: Float32Array, state: Uint8Array, W: number, H: number, mm: number, walls: Profile[] | null, wall: number) {
  const rows = new Float32Array(H * 3), isWall = !!walls;
  if (walls) for (let y = 0; y < H; y++) {
    const at = (y * mm) / BAND, b0 = Math.floor(at), f = at - b0;
    for (let k = 0; k < 3; k++) rows[y * 3 + k] = [b0, b0 + 1].reduce((v, b, t) => {
      const own = walls[wall]!, enough = (own.seen[b] ?? 0) >= MANY ? 1 : 0;
      // Only what runs along the floor or the ceiling is borrowed: anything higher up may be a door or a shelf.
      if (!enough && b * BAND > EDGE && b * BAND < H * mm - EDGE) return v;
      let other = 0, n = 0;
      walls.forEach((p, i) => { const s = p.seen[b] ?? 0; if (i !== wall && s > 20) { other += p.tone[b * 3 + k]! * s; n += s; } });
      return v + (t ? f : 1 - f) * (enough * (own.tone[b * 3 + k] ?? 0) + (1 - enough) * (n ? other / n : 0));
    }, 0);
  }
  const broad = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) flat[i * 3 + k]! -= rows[Math.floor(i / W) * 3 + k]!;
  const r = Math.max(2, Math.round(60 / mm));
  for (let k = 0; k < 3; k++) {
    const one = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) one[i] = flat[i * 3 + k]!;
    const b = membrane(smooth(one, state, W, H, r), state, W, H);
    for (let i = 0; i < W * H; i++) broad[i * 3 + k] = b[i]!;
  }
  const detail = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H * 3; i++) detail[i] = flat[i]! - broad[i]!;
  calmOnly(detail, state, W, H);
  texture(detail, state, W, H, isWall ? Math.max(3, Math.round(40 / mm)) : Infinity);
  for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) flat[i * 3 + k] = detail[i * 3 + k]! + broad[i * 3 + k]! + rows[Math.floor(i / W) * 3 + k]!;
}

/** Soft blur that only looks at dots that are seen. */
function smooth(a: Float32Array, state: Uint8Array, W: number, H: number, r: number): Float32Array {
  const sum = new Float32Array(W * H), n = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) if (state[i] === 1) { sum[i] = a[i]!; n[i] = 1; }
  for (const f of [sum, n]) for (let pass = 0; pass < 2; pass++) for (const [step, len, lines, jump] of [[1, W, H, W], [W, H, W, 1]] as const) {
    const line = new Float32Array(len);
    for (let q = 0; q < lines; q++) {
      const o = q * jump; let s = 0;
      for (let i = 0; i <= Math.min(r, len - 1); i++) s += f[o + i * step]!;
      for (let i = 0; i < len; i++) { line[i] = s; if (i + r + 1 < len) s += f[o + (i + r + 1) * step]!; if (i - r >= 0) s -= f[o + (i - r) * step]!; }
      for (let i = 0; i < len; i++) f[o + i * step] = line[i]!;
    }
  }
  for (let i = 0; i < W * H; i++) sum[i] = n[i]! > 1e-3 ? sum[i]! / n[i]! : 0;
  return sum;
}

/** Stretches the seen values over the gaps like a sheet, from coarse to fine. */
function membrane(a: Float32Array, state: Uint8Array, W: number, H: number): Float32Array {
  const levels: { a: Float32Array; s: Uint8Array; W: number; H: number }[] = [{ a, s: state, W, H }];
  for (let l = levels[0]!; Math.min(l.W, l.H) > 4; l = levels[levels.length - 1]!) {
    const w = (l.W + 1) >> 1, h = (l.H + 1) >> 1, b = new Float32Array(w * h), s = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let sum = 0, n = 0, gap = false;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const X = 2 * x + dx, Y = 2 * y + dy; if (X >= l.W || Y >= l.H) continue; const i = Y * l.W + X; if (l.s[i] === 1) { sum += l.a[i]!; n++; } else if (l.s[i] === 2) gap = true; }
      b[y * w + x] = n ? sum / n : 0; s[y * w + x] = n ? 1 : gap ? 2 : 0;
    }
    levels.push({ a: b, s, W: w, H: h });
  }
  let up: Float32Array | null = null;
  for (let q = levels.length - 1; q >= 0; q--) {
    const l = levels[q]!, coarse = levels[q + 1], v = l.a.slice();
    for (let i = 0; i < v.length; i++) if (l.s[i] === 2) v[i] = up && coarse ? up[Math.min(coarse.H - 1, Math.floor(i / l.W) >> 1) * coarse.W + ((i % l.W) >> 1)]! : 0;
    if (!up) { let m = 0, c = 0; for (let i = 0; i < v.length; i++) if (l.s[i] === 1) { m += v[i]!; c++; } for (let i = 0; i < v.length; i++) if (l.s[i] === 2) v[i] = c ? m / c : 0; }
    for (let it = 0; it < 120; it++) for (let i = 0; i < v.length; i++) {
      if (l.s[i] !== 2) continue;
      const x = i % l.W; let sum = 0, n = 0;
      for (const j of [x > 0 ? i - 1 : -1, x < l.W - 1 ? i + 1 : -1, i - l.W, i + l.W]) if (j >= 0 && j < v.length && l.s[j]) { sum += v[j]!; n++; }
      if (n) v[i]! += 1.7 * (sum / n - v[i]!);
    }
    up = v;
  }
  return up!;
}

/** Texture is only copied from places as calm as the ones around the gap, never from a door's panels or a stray thing. */
function calmOnly(detail: Float32Array, state: Uint8Array, W: number, H: number) {
  const gap = Uint8Array.from(state, (s) => (s === 2 ? 1 : 0)), ring = grow(gap, W, H, 14), size = (i: number) => Math.abs(detail[i * 3]!) + Math.abs(detail[i * 3 + 1]!) + Math.abs(detail[i * 3 + 2]!), seen: number[] = [];
  for (let i = 0; i < W * H; i++) if (ring[i] && state[i] === 1) seen.push(size(i));
  seen.sort((a, b) => a - b);
  const most = Math.max(0.05, 2.5 * (seen[Math.floor(seen.length * 0.8)] ?? 0)), wild = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (state[i] === 1 && size(i) > most) wild[i] = 1;
  const around = grow(wild, W, H, 1);
  for (let i = 0; i < W * H; i++) if (around[i] && state[i] === 1) { state[i] = 3; if (wild[i]) for (let k = 0; k < 3; k++) detail[i * 3 + k] = 0; }
}

const R = 3;
/** Fills the gaps with texture copied from places on the same surface that look alike (patch by patch, coarse to fine). */
function texture(a: Float32Array, state: Uint8Array, W: number, H: number, upDown: number) {
  let seed = 7;
  const random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const levels = [{ a, s: state, W, H }];
  while (levels.length < 5 && Math.min(levels[levels.length - 1]!.W, levels[levels.length - 1]!.H) > 40) {
    const l = levels[levels.length - 1]!, w = l.W >> 1, h = l.H >> 1, b = new Float32Array(w * h * 3), s = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = [0, 1, l.W, l.W + 1].map((d) => 2 * y * l.W + 2 * x + d), i = y * w + x;
      s[i] = q.every((j) => l.s[j] === 1) ? 1 : q.some((j) => l.s[j] === 2) ? 2 : 0;
      if (s[i] === 1) for (let k = 0; k < 3; k++) b[i * 3 + k] = q.reduce((v, j) => v + l.a[j * 3 + k]!, 0) / 4;
    }
    levels.push({ a: b, s, W: w, H: h });
  }
  let from: Int32Array | null = null, fw = 0;
  for (let q = levels.length - 1; q >= 0; q--) {
    const { a: v, s, W: w, H: h } = levels[q]!, reach = upDown / 2 ** q, good: number[] = [], gaps: number[] = [], ok = new Uint8Array(w * h);
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
      let all = true;
      for (let dy = -R; dy <= R && all; dy++) for (let dx = -R; dx <= R; dx++) if (s[(y + dy) * w + x + dx] !== 1) { all = false; break; }
      if (all) { ok[y * w + x] = 1; good.push(y * w + x); }
    }
    for (let i = 0; i < w * h; i++) if (s[i] === 2) gaps.push(i);
    if (good.length < 20) { from = null; if (q === 0) for (const i of gaps) v.fill(0, i * 3, i * 3 + 3); continue; }
    const near = (y: number) => { // somewhere good at about this height
      for (let t = 0; t < 12; t++) { const g = good[Math.floor(random() * good.length)]!; if (Math.abs(Math.floor(g / w) - y) <= reach) return g; }
      return good[Math.floor(random() * good.length)]!;
    };
    const map = new Int32Array(w * h).fill(-1);
    for (const i of gaps) {
      const x = i % w, y = (i - x) / w; let g = -1;
      if (from) { const c = from[(Math.min((levels[q + 1]!.H) - 1, y >> 1)) * fw + Math.min(fw - 1, x >> 1)]!; if (c >= 0) { g = ((Math.floor(c / fw) * 2 + (y & 1)) * w) + (c % fw) * 2 + (x & 1); if (!ok[g]) g = -1; } }
      map[i] = g >= 0 ? g : near(y);
      for (let k = 0; k < 3; k++) v[i * 3 + k] = v[map[i]! * 3 + k]!;
    }
    const cost = (i: number, g: number, stop: number) => {
      const x = i % w, y = (i - x) / w; let sum = 0, n = 0;
      for (let dy = -R; dy <= R; dy++) { const Y = y + dy; if (Y < 0 || Y >= h) continue; for (let dx = -R; dx <= R; dx++) { const X = x + dx; if (X < 0 || X >= w) continue; const j = Y * w + X; if (!s[j]) continue; const o = (g + dy * w + dx) * 3; const e0 = v[j * 3]! - v[o]!, e1 = v[j * 3 + 1]! - v[o + 1]!, e2 = v[j * 3 + 2]! - v[o + 2]!, weight = s[j] === 1 ? 3 : 1; sum += weight * (e0 * e0 + e1 * e1 + e2 * e2); n += weight; } if (sum > stop * 147) return Infinity; }
      return n ? sum / n : Infinity;
    };
    const best = new Float32Array(w * h), rounds = q === 0 ? 2 : 5;
    for (let round = 0; round < rounds; round++) {
      for (const i of gaps) best[i] = cost(i, map[i]!, Infinity);
      for (let pass = 0; pass < 3; pass++) {
        const dir = pass % 2 ? -1 : 1;
        for (let t = 0; t < gaps.length; t++) {
          const i = gaps[dir > 0 ? t : gaps.length - 1 - t]!, y = Math.floor(i / w);
          const attempt = (g: number) => { if (g < 0 || g >= ok.length || !ok[g] || Math.abs(Math.floor(g / w) - y) > reach) return; const c = cost(i, g, best[i]!); if (c < best[i]!) { best[i] = c; map[i] = g; } };
          for (const d of [dir, dir * w]) { const j = i - d; if (j >= 0 && j < map.length && map[j]! >= 0) attempt(map[j]! + d); }
          for (let far = Math.max(w, h); far > 1; far /= 2.5) { const g = map[i]!; attempt((Math.floor(g / w) + Math.round((random() * 2 - 1) * Math.min(far, reach))) * w + (g % w) + Math.round((random() * 2 - 1) * far)); }
        }
      }
      // Every dot becomes the average of what the patches around it want.
      const next = new Float32Array(gaps.length * 3);
      gaps.forEach((i, t) => {
        const x = i % w, y = (i - x) / w; let n = 0;
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const g = map[Y * w + X]!; if (g < 0) continue;
          const weight = 1 / (best[Y * w + X]! + 1e-4), o = (g - dy * w - dx) * 3; n += weight;
          for (let k = 0; k < 3; k++) next[t * 3 + k]! += weight * v[o + k]!;
        }
        for (let k = 0; k < 3; k++) next[t * 3 + k] = n ? next[t * 3 + k]! / n : v[i * 3 + k]!;
      });
      gaps.forEach((i, t) => { for (let k = 0; k < 3; k++) v[i * 3 + k] = next[t * 3 + k]!; });
    }
    from = map; fw = w;
  }
}
