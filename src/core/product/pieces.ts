// PROD-02.9.1 / 02.9.3: a product photo split into pieces for Tidy the cut-out, with plain pixel
// maths (no AI). Small pieces are patches of similar colour about the size of a fingertip on
// screen (SLIC superpixels in Lab colour); big pieces join neighbouring small pieces whose colours
// are close (a graph merge in the style of Felzenszwalb and Huttenlocher).
//
// Pixels are RGBA bytes, row by row from the top, as a canvas gives them. Everything here gives
// the same result every time for the same pixels: no randomness, fixed starting points.

export interface Pieces {
  w: number;
  h: number;
  /** For every pixel, the small piece it belongs to (0 to n - 1). */
  label: Int32Array;
  /** How many small pieces there are. */
  n: number;
  /** For every small piece, the big piece (the id of one of its small pieces) it belongs to. */
  group: Int32Array;
}

/** About this many small pieces in a photo. */
export const SMALL_PIECES = 900;
/** How strongly a piece keeps to a compact patch rather than following colour (SLIC's m). */
const COMPACTNESS = 12;
const SLIC_ROUNDS = 6;
/** Big pieces: how readily similar neighbours join (higher joins more). */
const JOIN_EASE = 14;

/** sRGB bytes to CIE Lab (D65), so colour differences match what the eye sees. */
export function toLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const R = lin(r), G = lin(g), B = lin(b);
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = f(R * 0.2126 + G * 0.7152 + B * 0.0722), z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function labOf(px: ArrayLike<number>, w: number, h: number): Float32Array {
  const lab = new Float32Array(w * h * 3);
  for (let p = 0; p < w * h; p++) lab.set(toLab(px[p * 4]!, px[p * 4 + 1]!, px[p * 4 + 2]!), p * 3);
  return lab;
}

/** Small pieces: SLIC, then every piece made one connected patch (tiny islands join a neighbour). */
function smallPieces(lab: Float32Array, w: number, h: number, wanted: number): { label: Int32Array; n: number } {
  const S = Math.max(4, Math.round(Math.sqrt((w * h) / wanted)));
  const centres: number[][] = [];
  for (let y = S / 2; y < h; y += S) for (let x = S / 2; x < w; x += S) {
    const i = (Math.floor(y) * w + Math.floor(x)) * 3;
    centres.push([lab[i]!, lab[i + 1]!, lab[i + 2]!, x, y]);
  }
  const nearest = new Int32Array(w * h).fill(0), best = new Float32Array(w * h);
  const spatial = (COMPACTNESS * COMPACTNESS) / (S * S);
  for (let round = 0; round < SLIC_ROUNDS; round++) {
    best.fill(Infinity);
    centres.forEach((c, k) => {
      for (let y = Math.max(0, Math.floor(c[4]! - S)); y < Math.min(h, c[4]! + S); y++) for (let x = Math.max(0, Math.floor(c[3]! - S)); x < Math.min(w, c[3]! + S); x++) {
        const p = y * w + x, i = p * 3;
        const d = (lab[i]! - c[0]!) ** 2 + (lab[i + 1]! - c[1]!) ** 2 + (lab[i + 2]! - c[2]!) ** 2 + ((x - c[3]!) ** 2 + (y - c[4]!) ** 2) * spatial;
        if (d < best[p]!) { best[p] = d; nearest[p] = k; }
      }
    });
    const sums = centres.map(() => [0, 0, 0, 0, 0, 0]);
    for (let p = 0; p < w * h; p++) {
      const s = sums[nearest[p]!]!, i = p * 3;
      s[0]! += lab[i]!; s[1]! += lab[i + 1]!; s[2]! += lab[i + 2]!; s[3]! += p % w; s[4]! += Math.floor(p / w); s[5]!++;
    }
    sums.forEach((s, k) => { if (s[5]) centres[k] = s.slice(0, 5).map((v) => v / s[5]!); });
  }
  const label = new Int32Array(w * h).fill(-1);
  let n = 0;
  const queue: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (label[start]! >= 0) continue;
    queue.length = 0; queue.push(start); label[start] = n;
    let beside = -1;
    for (let q = 0; q < queue.length; q++) {
      const p = queue[q]!, x = p % w;
      for (const m of [x + 1 < w ? p + 1 : -1, x > 0 ? p - 1 : -1, p + w < w * h ? p + w : -1, p >= w ? p - w : -1]) {
        if (m < 0) continue;
        if (label[m]! >= 0 && label[m] !== n) beside = label[m]!;
        if (label[m]! < 0 && nearest[m] === nearest[p]) { label[m] = n; queue.push(m); }
      }
    }
    if (queue.length < (S * S) / 5 && beside >= 0) for (const p of queue) label[p] = beside;
    else n++;
  }
  return { label, n };
}

/** Big pieces: neighbours joined, closest colours first, while the difference is small for both. */
function bigPieces(lab: Float32Array, w: number, h: number, label: Int32Array, n: number): Int32Array {
  const mean = Array.from({ length: n }, () => [0, 0, 0, 0]);
  for (let p = 0; p < w * h; p++) { const s = mean[label[p]!]!, i = p * 3; s[0]! += lab[i]!; s[1]! += lab[i + 1]!; s[2]! += lab[i + 2]!; s[3]!++; }
  for (const s of mean) for (let k = 0; k < 3; k++) s[k]! /= s[3] || 1;
  const pairs = new Set<number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = label[y * w + x]!;
    for (const b of [x + 1 < w ? label[y * w + x + 1]! : a, y + 1 < h ? label[(y + 1) * w + x]! : a]) if (b !== a) pairs.add(Math.min(a, b) * n + Math.max(a, b));
  }
  const edges = [...pairs].map((key) => {
    const a = Math.floor(key / n), b = key % n, A = mean[a]!, B = mean[b]!;
    return { a, b, d: Math.hypot(A[0]! - B[0]!, A[1]! - B[1]!, A[2]! - B[2]!) };
  }).sort((p, q) => p.d - q.d || p.a - q.a || p.b - q.b);
  const parent = Int32Array.from({ length: n }, (_, i) => i), count = new Int32Array(n).fill(1), inner = new Float32Array(n);
  const find = (a: number) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]!]!; return a; };
  for (const { a: a0, b: b0, d } of edges) {
    const a = find(a0), b = find(b0);
    if (a === b) continue;
    if (d <= Math.min(inner[a]! + JOIN_EASE / count[a]!, inner[b]! + JOIN_EASE / count[b]!)) {
      parent[b] = a; count[a]! += count[b]!; inner[a] = Math.max(inner[a]!, inner[b]!, d);
    }
  }
  return Int32Array.from({ length: n }, (_, i) => find(i));
}

/** PROD-02.9.1: the photo split into small and big pieces. */
export function splitIntoPieces(px: ArrayLike<number>, w: number, h: number, wanted = SMALL_PIECES): Pieces {
  const lab = labOf(px, w, h);
  const { label, n } = smallPieces(lab, w, h, wanted);
  return { w, h, label, n, group: bigPieces(lab, w, h, label, n) };
}

/** The small piece under a point given as a share of the photo's width and height (0 to 1). */
export function pieceAt(pieces: Pieces, u: number, v: number): number {
  const x = Math.min(pieces.w - 1, Math.max(0, Math.floor(u * pieces.w)));
  const y = Math.min(pieces.h - 1, Math.max(0, Math.floor(v * pieces.h)));
  return pieces.label[y * pieces.w + x]!;
}
