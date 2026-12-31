import type { Pixels } from './blend';

// PHOTO-03: a copy of a photo that was emptied somewhere else may come back a little moved,
// stretched, cropped or in another size. This finds how to lay it back over the original, by
// lining up the edges they share (the walls, the door), and says how well that went.

/** Where a dot of the original is in the copy: x' = a x + b y + c, y' = d x + e y + f, all in shares of width and height. */
export type LineUp = [number, number, number, number, number, number];
export interface LinedUp { by: LineUp; /** 0 to 1: how much of the photo's edges the two share. */ sure: number }

interface Grey { w: number; h: number; a: Float32Array }

/** Edges only, so a change of light or colour doesn't matter. */
function edges(p: Pixels, w: number, h: number): Grey[] {
  const sum = new Float32Array(w * h), n = new Float32Array(w * h);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = Math.min(h - 1, Math.floor((y * h) / p.h)) * w + Math.min(w - 1, Math.floor((x * w) / p.w)), o = (y * p.w + x) * 4; sum[i]! += Math.log(0.3 * p.data[o]! + 0.6 * p.data[o + 1]! + 0.1 * p.data[o + 2]! + 8); n[i]!++; }
  for (let i = 0; i < sum.length; i++) sum[i] = n[i] ? sum[i]! / n[i]! : (sum[i - 1] ?? 0);
  // Which way each edge goes from dark to light tells the two sides of a door apart.
  return [1, w].map((step) => {
    const a = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; a[i] = Math.min(0.4, Math.max(-0.4, sum[i + step]! - sum[i - step]!)); }
    return { w, h, a };
  });
}
function soften(g: Grey, r: number): Grey {
  const a = g.a.slice(), { w, h } = g;
  for (const [step, len, lines, jump] of [[1, w, h, w], [w, h, w, 1], [1, w, h, w], [w, h, w, 1]] as const) {
    const line = new Float32Array(len);
    for (let q = 0; q < lines; q++) { const o = q * jump; for (let i = 0; i < len; i++) { let s = 0; for (let d = -r; d <= r; d++) s += a[o + Math.min(len - 1, Math.max(0, i + d)) * step]!; line[i] = s / (2 * r + 1); } for (let i = 0; i < len; i++) a[o + i * step] = line[i]!; }
  }
  return { w, h, a };
}
const at = (g: Grey, x: number, y: number) => {
  const X = x * g.w - 0.5, Y = y * g.h - 0.5, x0 = Math.floor(X), y0 = Math.floor(Y);
  if (x0 < 0 || y0 < 0 || x0 >= g.w - 1 || y0 >= g.h - 1) return NaN;
  const i = y0 * g.w + x0, fx = X - x0, fy = Y - y0;
  return (g.a[i]! * (1 - fx) + g.a[i + 1]! * fx) * (1 - fy) + (g.a[i + g.w]! * (1 - fx) + g.a[i + g.w + 1]! * fx) * fy;
};
/** How alike the edges are when laid over each other this way, -1 to 1. */
function alike(a: Grey[], b: Grey[], l: LineUp): number {
  let n = 0, aa = 0, bb = 0, ab = 0;
  const { w, h } = a[0]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w, v = (y + 0.5) / h, X = l[0] * u + l[1] * v + l[2], Y = l[3] * u + l[4] * v + l[5];
    for (let k = 0; k < 2; k++) { const q = at(b[k]!, X, Y); if (Number.isNaN(q)) break; const p = a[k]!.a[y * w + x]!; n++; aa += p * p; bb += q * q; ab += p * q; }
  }
  return n < w * h || !aa || !bb ? -1 : ab / Math.sqrt(aa * bb);
}

export function lineUp(original: Pixels, copy: Pixels): LinedUp {
  const long = 260, size = (p: Pixels, k = long / Math.max(p.w, p.h)) => [Math.round(p.w * k), Math.round(p.h * k)] as const;
  const a = edges(original, ...size(original)), b = edges(copy, ...size(copy)), shape = original.w / original.h / (copy.w / copy.h);
  // Three ways it usually comes back: squeezed into the new shape, or cropped to it, wide or tall.
  const starts: LineUp[] = [[1, 0, 0, 0, 1, 0]];
  for (const [sx, sy] of [[shape, 1], [1, 1 / shape]] as const) starts.push([sx, 0, (1 - sx) / 2, 0, sy, (1 - sy) / 2]);
  // The nearest of those ways, and how far this strays from it: big leans and stretches are unlikely.
  const stray = (l: LineUp) => 5 * Math.min(...starts.map((s) => (l[0] - s[0]) ** 2 + (l[4] - s[4]) ** 2 + 4 * l[1] ** 2 + 4 * l[3] ** 2 + (l[2] + (l[0] + l[1]) / 2 - 0.5) ** 2 + (l[5] + (l[3] + l[4]) / 2 - 0.5) ** 2));
  let best: LineUp = starts[0]!, score = -1;
  for (const r of [5, 2, 1]) {
    const A = a.map((g) => soften(g, r)), B = b.map((g) => soften(g, r)), from = r === 5 ? starts.flatMap((s) => [0.94, 1, 1.06].map((k): LineUp => [s[0] * k, 0, s[2] + (s[0] * (1 - k)) / 2, 0, s[4] * k, s[5] + (s[4] * (1 - k)) / 2])) : [best];
    score = -1;
    for (const start of from) {
      let l = start, s = alike(A, B, l) - stray(l), step = r === 5 ? 0.03 : r === 2 ? 0.008 : 0.003;
      while (step > (r === 1 ? 0.0004 : 0.002)) {
        let better = false;
        // Slide, then grow or shrink about the middle, then lean.
        for (const k of [2, 5, 0, 4, 1, 3]) for (const way of [step, -step]) {
          const t = [...l] as LineUp; t[k]! += way;
          if (k === 0 || k === 1) t[2]! -= way / 2; if (k === 3 || k === 4) t[5]! -= way / 2;
          const q = alike(A, B, t) - stray(t);
          if (q > s + 1e-6) { l = t; s = q; better = true; }
        }
        if (!better) step /= 2;
      }
      if (s > score) { score = s; best = l; }
    }
  }
  // Other apps move and stretch a picture but don't lean it, so one that only fits leaning is another picture.
  const lean = Math.max(0, Math.abs(best[1]) + Math.abs(best[3]) - 0.015) / 0.06;
  return { by: best, sure: Math.max(0, score + stray(best)) * Math.max(0, 1 - lean) };
}

