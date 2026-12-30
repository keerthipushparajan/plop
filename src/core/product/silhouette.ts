// VIEW-05.16: a product's cartoon shaped from the outline of its own photo (no AI, plain pixel
// maths). Step 1 finds the outline: everything not joined to the photo's border background is
// the product. Step 2 grows it into 3D: each horizontal slice of the outline gets a rounded
// cross-section, as deep as the side photo shows at that height, or as deep as it is wide.
//
// Pixels are RGBA bytes, row by row from the top, as a canvas gives them. The mesh is in the
// product's own millimetres: x right, y up from the floor, z towards its front, centred on x and z,
// exactly the product's width, height and depth.

import { productMask } from './cutout';

type Rgb = [number, number, number];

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
/** Below this share of the photo, no usable outline was found. */
const MIN_PRODUCT_SHARE = 0.01;


/** VIEW-05.16 step 1: the product's outline, or null when the photo has no clear product (PROD-02.8: busy photos too). */
export function outlineOf(px: ArrayLike<number>, w: number, h: number, holes: Holes = 'small'): Outline | null {
  if (w < 4 || h < 4) return null;
  return outlineFromMask(productMask(px, w, h), w, h, holes);
}

/** Which holes inside the product are filled: small ones, or all (a mirror's frame holds its glass). */
export type Holes = 'small' | 'all';

/** The outline of a mask that is already known (PROD-02.9: a tidied cut-out), or null when it is nearly empty. */
export function outlineFromMask(raw: Uint8Array, w: number, h: number, holes: Holes = 'small'): Outline | null {
  if (w < 4 || h < 4) return null;
  const mask = cleanMask(raw, w, h, holes);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    count++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (count < w * h * MIN_PRODUCT_SHARE || x1 - x0 < 2 || y1 - y0 < 2) return null;
  return { w, h, mask, box: { x0, x1, y0, y1 } };
}

/**
 * VIEW-05.17: tidies the mask's edge before it becomes a shape, so the cartoon's outline is clean
 * (Keerthi, 14 December 2026: "boundaries can be well defined in the cartoon"). A cell with none
 * of its eight neighbours in the product is a speck and is dropped; a gap with five or more of
 * its neighbours in the product is a nick and is filled. Thin parts (a table leg one cell wide) stay. Small holes inside the product
 * (a highlight, a reflection) are filled; big ones (a mug's handle, a chair's back) stay. A mirror's
 * frame always holds its glass, so for mirrors every hole is filled.
 */
export function cleanMask(raw: Uint8Array, w: number, h: number, holes: Holes = 'small'): Uint8Array {
  let mask = Uint8Array.from(raw);
  const at = (m: Uint8Array, x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]!);
  for (let round = 0; round < 2; round++) {
    const next = Uint8Array.from(mask);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let around = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) around += at(mask, x + dx, y + dy);
      if (mask[y * w + x] && around === 0) next[y * w + x] = 0;
      else if (!mask[y * w + x] && around >= 5) next[y * w + x] = 1;
    }
    mask = next;
  }
  fillHoles(mask, w, h, holes === 'all' ? Infinity : SMALL_HOLE_SHARE);
  return mask;
}

/** A hole smaller than this share of the product is filled (VIEW-05.17). */
const SMALL_HOLE_SHARE = 0.02;

