// VIEW-05.18: the ink outline round a photo-shaped cartoon. The outline is the same shape pushed
// out a little and drawn from the inside, so only its rim shows round the edge. Pushing out along
// the exact surface direction folds the outline over any small bump or crease (one grid row
// deeper than the next, the seam where the front and back meet), and the fold shows as dark
// specks on the cartoon: the faint dotted line seen down the middle of round products. Pushing
// out along a softened direction instead keeps the outline behind the surface everywhere but
// the edge. Positions are in millimetres, any axes; indices are triangles.

/** How many softening rounds the push-out direction gets. */
export const INK_SOFTEN_PASSES = 8;

/** The direction the surface faces at each point: the area-weighted sum of its triangles' facings. */
export function surfaceNormals(positions: ArrayLike<number>, indices: ArrayLike<number>): Float32Array {
  const n = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]! * 3, b = indices[t + 1]! * 3, c = indices[t + 2]! * 3;
    const ux = positions[b]! - positions[a]!, uy = positions[b + 1]! - positions[a + 1]!, uz = positions[b + 2]! - positions[a + 2]!;
    const vx = positions[c]! - positions[a]!, vy = positions[c + 1]! - positions[a + 1]!, vz = positions[c + 2]! - positions[a + 2]!;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] = n[k]! + x; n[k + 1] = n[k + 1]! + y; n[k + 2] = n[k + 2]! + z; }
  }
  normalise(n);
  return n;
}

/** Each point's direction averaged with its neighbours', `passes` times. */
export function softenNormals(normals: Float32Array, indices: ArrayLike<number>, passes = INK_SOFTEN_PASSES): Float32Array {
  const count = normals.length / 3;
  const neighbours: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]!, b = indices[t + 1]!, c = indices[t + 2]!;
    neighbours[a]!.add(b).add(c); neighbours[b]!.add(a).add(c); neighbours[c]!.add(a).add(b);
  }
  let n = normals;
  for (let pass = 0; pass < passes; pass++) {
    const next = new Float32Array(n.length);
    for (let v = 0; v < count; v++) {
      let x = n[v * 3]!, y = n[v * 3 + 1]!, z = n[v * 3 + 2]!;
      for (const u of neighbours[v]!) { x += n[u * 3]!; y += n[u * 3 + 1]!; z += n[u * 3 + 2]!; }
      next[v * 3] = x; next[v * 3 + 1] = y; next[v * 3 + 2] = z;
    }
    normalise(next);
    n = next;
  }
  return n;
}

/** The ink outline's points: every point pushed out by `offsetMm` along its softened direction. */
export function inkHull(positions: ArrayLike<number>, indices: ArrayLike<number>, offsetMm: number, passes = INK_SOFTEN_PASSES): Float32Array {
  const n = softenNormals(surfaceNormals(positions, indices), indices, passes);
  const hull = new Float32Array(positions.length);
  for (let k = 0; k < positions.length; k++) hull[k] = positions[k]! + n[k]! * offsetMm;
  return hull;
}

function normalise(n: Float32Array): void {
  for (let k = 0; k < n.length; k += 3) {
    const l = Math.hypot(n[k]!, n[k + 1]!, n[k + 2]!) || 1;
    n[k] = n[k]! / l; n[k + 1] = n[k + 1]! / l; n[k + 2] = n[k + 2]! / l;
  }
}