/** Below this, the two aren't the same picture: wrong ones score up to about 0.25, right ones from about 0.5. */
export const SURE_ENOUGH = 0.38;

/** A copy's very edge is often a little soft, so it isn't used. */
const RIM = 0.012;
/** The part of the photo that the copy covers: left, top, right and bottom, in shares (PHOTO-03.4). */
export function covered([a, b, c, d, e, f]: LineUp): [number, number, number, number] {
  const both = [0, 1], fit = (v: number) => Math.min(1, Math.max(0, v)), edge = (v: number, at: number) => (Math.abs(v - at) < 0.004 ? at : v);
  const x0 = Math.max(...both.map((v) => (RIM - c - b * v) / a)), x1 = Math.min(...both.map((v) => (1 - RIM - c - b * v) / a));
  const y0 = Math.max(...both.map((u) => (RIM - f - d * u) / e)), y1 = Math.min(...both.map((u) => (1 - RIM - f - d * u) / e));
  // A copy that comes back exactly in place isn't trimmed at all.
  if (Math.max(Math.abs(a - 1), Math.abs(e - 1), Math.abs(b), Math.abs(d), Math.abs(c), Math.abs(f)) < 0.006) return [0, 0, 1, 1];
  return [edge(fit(x0), 0), edge(fit(y0), 0), edge(fit(x1), 1), edge(fit(y1), 1)];
}

/** How much lighter or darker the original is in red, green and blue: other apps often shift the colours a little. */
function colourShift(original: Pixels, laid: (x: number, y: number) => number[] | null): number[] {
  const off: number[][] = [[], [], []], step = Math.max(1, Math.round(Math.max(original.w, original.h) / 200));
  for (let y = 0; y < original.h; y += step) for (let x = 0; x < original.w; x += step) {
    const c = laid(x, y), o = (y * original.w + x) * 4;
    if (c) for (let k = 0; k < 3; k++) off[k]!.push(Math.log((original.data[o + k]! + 4) / (c[k]! + 4)));
  }
  // The middle value: the things that were taken away don't count.
  return off.map((v) => Math.min(1.25, Math.max(0.8, Math.exp(v.sort((p, q) => p - q)[v.length >> 1] ?? 0))));
}

/** The copy laid back over the original, at the original's size and in its colours; what the copy doesn't reach stays the original. */
export function layOver(original: Pixels, copy: Pixels, l: LineUp): Uint8ClampedArray {
  const out = original.data.slice(), { w, h } = original;
  const laid = (x: number, y: number) => {
    const u = (x + 0.5) / w, v = (y + 0.5) / h, X = (l[0] * u + l[1] * v + l[2]) * copy.w - 0.5, Y = (l[3] * u + l[4] * v + l[5]) * copy.h - 0.5;
    // Up to half a dot over the edge is still the edge.
    if (X < -1 || Y < -1 || X > copy.w || Y > copy.h) return null;
    const x0 = Math.min(copy.w - 2, Math.max(0, Math.floor(X))), y0 = Math.min(copy.h - 2, Math.max(0, Math.floor(Y))), i = (y0 * copy.w + x0) * 4, fx = Math.min(1, Math.max(0, X - x0)), fy = Math.min(1, Math.max(0, Y - y0)), down = copy.w * 4;
    return [0, 1, 2].map((k) => (copy.data[i + k]! * (1 - fx) + copy.data[i + 4 + k]! * fx) * (1 - fy) + (copy.data[i + down + k]! * (1 - fx) + copy.data[i + down + 4 + k]! * fx) * fy);
  };
  const shift = colourShift(original, laid);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = laid(x, y), o = (y * w + x) * 4; if (c) for (let k = 0; k < 3; k++) out[o + k] = c[k]! * shift[k]!; }
  return out;
}
