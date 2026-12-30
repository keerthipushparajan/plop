// REND-04.3: a product's own photo made ready to wrap round its shape. Plain pixel maths.

/** Paints everything outside `keep` with the nearest kept colour, so no wall or floor from the photo shows at the edges. */
export function fillAround(px: Uint8ClampedArray, keep: Uint8Array, w: number, h: number): void {
  const from = new Int32Array(w * h).fill(-1);
  for (let i = 0; i < w * h; i++) if (keep[i]) from[i] = i;
  const near = (i: number, x: number, y: number, j: number) => {
    const f = from[j]!;
    if (f < 0) return;
    const d = (f % w - x) ** 2 + (Math.floor(f / w) - y) ** 2, mine = from[i]!;
    if (mine < 0 || d < (mine % w - x) ** 2 + (Math.floor(mine / w) - y) ** 2) from[i] = f;
  };
  for (const dir of [1, -1]) for (let n = 0; n < w * h; n++) {
    const i = dir > 0 ? n : w * h - 1 - n, x = i % w, y = Math.floor(i / w), y2 = y - dir;
    if (x - dir >= 0 && x - dir < w) near(i, x, y, i - dir);
    if (y2 >= 0 && y2 < h) for (const dx of [-1, 0, 1]) if (x + dx >= 0 && x + dx < w) near(i, x, y, y2 * w + x + dx);
  }
  for (let i = 0; i < w * h; i++) {
    const f = from[i]!;
    if (f >= 0 && f !== i) for (let k = 0; k < 3; k++) px[i * 4 + k] = px[f * 4 + k]!;
  }
}

/** The mask with `by` dots taken off its edge. */
export function shrink(mask: Uint8Array, w: number, h: number, by: number): Uint8Array {
  let now = mask;
  for (let n = 0; n < by; n++) {
    const next = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; next[i] = now[i]! & now[i - 1]! & now[i + 1]! & now[i - w]! & now[i + w]!; }
    now = next;
  }
  return now;
}

/** How different two neighbouring dots may be and still both be glass. */
const SAME = 14;

/**
 * Where a mirror's glass is in its photo: spread out from the middle over dots that change only
 * gently, stopping at the frame. When that finds too little or too much, everything but a frame
 * a tenth of its width is taken as glass.
 */
export function mirrorGlass(px: ArrayLike<number>, mask: Uint8Array, w: number, h: number): Uint8Array {
  let n = 0, sx = 0, sy = 0, minX = w, maxX = 0;
  for (let i = 0; i < w * h; i++) if (mask[i]) { n++; const x = i % w; sx += x; sy += Math.floor(i / w); minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  const glass = new Uint8Array(w * h);
  if (!n) return glass;
  const start = Math.round(sy / n) * w + Math.round(sx / n), queue = [start];
  glass[start] = 1;
  let found = 1;
  while (queue.length) {
    const i = queue.pop()!, x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= w * h || glass[j] || !mask[j]) continue;
      if (Math.abs(px[i * 4]! - px[j * 4]!) + Math.abs(px[i * 4 + 1]! - px[j * 4 + 1]!) + Math.abs(px[i * 4 + 2]! - px[j * 4 + 2]!) > SAME * 3) continue;
      glass[j] = 1; found++; queue.push(j);
    }
  }
  if (found < n * 0.3 || found > n * 0.92) return shrink(mask, w, h, Math.max(1, Math.round((maxX - minX) * 0.1)));
  // Small dots the spread missed (a highlight, a speck) are glass too.
  const grown = glass.slice();
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    if (glass[i]) continue;
    let round = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) round += glass[i + b * w + a]!;
    if (round >= 14) grown[i] = 1;
  }
  return grown;
}
