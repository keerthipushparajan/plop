// PROD-02.8: finding the product in a busy photo taken at home, with plain pixel maths (no AI).
//
// 1. The background's colours are learnt from a band around the photo's edge (a few groups:
//    the wall, the floor's planks, the skirting...), plus near-white.
// 2. The product's own colours are learnt from the middle of the photo (leaving out anything
//    that is a background colour). The background is flooded in from the edge, over a slightly
//    smoothed copy (camera noise ironed out). A pixel joins it when it is nearer the background's
//    colours than the product's and close to one of them, when it is only a small step from the background pixel next to it (light and
//    shade across a wall), or when it is a darker shade of a background colour (a soft shadow).
// 3. What's left is split into pieces. The product is the biggest piece near the middle; pieces
//    close to it that don't touch the photo's edge (legs, a lamp's base) are kept with it, and
//    the rest (another chair poking in at the side, specks) are dropped.
//
// Pixels are RGBA bytes, row by row from the top, as a canvas gives them.

type Rgb = [number, number, number];

/** Colour distance that counts as one of the background's colours. */
const GLOBAL_TOLERANCE = 34;
/** A step this small from the neighbouring background pixel is still background (shading). */
const LOCAL_STEP = 14;
/** ...as long as it isn't far from every background colour. */
const LOCAL_LIMIT = 90;
/** A shadow keeps the colour's hue but is darker, down to this share of its brightness. */
const SHADOW_DARKEST = 0.55;
const SHADOW_HUE = 0.02;
/** ...and isn't close to one of the product's own colours. */
const SHADOW_CLEAR = 16;
/** Groups smaller than this share of the edge band are not background colours. */
const MIN_GROUP_SHARE = 0.03;
/** A pixel counts as background only when it is this much nearer the background's colours than the product's. */
const PRODUCT_MARGIN = 6;
/** Neighbours closer than this (summed over red, green and blue) are smoothed together. */
const SMOOTH_LIMIT = 48;
/** Pieces smaller than this share of the product are specks of dust or shadow. */
const SPECK_SHARE = 0.005;

const dist = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const rgbAt = (px: ArrayLike<number>, k: number): Rgb => [px[k * 4]!, px[k * 4 + 1]!, px[k * 4 + 2]!];
const hue = (c: Rgb): [number, number] => { const s = c[0] + c[1] + c[2] + 1; return [c[0] / s, c[1] / s]; };
const brightness = (c: Rgb) => c[0] + c[1] + c[2];

/** A few colour groups (k-means, started from evenly spread brightnesses so the result never varies). */
function colourGroups(samples: Rgb[], groupsWanted: number): Rgb[] {
  if (!samples.length) return [];
  // A few rounds of k-means, started from evenly spread brightnesses so the result never varies.
  const sorted = [...samples].sort((a, b) => brightness(a) - brightness(b));
  let centres: Rgb[] = Array.from({ length: Math.min(groupsWanted, sorted.length) }, (_, i) => sorted[Math.floor(((i + 0.5) * sorted.length) / Math.min(groupsWanted, sorted.length))]!);
  let counts: number[] = [];
  for (let round = 0; round < 8; round++) {
    const sums = centres.map(() => [0, 0, 0]);
    counts = centres.map(() => 0);
    for (const c of samples) {
      let best = 0;
      for (let i = 1; i < centres.length; i++) if (dist(c, centres[i]!) < dist(c, centres[best]!)) best = i;
      sums[best]![0]! += c[0]; sums[best]![1]! += c[1]; sums[best]![2]! += c[2]; counts[best]!++;
    }
    centres = centres.map((old, i) => (counts[i] ? (sums[i]!.map((v) => v / counts[i]!) as Rgb) : old));
  }
  return centres.filter((_, i) => counts[i]! / samples.length >= MIN_GROUP_SHARE);
}

/** Steps 1 to 3: 1 where the product is. */
export function productMask(px: ArrayLike<number>, w: number, h: number): Uint8Array {
  const bg = backgroundMask(px, w, h);
  const mask = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) mask[k] = bg[k] ? 0 : 1;
  keepProduct(mask, w, h, px, shadowTest(edgeColours(px, w, h)));
  return mask;
}

/** Step 1: the background's colours, from a band around the photo's edge, plus near-white. */
export function edgeColours(px: ArrayLike<number>, w: number, h: number, groupsWanted = 6): Rgb[] {
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.05));
  const samples: Rgb[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x >= band && x < w - band && y >= band && y < h - band) continue;
    if (px[(y * w + x) * 4 + 3]! < 128) continue;
    samples.push(rgbAt(px, y * w + x));
  }
  return [[250, 250, 250], ...colourGroups(samples, groupsWanted)];
}

