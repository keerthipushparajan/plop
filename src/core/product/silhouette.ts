// VIEW-05.16: a product's cartoon shaped from the outline of its own photo (no AI, plain pixel
// maths). Step 1 finds the outline: everything not joined to the photo's border background is
// the product. Step 2 grows it into 3D: each horizontal slice of the outline gets a rounded
// cross-section, as deep as the side photo shows at that height, or as deep as it is wide.
//
// Pixels are RGBA bytes, row by row from the top, as a canvas gives them. The mesh is in the
// product's own millimetres: x right, y up from the floor, z towards its front, centred on x and z,
// exactly the product's width and height and never deeper than its depth.

export interface Outline {
  /** Size of the grid the photo was read at. */
  w: number;
  h: number;
  /** 1 where the product is, row by row from the top. */
  mask: Uint8Array;
  /** The product's bounding box in grid cells, inclusive. */
  box: { x0: number; x1: number; y0: number; y1: number };
  /** A side view whose left edge is the product's back (made from ready-made parts, not a photo). */
  backOnLeft?: boolean;
}

export interface ShapeMesh {
  positions: Float32Array;
  /** Where each point is on the photo: 0 to 1 across, 0 at the bottom. */
  uvs: Float32Array;
  indices: Uint32Array;
}

/** How square the cross-sections are: 2 is an ellipse; higher is a rounded box. */
export const ROUND_SECTION = 2.6;
export const BOXY_SECTION = 6;
/** Colour distance that still counts as the background. */
const BACKGROUND_TOLERANCE = 34;
/** Pieces smaller than this share of the product are specks of dust or shadow. */
const SPECK_SHARE = 0.005;
/** Below this share of the photo, no usable outline was found. */
const MIN_PRODUCT_SHARE = 0.01;

type Rgb = [number, number, number];

/** The colours of the photo's border that are its background: near-white plus up to two big ones. */
function backgroundColours(px: ArrayLike<number>, w: number, h: number): Rgb[] {
  const counts = new Map<number, { n: number; sum: Rgb }>();
  let total = 0;
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    const k = ((px[i]! >> 4) << 8) | ((px[i + 1]! >> 4) << 4) | (px[i + 2]! >> 4);
    const g = counts.get(k) ?? { n: 0, sum: [0, 0, 0] as Rgb };
    g.n++; g.sum[0] += px[i]!; g.sum[1] += px[i + 1]!; g.sum[2] += px[i + 2]!;
    counts.set(k, g); total++;
  };
  for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { add(0, y); add(w - 1, y); }
  const big = [...counts.values()].filter((g) => g.n / total >= 0.2).sort((a, b) => b.n - a.n).slice(0, 2);
  return [[250, 250, 250], ...big.map((g) => g.sum.map((v) => v / g.n) as Rgb)];
}

/** VIEW-05.16 step 1: the product's outline, or null when the photo has no clear product. */
export function outlineOf(px: ArrayLike<number>, w: number, h: number): Outline | null {
  if (w < 4 || h < 4) return null;
  const bgs = backgroundColours(px, w, h);
  const isBg = (k: number) => {
    const i = k * 4;
    if (px[i + 3]! < 128) return true;
    return bgs.some((c) => Math.hypot(px[i]! - c[0], px[i + 1]! - c[1], px[i + 2]! - c[2]) < BACKGROUND_TOLERANCE);
  };
  const bg = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (k: number) => { if (!bg[k] && isBg(k)) { bg[k] = 1; stack.push(k); } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (stack.length) {
    const k = stack.pop()!, x = k % w;
    if (x > 0) seed(k - 1);
    if (x < w - 1) seed(k + 1);
    if (k >= w) seed(k - w);
    if (k < w * (h - 1)) seed(k + w);
  }
  const mask = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) mask[k] = bg[k] ? 0 : 1;
  dropSpecks(mask, w, h);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    count++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (count < w * h * MIN_PRODUCT_SHARE || x1 - x0 < 2 || y1 - y0 < 2) return null;
  return { w, h, mask, box: { x0, x1, y0, y1 } };
}