function fillHoles(mask: Uint8Array, w: number, h: number, share: number): void {
  let area = 0;
  for (let k = 0; k < w * h; k++) area += mask[k]!;
  const seen = new Uint8Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (mask[start] || seen[start]) continue;
    const hole = [start];
    seen[start] = 1;
    let open = false;
    for (let q = 0; q < hole.length; q++) {
      const k = hole[q]!, x = k % w, y = (k - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) open = true;
      for (const m of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k >= w ? k - w : -1, k < w * (h - 1) ? k + w : -1]) {
        if (m >= 0 && !mask[m] && !seen[m]) { seen[m] = 1; hole.push(m); }
      }
    }
    if (!open && hole.length < area * share) for (const k of hole) mask[k] = 1;
  }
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
  const positions: number[] = [], indices: number[] = [];
  const ids = new Map<number, number>();
  const cornerI: number[] = [], cornerJ: number[] = [], cornerSign: number[] = [];
  const keyOf = (i: number, j: number, sign: 1 | -1) => {
    const all = inside(i - 1, j - 1) && inside(i, j - 1) && inside(i - 1, j) && inside(i, j);
    return ((j * (w + 1) + i) * 3) + (all ? (sign > 0 ? 1 : 2) : 0);
  };
  const corner = (i: number, j: number, sign: 1 | -1) => {
    const key = keyOf(i, j, sign);
    const found = ids.get(key);
    if (found !== undefined) return found;
    const all = key % 3 !== 0;
    // Edge corners sit on the middle of the cells next to them; others are pushed out to the surface.
    const near = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].filter(([a, b]) => inside(a!, b!)).map(([a, b]) => b! * w + a!);
    const centre = near.reduce((sum, k) => sum + middle[k]!, 0) / near.length;
    const z = centre + (all ? (sign * near.reduce((sum, k) => sum + half[k]!, 0)) / 4 : 0);
    positions.push((i - cx) * sx, (box.y1 + 1 - j) * sy, z);
    cornerI.push(i); cornerJ.push(j); cornerSign.push(all ? sign : 0);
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

  smoothOutline(positions, cornerI, cornerJ, cornerSign, inside, (i, j, sign) => ids.get(keyOf(i, j, sign)));
  // Smoothing rounds the corners a little; the shape is stretched back to exactly the product's
  // width, height and depth, standing on the floor (CLAUDE.md 4.4). Depth matters most for a thin
  // table top: smoothing took a third of it away, and the table looked too shallow (VIEW-05.16d).
  const left = (box.x0 - cx) * sx, right = (box.x1 + 1 - cx) * sx;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let k = 0; k < positions.length; k += 3) {
    minX = Math.min(minX, positions[k]!); maxX = Math.max(maxX, positions[k]!);
    minY = Math.min(minY, positions[k + 1]!); maxY = Math.max(maxY, positions[k + 1]!);
    minZ = Math.min(minZ, positions[k + 2]!); maxZ = Math.max(maxZ, positions[k + 2]!);
  }
  const uvs: number[] = [];
  for (let k = 0; k < positions.length; k += 3) {
    const x = left + ((positions[k]! - minX) / Math.max(1e-6, maxX - minX)) * (right - left);
    const y = ((positions[k + 1]! - minY) / Math.max(1e-6, maxY - minY)) * heightMm;
    positions[k] = x; positions[k + 1] = y;
    if (maxZ - minZ > 1e-6) positions[k + 2] = ((positions[k + 2]! - minZ) / (maxZ - minZ) - 0.5) * depthMm;
    // The photo is pinned where the point now is, so its colours follow the smoothed edge.
    uvs.push((x / sx + cx) / w, 1 - (box.y1 + 1 - y / sy) / h);
  }
  return { positions: Float32Array.from(positions), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices) };
}

/** Rounds per smoothing pass (each pass is a shrink step then a grow step, so the shape keeps its size). */
const SMOOTH_PASSES = 16;
const SMOOTH_IN = 0.5;
const SMOOTH_OUT = -0.53;

/**
 * VIEW-05.17: the outline's stair steps (one per grid cell) smoothed into clean curves. Points
 * on the outline move only across the photo (x and y), never in depth; points on the front and
 * back are also smoothed in depth (VIEW-05.18). A point on the outline follows its two
 * neighbours along the outline; a point on the front or back follows its four neighbours on the
 * grid (on a flat grid they cancel out, so only points near the outline move). Taubin smoothing:
 * alternate shrink and grow steps, so the shape rounds off without getting smaller.
 */