/** Step 2: the product's colours, from the middle of the photo, leaving out the background's. */
export function middleColours(px: ArrayLike<number>, w: number, h: number, background: readonly Rgb[], groupsWanted = 6): Rgb[] {
  const shadow = shadowTest(background);
  const samples: Rgb[] = [];
  for (let y = Math.floor(h * 0.25); y < Math.ceil(h * 0.75); y++) for (let x = Math.floor(w * 0.3); x < Math.ceil(w * 0.7); x++) {
    const k = y * w + x;
    if (px[k * 4 + 3]! < 128) continue;
    const c = rgbAt(px, k);
    if (background.some((b) => dist(c, b) < GLOBAL_TOLERANCE) || shadow(c)) continue;
    samples.push(c);
  }
  return colourGroups(samples, groupsWanted);
}

/** Is the colour a darker shade of one of the background's colours (a shadow on the wall or floor)? */
function shadowTest(background: readonly Rgb[]) {
  return (c: Rgb) => background.some((b) => {
    const ratio = brightness(c) / Math.max(1, brightness(b));
    const [h1, h2] = hue(c), [b1, b2] = hue(b);
    return ratio >= SHADOW_DARKEST && ratio <= 1.02 && Math.abs(h1 - b1) + Math.abs(h2 - b2) < SHADOW_HUE;
  });
}

/**
 * A copy with each pixel averaged with its similar neighbours, so camera noise doesn't look like
 * edges while real edges (the product against the wall) stay sharp.
 */
function smoothed(px: ArrayLike<number>, w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sum = [0, 0, 0, 0];
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const i = (yy * w + xx) * 4, c = (y * w + x) * 4;
      if (Math.abs(px[i]! - px[c]!) + Math.abs(px[i + 1]! - px[c + 1]!) + Math.abs(px[i + 2]! - px[c + 2]!) > SMOOTH_LIMIT) continue;
      sum[0]! += px[i]!; sum[1]! += px[i + 1]!; sum[2]! += px[i + 2]!; sum[3]! += px[i + 3]!; n++;
    }
    out.set(sum.map((v) => v / n), (y * w + x) * 4);
  }
  return out;
}

/** Steps 1 and 2: 1 where the photo is background, flooded in from its edge. */
export function backgroundMask(raw: ArrayLike<number>, w: number, h: number): Uint8Array {
  const px = smoothed(raw, w, h);
  const colours = edgeColours(px, w, h);
  const product = middleColours(px, w, h, colours);
  const nearestOf = (list: readonly Rgb[], c: Rgb) => list.reduce((best, b) => Math.min(best, dist(c, b)), Infinity);
  // Distance to the background's colours, or "far" when the pixel looks more like the product.
  const nearest = (c: Rgb) => { const d = nearestOf(colours, c); return d + PRODUCT_MARGIN < nearestOf(product, c) ? d : Infinity; };
  const shadow = shadowTest(colours);
  const shadowOf = (c: Rgb) => nearestOf(product, c) > SHADOW_CLEAR && shadow(c);
  const isBg = (k: number) => raw[k * 4 + 3]! < 128 || nearest(rgbAt(px, k)) < GLOBAL_TOLERANCE;
  const joins = (k: number, from: number) => {
    if (isBg(k)) return true;
    const c = rgbAt(px, k);
    if (dist(c, rgbAt(px, from)) < LOCAL_STEP && nearest(c) < LOCAL_LIMIT) return true;
    return shadowOf(c);
  };
  const bg = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (k: number) => { if (!bg[k] && isBg(k)) { bg[k] = 1; stack.push(k); } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (stack.length) {
    const k = stack.pop()!, x = k % w;
    for (const m of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k >= w ? k - w : -1, k < w * (h - 1) ? k + w : -1]) {
      if (m >= 0 && !bg[m] && joins(m, k)) { bg[m] = 1; stack.push(m); }
    }
  }
  return closeNarrowGaps(bg, w, h);
}

/**
 * The background may only reach into the photo through gaps wider than a pixel or two: a thin
 * trickle that found a way into the product (a highlight the colour of the wall) is taken back.
 * Done by shrinking the background by one pixel, flooding it again from the edge, and growing it back.
 */
function closeNarrowGaps(bg: Uint8Array, w: number, h: number): Uint8Array {
  const shrunk = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (!bg[k]) continue;
    const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    shrunk[k] = edge || (bg[k - 1] && bg[k + 1] && bg[k - w] && bg[k + w]) ? 1 : 0;
  }
  const reached = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let k = 0; k < w * h; k++) {
    const x = k % w, y = (k - x) / w;
    if (shrunk[k] && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) { reached[k] = 1; stack.push(k); }
  }
  while (stack.length) {
    const k = stack.pop()!, x = k % w;
    for (const m of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k >= w ? k - w : -1, k < w * (h - 1) ? k + w : -1]) {
      if (m >= 0 && shrunk[m] && !reached[m]) { reached[m] = 1; stack.push(m); }
    }
  }
  const out = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) {
    if (!bg[k]) continue;
    const x = k % w;
    out[k] = reached[k] || (x > 0 && reached[k - 1]) || (x < w - 1 && reached[k + 1]) || (k >= w && reached[k - w]) || (k < w * (h - 1) && reached[k + w]) ? 1 : 0;
  }
  return out;
}

