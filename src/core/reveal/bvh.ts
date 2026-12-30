// REND-04: finds what a ray hits quickly, by sorting the triangles into nested boxes.

export interface Bvh {
  /** Six per box: min x, y, z, max x, y, z. */
  bounds: Float32Array;
  /** For a box holding triangles: their count; otherwise 0. */
  count: Uint32Array;
  /** First triangle (in `order`), or the second child; the first child is always the next box. */
  link: Uint32Array;
  /** Which way the children were split, so the nearer one is looked at first. */
  axis: Uint8Array;
  order: Uint32Array;
}

const LEAF = 4;
const BINS = 12;

export function buildBvh(positions: Float32Array): Bvh {
  const n = positions.length / 9;
  const lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), mid = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const a = positions[i * 9 + k]!, b = positions[i * 9 + 3 + k]!, c = positions[i * 9 + 6 + k]!;
    lo[i * 3 + k] = Math.min(a, b, c); hi[i * 3 + k] = Math.max(a, b, c);
    mid[i * 3 + k] = (lo[i * 3 + k]! + hi[i * 3 + k]!) / 2;
  }
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  const most = Math.max(1, 2 * n);
  const bounds = new Float32Array(most * 6), count = new Uint32Array(most), link = new Uint32Array(most), axis = new Uint8Array(most);
  let used = 0;
  const binLo = new Float64Array(BINS * 3), binHi = new Float64Array(BINS * 3), binN = new Uint32Array(BINS), rightArea = new Float64Array(BINS);
  const area = (l: ArrayLike<number>, h: ArrayLike<number>, o: number) => { const x = h[o]! - l[o]!, y = h[o + 1]! - l[o + 1]!, z = h[o + 2]! - l[o + 2]!; return x < 0 ? 0 : x * y + y * z + z * x; };

  const build = (start: number, end: number): number => {
    const me = used++;
    const b = me * 6;
    const cl = [Infinity, Infinity, Infinity], ch = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 3; k++) { bounds[b + k] = Infinity; bounds[b + 3 + k] = -Infinity; }
    for (let i = start; i < end; i++) {
      const t = order[i]! * 3;
      for (let k = 0; k < 3; k++) {
        if (lo[t + k]! < bounds[b + k]!) bounds[b + k] = lo[t + k]!;
        if (hi[t + k]! > bounds[b + 3 + k]!) bounds[b + 3 + k] = hi[t + k]!;
        if (mid[t + k]! < cl[k]!) cl[k] = mid[t + k]!;
        if (mid[t + k]! > ch[k]!) ch[k] = mid[t + k]!;
      }
    }
    const leaf = () => { count[me] = end - start; link[me] = start; return me; };
    if (end - start <= LEAF) return leaf();
    let k = 0;
    if (ch[1]! - cl[1]! > ch[k]! - cl[k]!) k = 1;
    if (ch[2]! - cl[2]! > ch[k]! - cl[k]!) k = 2;
    const span = ch[k]! - cl[k]!;
    if (!(span > 0)) return end - start <= 64 ? leaf() : split(me, k, start, (start + end) >> 1, end);
    const binOf = (t: number) => Math.min(BINS - 1, Math.floor(((mid[t * 3 + k]! - cl[k]!) / span) * BINS));
    binLo.fill(Infinity); binHi.fill(-Infinity); binN.fill(0);
    for (let i = start; i < end; i++) {
      const t = order[i]!, bin = binOf(t);
      binN[bin]!++;
      for (let j = 0; j < 3; j++) { binLo[bin * 3 + j] = Math.min(binLo[bin * 3 + j]!, lo[t * 3 + j]!); binHi[bin * 3 + j] = Math.max(binHi[bin * 3 + j]!, hi[t * 3 + j]!); }
    }
    const l = [Infinity, Infinity, Infinity], h = [-Infinity, -Infinity, -Infinity];
    let have = 0;
    for (let i = BINS - 1; i > 0; i--) {
      have += binN[i]!;
      for (let j = 0; j < 3; j++) { l[j] = Math.min(l[j]!, binLo[i * 3 + j]!); h[j] = Math.max(h[j]!, binHi[i * 3 + j]!); }
      rightArea[i] = have * area(l, h, 0);
    }
    l.fill(Infinity); h.fill(-Infinity); have = 0;
    let best = Infinity, at = 1;
    for (let i = 0; i < BINS - 1; i++) {
      have += binN[i]!;
      for (let j = 0; j < 3; j++) { l[j] = Math.min(l[j]!, binLo[i * 3 + j]!); h[j] = Math.max(h[j]!, binHi[i * 3 + j]!); }
      const cost = have * area(l, h, 0) + rightArea[i + 1]!;
      if (have > 0 && have < end - start && cost < best) { best = cost; at = i + 1; }
    }
    let i = start, j = end - 1;
    while (i <= j) { if (binOf(order[i]!) < at) i++; else { const t = order[i]!; order[i] = order[j]!; order[j] = t; j--; } }
    if (i === start || i === end) i = (start + end) >> 1;
    return split(me, k, start, i, end);
  };
  const split = (me: number, k: number, start: number, middle: number, end: number) => {
    axis[me] = k;
    build(start, middle);
    link[me] = build(middle, end);
    return me;
  };
  if (n) build(0, n);
  return { bounds: bounds.slice(0, used * 6), count: count.slice(0, used), link: link.slice(0, used), axis: axis.slice(0, used), order };
}