function smoothOutline(
  positions: number[], ci: number[], cj: number[], cs: number[],
  inside: (x: number, y: number) => boolean,
  idAt: (i: number, j: number, sign: 1 | -1) => number | undefined,
): void {
  const count = ci.length;
  const neighbours: number[][] = Array.from({ length: count }, () => []);
  for (let v = 0; v < count; v++) {
    const i = ci[v]!, j = cj[v]!, sign = cs[v]!;
    const link = (ii: number, jj: number) => {
      const id = idAt(ii, jj, sign === 0 ? 1 : (sign as 1 | -1));
      if (id !== undefined && id !== v) neighbours[v]!.push(id);
    };
    if (sign === 0) {
      // Along the outline: a side of a cell with the product on one side only.
      if (inside(i, j - 1) !== inside(i, j)) link(i + 1, j);
      if (inside(i - 1, j - 1) !== inside(i - 1, j)) link(i - 1, j);
      if (inside(i - 1, j) !== inside(i, j)) link(i, j + 1);
      if (inside(i - 1, j - 1) !== inside(i, j - 1)) link(i, j - 1);
    } else {
      link(i + 1, j); link(i - 1, j); link(i, j + 1); link(i, j - 1);
    }
  }
  const step = (factor: number) => {
    const moved = positions.slice();
    for (let v = 0; v < count; v++) {
      const list = neighbours[v]!;
      if (list.length < 2) continue;
      let ax = 0, ay = 0;
      for (const n of list) { ax += positions[n * 3]!; ay += positions[n * 3 + 1]!; }
      moved[v * 3] = positions[v * 3]! + factor * (ax / list.length - positions[v * 3]!);
      moved[v * 3 + 1] = positions[v * 3 + 1]! + factor * (ay / list.length - positions[v * 3 + 1]!);
      // Points on the front and back are smoothed in depth too, so the rows of the grid don't
      // leave ridges (each row's depth comes from its own width). The ink outline, pushed out
      // along the surface, folds over any ridge sharper than itself and shows as dark specks.
      if (cs[v] !== 0) {
        let az = 0;
        for (const n of list) az += positions[n * 3 + 2]!;
        moved[v * 3 + 2] = positions[v * 3 + 2]! + factor * (az / list.length - positions[v * 3 + 2]!);
      }
    }
    for (let k = 0; k < positions.length; k++) positions[k] = moved[k]!;
  };
  let low = Infinity, high = -Infinity;
  for (let k = 2; k < positions.length; k += 3) { low = Math.min(low, positions[k]!); high = Math.max(high, positions[k]!); }
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) { step(SMOOTH_IN); step(SMOOTH_OUT); }
  // Never deeper than before (VIEW-05.7): the grow steps can push a point a hair past the front.
  for (let k = 2; k < positions.length; k += 3) positions[k] = Math.min(high, Math.max(low, positions[k]!));
}

/**
 * VIEW-05.16: the photo in a few flat cartoon colours (spots and patterns stay), with the same
 * gentle retro lift as VIEW-05.4. Groups the product's colours (k-means) and paints each pixel
 * its group's colour. Changes `px` in place; near-white pixels are left as they are. `product`
 * (1 per pixel where the product is) limits which pixels the colours are learnt from.
 */
export function flatColours(px: Uint8ClampedArray | Uint8Array, groupsWanted = 6, product?: Uint8Array): void {
  const isLight = (i: number) => px[i]! + px[i + 1]! + px[i + 2]! >= 720;
  const sample: Rgb[] = [];
  // VIEW-05.17: with the cut-out known, the colours are learnt from the product alone, so a
  // green plant or a pink wall behind it doesn't tint the cartoon.
  const counted = (i: number) => !isLight(i) && (!product || product[i / 4] === 1);
  const pixels = product ? product.reduce((n, v) => n + v, 0) : px.length / 4;
  const step = Math.max(1, Math.floor(pixels / 4000));
  for (let i = 0, seen = 0; i < px.length; i += 4) if (counted(i) && seen++ % step === 0) sample.push([px[i]!, px[i + 1]!, px[i + 2]!]);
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