function dropSpecks(mask: Uint8Array, w: number, h: number) {
  const piece = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || piece[start]! >= 0) continue;
    const id = sizes.length, stack = [start];
    piece[start] = id;
    let n = 0;
    while (stack.length) {
      const k = stack.pop()!, x = k % w;
      n++;
      for (const m of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) {
        if (m >= 0 && m < w * h && mask[m] && piece[m]! < 0) { piece[m] = id; stack.push(m); }
      }
    }
    sizes.push(n);
  }
  const total = sizes.reduce((a, b) => a + b, 0);
  for (let k = 0; k < w * h; k++) if (mask[k] && sizes[piece[k]!]! < total * SPECK_SHARE) mask[k] = 0;
}

/**
 * The side view's depth at a height (0 = top of the product, 1 = bottom), in mm, and where its
 * middle is (mm towards the front from the product's middle; 0 when the side view is a photo,
 * since a photo doesn't say which way the product faces).
 */
function sideAt(side: Outline, f: number, depthMm: number): { depth: number; centre: number } {
  const { box } = side;
  const y = Math.min(box.y1, Math.max(box.y0, Math.round(box.y0 + f * (box.y1 - box.y0))));
  let a = -1, b = -1;
  for (let x = box.x0; x <= box.x1; x++) if (side.mask[y * side.w + x]) { if (a < 0) a = x; b = x; }
  if (a < 0) return { depth: 0, centre: 0 };
  const cell = depthMm / (box.x1 - box.x0 + 1);
  return { depth: (b - a + 1) * cell, centre: side.backOnLeft ? ((a + b + 1) / 2 - box.x0) * cell - depthMm / 2 : 0 };
}

/** VIEW-05.16 step 2: the outline grown into a closed, rounded 3D shape of the product's size. */
export function shapeFromOutline(front: Outline, side: Outline | null, widthMm: number, depthMm: number, heightMm: number, roundness = ROUND_SECTION): ShapeMesh {
  const { w, h, mask, box } = front;
  const bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
  const sx = widthMm / bw, sy = heightMm / bh, cx = (box.x0 + box.x1 + 1) / 2;
  const inside = (x: number, y: number) => x >= box.x0 && y >= box.y0 && x <= box.x1 && y <= box.y1 && mask[y * w + x] === 1;

  // Half the depth of every product cell.
  const half = new Float32Array(w * h), middle = new Float32Array(w * h);
  for (let y = box.y0; y <= box.y1; y++) {
    const seen = side ? sideAt(side, (y - box.y0 + 0.5) / bh, depthMm) : null;
    const sideDepth = seen?.depth ?? null;
    for (let x = box.x0; x <= box.x1;) {
      if (!inside(x, y)) { x++; continue; }
      let e = x;
      while (inside(e + 1, y)) e++;
      const runMm = (e - x + 1) * sx, c = (x + e + 1) / 2, r = (e - x + 1) / 2;
      const depth = Math.min(depthMm, sideDepth || (runMm * depthMm) / widthMm);
      for (let k = x; k <= e; k++) {
        const t = Math.min(1, Math.abs(k + 0.5 - c) / r);
        half[y * w + k] = (depth / 2) * Math.pow(1 - Math.pow(t, roundness), 1 / roundness);
        middle[y * w + k] = seen?.centre ?? 0;
      }
      x = e + 1;
    }
  }

  // Points sit on the corners of the cells. Corners on the edge of the outline are at z = 0 and
  // shared by the front and back sheets, so the shape is closed and its outline has no gaps.
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const ids = new Map<number, number>();
  const corner = (i: number, j: number, sign: 1 | -1) => {
    const all = inside(i - 1, j - 1) && inside(i, j - 1) && inside(i - 1, j) && inside(i, j);
    const key = ((j * (w + 1) + i) * 3) + (all ? (sign > 0 ? 1 : 2) : 0);
    const found = ids.get(key);
    if (found !== undefined) return found;
    // Edge corners sit on the middle of the cells next to them; others are pushed out to the surface.
    const near = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].filter(([a, b]) => inside(a!, b!)).map(([a, b]) => b! * w + a!);
    const centre = near.reduce((sum, k) => sum + middle[k]!, 0) / near.length;
    const z = centre + (all ? (sign * near.reduce((sum, k) => sum + half[k]!, 0)) / 4 : 0);
    positions.push((i - cx) * sx, (box.y1 + 1 - j) * sy, z);
    uvs.push(i / w, 1 - j / h);
    const id = positions.length / 3 - 1;
    ids.set(key, id);
    return id;
  };
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) {
    if (!inside(x, y)) continue;
    for (const sign of [1, -1] as const) {
      const a = corner(x, y, sign), b = corner(x + 1, y, sign), c = corner(x + 1, y + 1, sign), d = corner(x, y + 1, sign);
      // Wound so the front faces +z and the back faces -z.
      if (sign > 0) indices.push(a, d, b, b, d, c); else indices.push(a, b, d, b, c, d);
    }
  }
  return { positions: Float32Array.from(positions), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices) };
}