interface Piece { id: number; n: number; x0: number; x1: number; y0: number; y1: number; edge: boolean; sum: Rgb }

/** Step 3: keeps the product (the biggest piece near the middle, with the pieces that belong to it). */
export function keepProduct(mask: Uint8Array, w: number, h: number, px?: ArrayLike<number>, isShadow?: (c: Rgb) => boolean): void {
  const label = new Int32Array(w * h).fill(-1);
  const pieces: Piece[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || label[start]! >= 0) continue;
    const p: Piece = { id: pieces.length, n: 0, x0: w, x1: -1, y0: h, y1: -1, edge: false, sum: [0, 0, 0] };
    const stack = [start];
    label[start] = p.id;
    while (stack.length) {
      const k = stack.pop()!, x = k % w, y = (k - x) / w;
      if (px) { p.sum[0] += px[k * 4]!; p.sum[1] += px[k * 4 + 1]!; p.sum[2] += px[k * 4 + 2]!; }
      p.n++; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) p.edge = true;
      for (const m of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k >= w ? k - w : -1, k < w * (h - 1) ? k + w : -1]) {
        if (m >= 0 && mask[m] && label[m]! < 0) { label[m] = p.id; stack.push(m); }
      }
    }
    pieces.push(p);
  }
  if (!pieces.length) return;
  const nearMiddle = (p: Piece) => p.x1 >= w * 0.2 && p.x0 <= w * 0.8 && p.y1 >= h * 0.15 && p.y0 <= h * 0.85;
  const main = [...pieces].sort((a, b) => b.n - a.n).find(nearMiddle) ?? pieces.reduce((a, b) => (b.n > a.n ? b : a));
  const keep = new Set([main.id]);
  const box = { x0: main.x0, x1: main.x1, y0: main.y0, y1: main.y1 };
  // Pieces that sit within reach of the product and don't run off the photo belong to it (legs, a base).
  for (let grown = true; grown;) {
    grown = false;
    const padX = Math.max((box.x1 - box.x0) * 0.08, w * 0.04) + 1, padY = Math.max((box.y1 - box.y0) * 0.08, h * 0.04) + 1;
    for (const p of pieces) {
      if (keep.has(p.id) || p.edge) continue;
      // A patch that is, on average, just a darker shade of the floor or wall is a shadow, not a leg.
      if (isShadow && isShadow(p.sum.map((v) => v / p.n) as Rgb)) continue;
      if (p.x1 < box.x0 - padX || p.x0 > box.x1 + padX || p.y1 < box.y0 - padY || p.y0 > box.y1 + padY) continue;
      keep.add(p.id);
      box.x0 = Math.min(box.x0, p.x0); box.x1 = Math.max(box.x1, p.x1); box.y0 = Math.min(box.y0, p.y0); box.y1 = Math.max(box.y1, p.y1);
      grown = true;
    }
  }
  const total = pieces.filter((p) => keep.has(p.id)).reduce((n, p) => n + p.n, 0);
  for (let k = 0; k < w * h; k++) {
    const id = label[k]!;
    if (id < 0) continue;
    if (!keep.has(id) || pieces[id]!.n < total * SPECK_SHARE) mask[k] = 0;
  }
}

/**
 * PROD-02.8: a copy of the photo with everything but the product made see-through (alpha 0), so
 * the cartoon's colours come from the product alone. A photo with no clear product is returned as it is.
 */
export function cutOut(px: ArrayLike<number>, w: number, h: number): Uint8ClampedArray {
  const copy = Uint8ClampedArray.from(px as ArrayLike<number>);
  const mask = productMask(px, w, h);
  let left = 0;
  for (let k = 0; k < w * h; k++) left += mask[k]!;
  if (left < w * h * 0.01) return copy;
  for (let k = 0; k < w * h; k++) if (!mask[k]) copy[k * 4 + 3] = 0;
  return copy;
}

/** The middle of a square grid of pixels, `margin` (a share of the side) in from each edge. */
export function middleOf(px: Uint8ClampedArray, size: number, margin: number): { data: Uint8ClampedArray; size: number } {
  const m = Math.round(size * margin), n = size - 2 * m;
  const out = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) out.set(px.subarray(((y + m) * size + m) * 4, ((y + m) * size + m + n) * 4), y * n * 4);
  return { data: out, size: n };
}