/**
 * VIEW-05.16: the photo in a few flat cartoon colours (spots and patterns stay), with the same
 * gentle retro lift as VIEW-05.4. Groups the product's colours (k-means) and paints each pixel
 * its group's colour. Changes `px` in place; near-white pixels are left as they are.
 */
export function flatColours(px: Uint8ClampedArray | Uint8Array, groupsWanted = 6): void {
  const isLight = (i: number) => px[i]! + px[i + 1]! + px[i + 2]! >= 720;
  const sample: Rgb[] = [];
  const step = Math.max(1, Math.floor(px.length / 4 / 4000));
  for (let i = 0; i < px.length; i += 4 * step) if (!isLight(i)) sample.push([px[i]!, px[i + 1]!, px[i + 2]!]);
  if (!sample.length) return;
  const k = Math.min(groupsWanted, sample.length);
  // Start from evenly spread colours, darkest to lightest, so the result is the same every time.
  const sorted = [...sample].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  let centres: Rgb[] = Array.from({ length: k }, (_, n) => [...sorted[Math.floor(((n + 0.5) / k) * sorted.length)]!] as Rgb);
  const nearest = (r: number, g: number, b: number) => {
    let best = 0, bestD = Infinity;
    for (let n = 0; n < centres.length; n++) {
      const c = centres[n]!, d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  };
  for (let round = 0; round < 8; round++) {
    const sums = centres.map(() => [0, 0, 0, 0] as [number, number, number, number]);
    for (const [r, g, b] of sample) { const s = sums[nearest(r, g, b)] as [number, number, number, number]; s[0] += r; s[1] += g; s[2] += b; s[3]++; }
    centres = centres.map((c, n) => { const s = sums[n]!; return s[3] ? [s[0]! / s[3], s[1]! / s[3], s[2]! / s[3]] as Rgb : c; });
  }
  const lifted = centres.map(([r, g, b]) => {
    const m = (r + g + b) / 3;
    return [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(m + (v - m) * 1.25 + 12)))) as Rgb;
  });
  for (let i = 0; i < px.length; i += 4) {
    if (isLight(i)) continue;
    const c = lifted[nearest(px[i]!, px[i + 1]!, px[i + 2]!)]!;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
  }
}

/** A side view to stand in for a missing side photo: parts' heights and depths, filled in. */
export function sideOutlineOfParts(parts: readonly { at: [number, number, number]; size: [number, number, number] }[], depthMm: number, heightMm: number, cells = 64): Outline {
  const h = cells, w = Math.max(4, Math.round((cells * depthMm) / Math.max(1, heightMm)));
  const mask = new Uint8Array(w * h);
  for (const { at, size } of parts) {
    // Side view: across is z (back at the left), up is y; row 0 is the top.
    const z0 = Math.floor(((at[2] - size[2] / 2 + depthMm / 2) / depthMm) * w), z1 = Math.ceil(((at[2] + size[2] / 2 + depthMm / 2) / depthMm) * w) - 1;
    const y0 = Math.floor(((heightMm - (at[1] + size[1] / 2)) / heightMm) * h), y1 = Math.ceil(((heightMm - (at[1] - size[1] / 2)) / heightMm) * h) - 1;
    for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, z0); x <= Math.min(w - 1, z1); x++) mask[y * w + x] = 1;
  }
  return { w, h, mask, box: { x0: 0, x1: w - 1, y0: 0, y1: h - 1 }, backOnLeft: true };
}
